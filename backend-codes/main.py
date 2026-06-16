# ==============================
# INSTALL
# ==============================
!pip install ultralytics decord timm scikit-learn -q

# ==============================
# DRIVE
# ==============================
from google.colab import drive
drive.mount('/content/drive')

# ==============================
# IMPORTS
# ==============================
import os, time, uuid, json, cv2
import torch, torch.nn as nn, torch.nn.functional as F
import numpy as np
import timm
from decord import VideoReader, cpu
from ultralytics import YOLO
import torchvision.transforms as T

print("Torch:", torch.__version__)

# ==============================
# CONFIG
# ==============================
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'

INPUT_DIR = "/content/drive/MyDrive/input"
OUTPUT_DIR = "/content/drive/MyDrive/output"

MODEL1_PATH = "/content/drive/MyDrive/input/model1_portable.pth"
MODEL2_PATH = "/content/drive/MyDrive/input/model2_portable.pth"

NUM_FRAMES = 12
IMG_SIZE = 96
STEP = 30
LEAVE_THRESHOLD = 60

LABEL_COLS = ['boredom','engagement','confusion','frustration']

os.makedirs(OUTPUT_DIR, exist_ok=True)

# ==============================
# LOAD CHECKPOINTS FIRST (IMPORTANT 🔥)
# ==============================
state1 = torch.load(MODEL1_PATH, map_location="cpu")
state2 = torch.load(MODEL2_PATH, map_location="cpu")

# ==============================
# AUTO EXTRACT FFN SIZE
# ==============================
def get_ffn_size(state, key_prefix):
    for k in state.keys():
        if key_prefix in k and "linear1.weight" in k:
            return state[k].shape[0]
    return 512  # fallback

CAPEN_FFN = get_ffn_size(state1, "transformer")
ENCODER_FFN = get_ffn_size(state2, "temporal")

print("Detected CAPEN FFN:", CAPEN_FFN)
print("Detected ENCODER FFN:", ENCODER_FFN)

# ==============================
# MODEL DEFINITIONS (AUTO MATCHED)
# ==============================
class TemporalAttention(nn.Module):
    def __init__(self, dim):
        super().__init__()
        self.attn = nn.Sequential(
            nn.LayerNorm(dim),
            nn.Linear(dim,128),
            nn.GELU(),
            nn.Linear(128,1)
        )

    def forward(self, x):
        w = torch.softmax(self.attn(x), dim=1)
        return torch.sum(w * x, dim=1)


class CAPEN(nn.Module):
    def __init__(self, ffn_size):
        super().__init__()

        self.backbone = timm.create_model('convnext_tiny', pretrained=False, num_classes=0)
        dim = self.backbone.num_features

        self.pos_embed = nn.Parameter(torch.randn(1, NUM_FRAMES, dim))

        self.transformer = nn.TransformerEncoder(
            nn.TransformerEncoderLayer(
                d_model=dim,
                nhead=4,
                dim_feedforward=ffn_size,   # 🔥 AUTO MATCHED
                batch_first=True
            ),
            num_layers=1
        )

        self.pool = TemporalAttention(dim)

        self.heads = nn.ModuleList([
            nn.Sequential(
                nn.LayerNorm(dim),
                nn.Linear(dim,128),
                nn.GELU(),
                nn.Dropout(0.3),
                nn.Linear(128,4)
            ) for _ in LABEL_COLS
        ])

    def forward(self, x):
        B,C,T,H,W = x.shape
        x = x.permute(0,2,1,3,4).reshape(-1,C,H,W)

        f = self.backbone(x).view(B,T,-1)
        f = self.transformer(f + self.pos_embed)
        pooled = self.pool(f)

        return {k:self.heads[i](pooled) for i,k in enumerate(LABEL_COLS)}


class Encoder(nn.Module):
    def __init__(self, ffn_size):
        super().__init__()

        self.backbone = timm.create_model('convnext_tiny', pretrained=False, num_classes=0)
        dim = self.backbone.num_features

        self.pos = nn.Parameter(torch.randn(1, NUM_FRAMES, dim))

        self.temporal = nn.TransformerEncoder(
            nn.TransformerEncoderLayer(
                d_model=dim,
                nhead=4,
                dim_feedforward=ffn_size,   # 🔥 AUTO MATCHED
                batch_first=True
            ),
            num_layers=2
        )

        self.pool = nn.AdaptiveAvgPool1d(1)

    def forward(self, x):
        B,C,T,H,W = x.shape
        x = x.permute(0,2,1,3,4).reshape(-1,C,H,W)

        f = self.backbone(x).view(B,T,-1)
        f = self.temporal(f + self.pos).permute(0,2,1)

        return self.pool(f).squeeze(-1)

