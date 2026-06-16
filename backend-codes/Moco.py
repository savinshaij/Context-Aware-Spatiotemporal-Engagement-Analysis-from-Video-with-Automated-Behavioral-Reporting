# ==============================
# INSTALL & IMPORTS
# ==============================
!pip install timm scikit-learn matplotlib decord pandas -q

import os
import random
import pandas as pd
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import Dataset, DataLoader
from pathlib import Path
from tqdm import tqdm
from sklearn.cluster import KMeans
from sklearn.manifold import TSNE
from sklearn.preprocessing import StandardScaler
import matplotlib.pyplot as plt
from decord import VideoReader, cpu

# ==============================
# CONFIG & PATHS
# ==============================
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'
CHECKPOINT_PATH = "moco_checkpoint.pth"
RESUME = True  # Set to True to automatically pick up where you left off

NUM_FRAMES = 12
IMG_SIZE = 112
BATCH_SIZE = 8
EPOCHS = 15
LR = 1e-4

# MoCo Specifics
TEMP = 0.07
QUEUE_SIZE = 1024
MOMENTUM = 0.999
EMB_DIM = 128

DATASET_ROOT = Path('/kaggle/input/datasets/savinps/google-drive-downloaded-dataset/DAiSEE')
VIDEO_ROOT = DATASET_ROOT / 'DataSet'
TRAIN_CSV = DATASET_ROOT / 'Labels/TrainLabels.csv'

torch.backends.cudnn.benchmark = True

# ==============================
# HELPER FUNCTIONS
# ==============================
def temporal_split(video):
    T = video.shape[1]
    length = T // 2
    if T <= length: return video, video
    s1 = random.randint(0, T - length)
    s2 = random.randint(0, T - length)
    return video[:, s1:s1+length], video[:, s2:s2+length]

def augment(x):
    if random.random() < 0.5: x = torch.flip(x, dims=[3])
    x = F.interpolate(x.unsqueeze(0), size=(NUM_FRAMES, IMG_SIZE, IMG_SIZE), 
                      mode='trilinear', align_corners=False).squeeze(0)
    if random.random() < 0.5: x = x * (0.6 + 0.8 * torch.rand(1, device=x.device))
    if random.random() < 0.3: x = x + 0.05 * torch.randn_like(x)
    return x.clamp(0,1)

def augment_eval(x):
    return F.interpolate(x.unsqueeze(0), size=(NUM_FRAMES, IMG_SIZE, IMG_SIZE), 
                         mode='trilinear', align_corners=False).squeeze(0)

# ==============================
# DATASET
# ==============================
class DAiSEEUnsupervised(Dataset):
    def __init__(self, csv_path):
        df = pd.read_csv(csv_path)
        df.columns = df.columns.str.strip().str.lower()
        print("Mapping videos...")
        self.video_map = {f.name: str(f) for f in VIDEO_ROOT.rglob('*') if f.suffix in ['.mp4', '.avi']}
        self.samples = [self.video_map.get(str(cid)) or self.video_map.get(str(cid)+".mp4") 
                        for cid in df['clipid'] if (self.video_map.get(str(cid)) or self.video_map.get(str(cid)+".mp4"))]
        print(f"Indexed {len(self.samples)} videos")

    def __len__(self): return len(self.samples)

    def __getitem__(self, idx):
        try:
            vr = VideoReader(self.samples[idx], ctx=cpu(0))
            idxs = np.linspace(0, len(vr)-1, NUM_FRAMES*2).astype(int)
            frames = torch.tensor(vr.get_batch(idxs).asnumpy()).permute(3,0,1,2).float()/255.0
            return frames, idx
        except: return torch.zeros(3, NUM_FRAMES*2, IMG_SIZE, IMG_SIZE), idx

# ==============================
# MODEL ARCHITECTURE
# ==============================
class Encoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.backbone = timm.create_model('convnext_tiny', pretrained=True, num_classes=0)
        dim = self.backbone.num_features
        self.pos = nn.Parameter(torch.randn(1, NUM_FRAMES, dim))
        self.temporal = nn.TransformerEncoder(nn.TransformerEncoderLayer(d_model=dim, nhead=4, batch_first=True), num_layers=2)
        self.pool = nn.AdaptiveAvgPool1d(1)
        self.dim = dim

    def forward(self, x):
        B,C,T,H,W = x.shape
        x = x.permute(0,2,1,3,4).reshape(-1,C,H,W)
        f = self.backbone(x).view(B,T,-1)
        f = self.temporal(f + self.pos).permute(0,2,1)
        return self.pool(f).squeeze(-1)

