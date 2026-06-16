# ==============================
# INSTALL LIBRARIES
# ==============================
!pip install decord timm -q

import os
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

import torch
import timm
import random
import numpy as np
import pandas as pd
from pathlib import Path
from tqdm import tqdm
import torch.nn as nn
import torch.optim as optim
import torchvision.transforms as T
from torch.utils.data import Dataset, DataLoader
from torch.amp import autocast, GradScaler
from decord import VideoReader, cpu
from functools import lru_cache

# ==============================
# CONFIG
# ==============================
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'

BATCH_SIZE = 8       # smaller batch for safety
NUM_FRAMES = 12      # fewer frames -> faster
IMG_SIZE = 144
EPOCHS = 40
LR = 1e-4

CACHE_SIZE = 500     # LRU cache limit

LABEL_COLS = ['boredom','engagement','confusion','frustration']

DATASET_ROOT = Path('/kaggle/input/datasets/savinps/google-drive-downloaded-dataset/DAiSEE')
VIDEO_ROOT = DATASET_ROOT / 'DataSet'

TRAIN_CSV = DATASET_ROOT / 'Labels/TrainLabels.csv'
VAL_CSV   = DATASET_ROOT / 'Labels/ValidationLabels.csv'

BEST_MODEL_PATH = "daisee_best_model.pth"

# ==============================
# TEMPORAL JITTER
# ==============================
def temporal_jitter(frames):
    if random.random() < 0.3:
        i = random.randint(0, len(frames)-1)
        j = random.randint(0, len(frames)-1)
        frames[i] = frames[j]
    return frames

# ==============================
# LRU CACHE FOR FRAMES
# ==============================
@lru_cache(maxsize=CACHE_SIZE)
def read_video_frames(path_str):
    vr = VideoReader(path_str, ctx=cpu(0))
    idxs = np.linspace(0, len(vr)-1, NUM_FRAMES).astype(int)
    frames = vr.get_batch(idxs).asnumpy()
    return frames

# ==============================
# DATASET
# ==============================
class DAiSEEDataset(Dataset):
    def __init__(self, csv_path, augment=False):
        df = pd.read_csv(csv_path)
        df.columns = df.columns.str.strip().str.lower()

        print("Mapping videos...")
        self.video_map = {f.name:str(f) for f in VIDEO_ROOT.rglob('*') if f.suffix in ['.mp4','.avi']}
        self.samples = []
        for _, row in df.iterrows():
            cid = str(row['clipid'])
            path = self.video_map.get(cid) or self.video_map.get(cid+".mp4")
            if path:
                self.samples.append((path,[int(row[c]) for c in LABEL_COLS]))
        print("Indexed", len(self.samples), "videos")

        if augment:
            self.transform = T.Compose([
                T.ToPILImage(),
                T.RandomResizedCrop(IMG_SIZE, scale=(0.8,1.0)),
                T.RandomHorizontalFlip(),
                T.ColorJitter(0.4,0.4,0.3),
                T.RandomGrayscale(p=0.05),
                T.ToTensor(),
                T.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225])
            ])
        else:
            self.transform = T.Compose([
                T.ToPILImage(),
                T.Resize((IMG_SIZE,IMG_SIZE)),
                T.ToTensor(),
                T.Normalize([0.485,0.456,0.406],[0.229,0.224,0.225])
            ])

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        path, labels = self.samples[idx]
        try:
            frames = read_video_frames(path)
            frames = list(frames)
            frames = temporal_jitter(frames)
            vid = torch.stack([self.transform(f) for f in frames]).permute(1,0,2,3)
            return vid, torch.tensor(labels)
        except:
            return torch.zeros(3,NUM_FRAMES,IMG_SIZE,IMG_SIZE), torch.tensor(labels)

# ==============================
# TEMPORAL ATTENTION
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
        w = self.attn(x)
        w = torch.softmax(w, dim=1)
        return torch.sum(w*x, dim=1)