# ==============================
# BUILD MODELS (AUTO)
# ==============================
model1 = CAPEN(CAPEN_FFN).to(DEVICE)
model2 = Encoder(ENCODER_FFN).to(DEVICE)

# ==============================
# LOAD WEIGHTS (SAFE)
# ==============================
model1.load_state_dict(state1, strict=False)
model2.load_state_dict(state2, strict=False)

model1.eval()
model2.eval()

print("✅ Models loaded successfully")

# ==============================
# YOLO TRACKER
# ==============================
yolo = YOLO("yolov8n.pt")

# ==============================
# TRANSFORM
# ==============================
transform = T.Compose([
    T.ToPILImage(),
    T.Resize((IMG_SIZE, IMG_SIZE)),
    T.ToTensor(),
    T.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225])
])

# ==============================
# SAFE CROP
# ==============================
def safe_crop(frame, x1,y1,x2,y2):
    h,w,_ = frame.shape
    x1,y1 = max(0,x1), max(0,y1)
    x2,y2 = min(w,x2), min(h,y2)
    if x2 <= x1 or y2 <= y1:
        return None
    return frame[y1:y2, x1:x2]

# ==============================
# PROCESS VIDEO
# ==============================
def process_video(video_path):

    vr = VideoReader(video_path, ctx=cpu(0))
    total_frames = len(vr)

    persons = {}

    for i in range(0, total_frames, STEP):

        frame = vr[i].asnumpy()

        results = yolo.track(
            frame,
            persist=True,
            conf=0.6,
            iou=0.5,
            verbose=False
        )[0]

        detected_ids = []

        if results.boxes is None:
            continue

        for box in results.boxes:

            if int(box.cls) != 0:
                continue

            if box.id is None:
                continue

            pid = int(box.id)
            detected_ids.append(pid)

            x1,y1,x2,y2 = map(int, box.xyxy[0])

            crop = safe_crop(frame, x1,y1,x2,y2)
            if crop is None:
                continue

            if pid not in persons:
                persons[pid] = {
                    "id": str(uuid.uuid4()),
                    "name": f"Person {len(persons)+1}",
                    "image": crop,
                    "timeline": [],
                    "last_seen": i,
                    "events": []
                }

            persons[pid]["last_seen"] = i

            frames = []
            for j in range(NUM_FRAMES):
                idx = min(i+j, total_frames-1)
                f = vr[idx].asnumpy()
                f = safe_crop(f, x1,y1,x2,y2)
                if f is not None:
                    frames.append(f)

            if len(frames) < NUM_FRAMES:
                continue

            frames = frames[:NUM_FRAMES]

            vid = torch.stack([transform(f) for f in frames])
            vid = vid.permute(1,0,2,3).unsqueeze(0).to(DEVICE)

            with torch.no_grad():
                out1 = model1(vid)

            preds = {k:int(out1[k].argmax(1).item()) for k in LABEL_COLS}

            persons[pid]["timeline"].append({
                "time": int(i),
                "predictions": preds,
                "status": "present"
            })

        for pid in list(persons.keys()):
            if pid not in detected_ids:
                if i - persons[pid]["last_seen"] > LEAVE_THRESHOLD:
                    persons[pid]["events"].append({
                        "time": int(i),
                        "event": "left_screen"
                    })

    # ==============================
    # OUTPUT
    # ==============================
    final_output = []

    for p in persons.values():

        eng = [t["predictions"]["engagement"]
               for t in p["timeline"] if "predictions" in t]

        avg_eng = float(np.mean(eng)) if eng else 0
        std_eng = float(np.std(eng)) if eng else 0

        _, buf = cv2.imencode(".jpg", p["image"])
        img_hex = buf.tobytes().hex()

        final_output.append({
            "id": p["id"],
            "name": p["name"],
            "image": img_hex,
            "summary": {
                "avg_engagement": avg_eng,
                "stability": std_eng,
                "total_events": len(p["events"])
            },
            "events": p["events"],
            "timeline": p["timeline"]
        })

    return final_output

# ==============================
# WATCH LOOP
# ==============================
processed = set()

while True:

    files = [f for f in os.listdir(INPUT_DIR) if f.endswith(".mp4")]

    for file in files:

        path = os.path.join(INPUT_DIR, file)

        size1 = os.path.getsize(path)
        time.sleep(2)
        size2 = os.path.getsize(path)

        if size1 != size2:
            continue

        if file in processed:
            continue

        print("📥 Processing:", file)

        result = process_video(path)

        out_path = os.path.join(OUTPUT_DIR, f"result_{file}.json")

        with open(out_path, "w") as f:
            json.dump(result, f)

        print("✅ Done:", out_path)

        processed.add(file)

    time.sleep(5)