class MoCo(nn.Module):
    def __init__(self):
        super().__init__()
        self.q_encoder = Encoder(); self.k_encoder = Encoder()
        self.q_proj = nn.Sequential(nn.Linear(self.q_encoder.dim, 512), nn.BatchNorm1d(512), nn.ReLU(), nn.Linear(512, EMB_DIM))
        self.k_proj = nn.Sequential(nn.Linear(self.k_encoder.dim, 512), nn.BatchNorm1d(512), nn.ReLU(), nn.Linear(512, EMB_DIM))

        for p_q, p_k in zip(list(self.q_encoder.parameters())+list(self.q_proj.parameters()), 
                            list(self.k_encoder.parameters())+list(self.k_proj.parameters())):
            p_k.data.copy_(p_q.data)
            p_k.requires_grad = False

        self.register_buffer("queue", F.normalize(torch.randn(EMB_DIM, QUEUE_SIZE), dim=0))
        self.register_buffer("ptr", torch.zeros(1, dtype=torch.long))

    @torch.no_grad()
    def momentum_update(self):
        params_q = list(self.q_encoder.parameters()) + list(self.q_proj.parameters())
        params_k = list(self.k_encoder.parameters()) + list(self.k_proj.parameters())
        for q, k in zip(params_q, params_k):
            k.data = k.data * MOMENTUM + q.data * (1 - MOMENTUM)

    @torch.no_grad()
    def enqueue(self, keys):
        B = keys.shape[0]; ptr = int(self.ptr)
        if ptr + B <= QUEUE_SIZE: self.queue[:, ptr:ptr+B] = keys.T
        else:
            rem = QUEUE_SIZE - ptr
            self.queue[:, ptr:] = keys.T[:, :rem]
            self.queue[:, :B-rem] = keys.T[:, rem:]
        self.ptr[0] = (ptr + B) % QUEUE_SIZE

    def forward(self, x1, x2):
        q = F.normalize(self.q_proj(self.q_encoder(x1)), dim=1)
        with torch.no_grad():
            self.momentum_update()
            k = F.normalize(self.k_proj(self.k_encoder(x2)), dim=1)
        
        l_pos = torch.einsum('nc,nc->n', [q, k]).unsqueeze(-1)
        l_neg_queue = torch.einsum('nc,ck->nk', [q, self.queue.clone().detach()])
        logits = torch.cat([l_pos, l_neg_queue], dim=1) / TEMP
        self.enqueue(k)
        return logits

# ==============================
# TRAINING WITH CHECKPOINTING
# ==============================
dataset = DAiSEEUnsupervised(TRAIN_CSV)
loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=True, drop_last=True, num_workers=2, pin_memory=True)

model = MoCo().to(DEVICE)
opt = torch.optim.AdamW(model.parameters(), lr=LR)
scaler = torch.amp.GradScaler('cuda') if DEVICE == 'cuda' else None

start_epoch = 0
if RESUME and os.path.exists(CHECKPOINT_PATH):
    print(f"==> Resuming from checkpoint...")
    ckpt = torch.load(CHECKPOINT_PATH, map_location=DEVICE)
    model.load_state_dict(ckpt['model_state'])
    opt.load_state_dict(ckpt['opt_state'])
    start_epoch = ckpt['epoch']
    print(f"==> Loaded. Starting from Epoch {start_epoch+1}")

print("Training...")
for ep in range(start_epoch, EPOCHS):
    model.train()
    total_loss = 0
    pbar = tqdm(loader, desc=f"Epoch {ep+1}/{EPOCHS}")
    
    for i, (vids, _) in enumerate(pbar):
        vids = vids.to(DEVICE, non_blocking=True)
        x1 = torch.stack([augment(temporal_split(v)[0]) for v in vids])
        x2 = torch.stack([augment(temporal_split(v)[1]) for v in vids])

        with torch.amp.autocast('cuda', enabled=(DEVICE=='cuda')):
            logits = model(x1, x2)
            labels = torch.zeros(logits.size(0), dtype=torch.long).to(DEVICE)
            loss = F.cross_entropy(logits, labels)

        opt.zero_grad(set_to_none=True)
        if scaler:
            scaler.scale(loss).backward()
            scaler.step(opt)
            scaler.update()
        else:
            loss.backward(); opt.step()

        total_loss += loss.item()
        pbar.set_description(f"Loss: {total_loss/(i+1):.4f}")

    # Save Checkpoint
    checkpoint = {
        'epoch': ep + 1,
        'model_state': model.state_dict(),
        'opt_state': opt.state_dict(),
        'loss': total_loss/len(loader)
    }
    torch.save(checkpoint, CHECKPOINT_PATH)
    print(f"Checkpoint saved at {CHECKPOINT_PATH}")

# ==============================
# CLUSTERING & TSNE (Final Epoch)
# ==============================
print("\n--- Generating Features for Clustering ---")
model.eval()
feats, idxs_saved = [], []
with torch.no_grad():
    for vids, idxs in tqdm(loader):
        x = torch.stack([augment_eval(temporal_split(v)[0]) for v in vids]).to(DEVICE)
        h = model.q_encoder(x)
        feats.append(h.cpu().numpy())
        idxs_saved.extend(idxs.numpy())

features_enc = StandardScaler().fit_transform(np.concatenate(feats))
kmeans = KMeans(n_clusters=5, random_state=42).fit(features_enc)

tsne = TSNE(n_components=2, perplexity=30, random_state=42)
emb2d = tsne.fit_transform(features_enc)

plt.figure(figsize=(10,7))
plt.scatter(emb2d[:,0], emb2d[:,1], c=kmeans.labels_, cmap='tab10', alpha=0.6)
plt.title("Discovered Behavior Clusters")
plt.colorbar()
plt.show()

print("✅ Training and Analysis Complete.")