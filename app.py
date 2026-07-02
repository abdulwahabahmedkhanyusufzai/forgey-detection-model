import os
import cv2
import math
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image
from io import BytesIO
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import uvicorn
from transformers import AutoImageProcessor, AutoModel

# --- Configuration ---
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
DINO_PATH = "facebook/dinov2-base" # Or your local path to DINOv2
MODEL_LOC = "./model_seg_final.pt" # Update this to your local weights path
IMG_SIZE = 518
AREA_THR = 200
MEAN_THR = 0.22
USE_TTA = True

app = FastAPI(
    title="Scientific Image Forgery Detection API",
    description="Detects manipulated regions in scientific images using DINOv2 + adaptive segmentation.",
    version="1.0.0",
)

# ── CORS (allow frontend to call the API) ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, restrict to your frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Serve frontend static files ──
import os as _os
if _os.path.isdir("./frontend"):
    app.mount("/app", StaticFiles(directory="frontend", html=True), name="frontend")

    @app.get("/")
    async def serve_root():
        return FileResponse("frontend/index.html")

# --- Model Definitions (From your Notebook) ---
class DinoTinyDecoder(nn.Module):
    def __init__(self, in_ch=768, out_ch=1):
        super().__init__()
        self.block1 = nn.Sequential(nn.Conv2d(in_ch, 384, 3, padding=1), nn.ReLU(inplace=True), nn.Dropout2d(0.1))
        self.block2 = nn.Sequential(nn.Conv2d(384, 192, 3, padding=1), nn.ReLU(inplace=True), nn.Dropout2d(0.1))
        self.block3 = nn.Sequential(nn.Conv2d(192, 96, 3, padding=1), nn.ReLU(inplace=True))
        self.conv_out = nn.Conv2d(96, out_ch, kernel_size=1)
    
    def forward(self, f, target_size):
        x = F.interpolate(self.block1(f), size=(74, 74), mode='bilinear', align_corners=False)
        x = F.interpolate(self.block2(x), size=(148, 148), mode='bilinear', align_corners=False)
        x = F.interpolate(self.block3(x), size=(296, 296), mode='bilinear', align_corners=False)
        x = self.conv_out(x)
        return F.interpolate(x, size=target_size, mode='bilinear', align_corners=False)

class DinoSegmenter(nn.Module):
    def __init__(self, encoder, processor):
        super().__init__()
        self.encoder, self.processor = encoder, processor
        for p in self.encoder.parameters(): p.requires_grad = False
        self.seg_head = DinoTinyDecoder(768, 1)
        
    def forward_features(self, x):
        imgs = (x*255).clamp(0,255).byte().permute(0,2,3,1).cpu().numpy()
        inputs = self.processor(images=list(imgs), return_tensors="pt").to(x.device)
        feats = self.encoder(**inputs).last_hidden_state
        B, N, C = feats.shape
        fmap = feats[:,1:,:].permute(0,2,1)
        s = int(math.sqrt(N-1))
        return fmap.reshape(B, C, s, s)
        
    def forward_seg(self, x):
        fmap = self.forward_features(x)
        return self.seg_head(fmap, (IMG_SIZE, IMG_SIZE))

# --- Global Initialization ---
print("Loading models into memory...")
processor = AutoImageProcessor.from_pretrained(DINO_PATH)
encoder = AutoModel.from_pretrained(DINO_PATH).eval().to(DEVICE)
model_seg = DinoSegmenter(encoder, processor).to(DEVICE)

if os.path.exists(MODEL_LOC):
    model_seg.load_state_dict(torch.load(MODEL_LOC, map_location=DEVICE))
    print("✅ Custom weights loaded successfully.")
else:
    print("⚠️ Warning: Custom weights not found. Ensure MODEL_LOC is correct.")
model_seg.eval()

# --- Processing Pipeline ---
@torch.no_grad()
def segment_prob_map_with_tta(pil):
    x = torch.from_numpy(np.array(pil.resize((IMG_SIZE, IMG_SIZE)), np.float32)/255.).permute(2,0,1)[None].to(DEVICE)
    predictions = [torch.sigmoid(model_seg.forward_seg(x))]
    predictions.append(torch.flip(torch.sigmoid(model_seg.forward_seg(torch.flip(x, dims=[3]))), dims=[3]))
    predictions.append(torch.flip(torch.sigmoid(model_seg.forward_seg(torch.flip(x, dims=[2]))), dims=[2]))
    return torch.stack(predictions).mean(0)[0, 0].cpu().numpy()

def enhanced_adaptive_mask(prob, alpha_grad=0.45):
    gx = cv2.Sobel(prob, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(prob, cv2.CV_32F, 0, 1, ksize=3)
    grad_norm = np.sqrt(gx**2 + gy**2) / (np.sqrt(gx**2 + gy**2).max() + 1e-6)
    enhanced = cv2.GaussianBlur((1 - alpha_grad) * prob + alpha_grad * grad_norm, (3,3), 0)
    thr = np.mean(enhanced) + 0.3 * np.std(enhanced)
    mask = cv2.morphologyEx((enhanced > thr).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5,5), np.uint8))
    return cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3,3), np.uint8)), thr

# --- API Endpoint ---
@app.post("/detect-forgery")
async def detect_forgery(file: UploadFile = File(...)):
    image_data = await file.read()
    pil_image = Image.open(BytesIO(image_data)).convert("RGB")
    
    prob = segment_prob_map_with_tta(pil_image)
    mask, thr = enhanced_adaptive_mask(prob)
    mask_resized = cv2.resize(mask, pil_image.size, interpolation=cv2.INTER_NEAREST)
    
    area = int(mask_resized.sum())
    mask_small = cv2.resize(mask_resized, (IMG_SIZE, IMG_SIZE), interpolation=cv2.INTER_NEAREST)
    mean_inside = float(prob[mask_small == 1].mean()) if area > 0 else 0.0
    
    is_forged = bool(area >= AREA_THR and mean_inside >= MEAN_THR)
    
    return {
        "status": "success",
        "prediction": "forged" if is_forged else "authentic",
        "metrics": {
            "manipulated_area_pixels": area,
            "confidence_mean": round(mean_inside, 4),
            "calculated_threshold": round(float(thr), 4)
        }
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)