# ==============================
# MODEL
# ==============================
class CAPENv17(nn.Module):
    def __init__(self):
        super().__init__()
        self.backbone = timm.create_model('convnext_tiny', pretrained=True, num_classes=0)
        dim = self.backbone.num_features
        self.pos_embed = nn.Parameter(torch.randn(1, NUM_FRAMES, dim))
        layer = nn.TransformerEncoderLayer(d_model=dim, nhead=4, dim_feedforward=512, dropout=0.1, batch_first=True)
        self.transformer = nn.TransformerEncoder(layer, num_layers=1)
        self.pool = TemporalAttention(dim)
        self.feature_dropout = nn.Dropout(0.3)
        def make_head(dim):
            return nn.Sequential(
                nn.LayerNorm(dim),
                nn.Linear(dim,128),
                nn.GELU(),
                nn.Dropout(0.3),
                nn.Linear(128,4)
            )
        self.heads = nn.ModuleList([make_head(dim) for _ in range(4)])
    def forward(self, x):
        B,C,T,H,W = x.shape
        x = x.permute(0,2,1,3,4).reshape(-1,C,H,W)
        feats = self.backbone(x)
        feats = feats.view(B,T,-1)
        feats = self.transformer(feats + self.pos_embed)
        feats = self.feature_dropout(feats)
        pooled = self.pool(feats)
        return {k:self.heads[i](pooled) for i,k in enumerate(LABEL_COLS)}

# ==============================
# ORDINAL LOSS
# ==============================
def ordinal_loss(logits, targets, smoothing=0.15):
    probs = torch.softmax(logits, dim=1)
    cum_probs = torch.cumsum(probs, dim=1)
    targets_oh = torch.zeros_like(probs).scatter_(1, targets.unsqueeze(1), 1)
    targets_oh = targets_oh * (1 - smoothing) + smoothing / 4
    cum_targets = torch.cumsum(targets_oh, dim=1)
    return torch.mean((cum_probs - cum_targets)**2)

# ==============================
# TRAIN
# ==============================
def train():
    train_ds = DAiSEEDataset(TRAIN_CSV, augment=True)
    val_ds = DAiSEEDataset(VAL_CSV)

    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0, pin_memory=True)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, num_workers=0, pin_memory=True)

    model = CAPENv17().to(DEVICE)

    optimizer = optim.AdamW([
        {'params': model.backbone.parameters(), 'lr': 0.0},  # frozen first
        {'params': [p for n,p in model.named_parameters() if 'backbone' not in n], 'lr': LR}
    ], weight_decay=0.01)

    scheduler = optim.lr_scheduler.OneCycleLR(optimizer, max_lr=LR, steps_per_epoch=len(train_loader), epochs=EPOCHS)
    scaler = GradScaler()
    best_acc = 0

    for epoch in range(EPOCHS):
        print(f"\nEpoch {epoch+1}/{EPOCHS}")
        model.train()
        train_correct, train_total = 0,0
        pbar = tqdm(train_loader)
        for vids, labels in pbar:
            vids, labels = vids.to(DEVICE), labels.to(DEVICE)
            optimizer.zero_grad()
            with autocast(device_type='cuda'):
                out = model(vids)
                loss = sum(ordinal_loss(out[k], labels[:,i]) for i,k in enumerate(LABEL_COLS))/4
            batch_correct = sum((out[k].argmax(1)==labels[:,i]).sum().item() for i,k in enumerate(LABEL_COLS))
            train_correct += batch_correct
            train_total += labels.size(0)*4
            train_acc = train_correct/train_total
            scaler.scale(loss).backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.0)
            scaler.step(optimizer)
            scaler.update()
            scheduler.step()
            pbar.set_postfix(loss=f"{loss.item():.4f}", acc=f"{train_acc:.3f}")

        # UNFREEZE BACKBONE AFTER 5 EPOCHS
        if epoch == 4:
            for param in model.backbone.parameters():
                param.requires_grad = True
            optimizer.param_groups[0]['lr'] = LR / 10
            print("✅ Backbone unfrozen, LR reduced for pretrained weights")

        # VALIDATION
        model.eval()
        correct = {k:0 for k in LABEL_COLS}
        total = 0
        with torch.no_grad():
            for vids, labels in val_loader:
                vids, labels = vids.to(DEVICE), labels.to(DEVICE)
                out = model(vids)
                total += labels.size(0)
                for i,k in enumerate(LABEL_COLS):
                    preds = out[k].argmax(1)
                    correct[k] += (preds == labels[:,i]).sum().item()
        val_acc = np.mean([correct[k]/total for k in LABEL_COLS])
        print("\nValidation Accuracy:", val_acc)
        for k in LABEL_COLS:
            print(k, correct[k]/total)

        # SAVE BEST MODEL
        if val_acc > best_acc:
            best_acc = val_acc
            torch.save(model.state_dict(), BEST_MODEL_PATH)
            print("💾 Saved best model")

if __name__=="__main__":
    train()