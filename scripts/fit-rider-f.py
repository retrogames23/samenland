#!/usr/bin/env python3
"""Fits the painted sheets of the mounted Schulzin into the game's rider layout.

  python3 scripts/fit-rider-f.py <front.jpg> <rear.jpg>      (run from the repository root)

Input: two green-screen sheets (flat RGB 0 255 0), four trot frames in a row each, painted after rider.webp /
rider-back.webp with only the rider replaced (art brief of 14 Dec 2026, painted by Gemini). The script keys out the
green, cuts the four figures and lays each onto the matching reference frame — same width from tail to nose, same
lowest hoof — so the trot and its ground line are those of the shared rider. Writes rider-f.webp / rider-f-back.webp.
"""
from PIL import Image
import numpy as np, sys
REF = "src/assets/sprites/"

def key(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    dom = g - np.maximum(r, b)                      # how much greener than anything else
    alpha = np.clip(1.0 - (dom - 25.0) / 70.0, 0.0, 1.0)
    g2 = np.minimum(g, np.maximum(r, b) + 6.0)      # despill: green never above the other channels
    out = np.dstack([r, np.where(alpha < 1.0, g2, np.minimum(g, np.maximum(r, b) + 40.0)), b, alpha * 255.0])
    return out

def bbox(alpha, thr=40):
    ys, xs = np.where(alpha > thr)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def resize_premult(rgba, size):
    a = rgba[..., 3:4] / 255.0
    pm = np.dstack([rgba[..., :3] * a, rgba[..., 3:4]]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(pm, "RGBA").resize(size, Image.LANCZOS)
    o = np.asarray(im).astype(np.float32); al = o[..., 3:4] / 255.0
    rgb = np.where(al > 0.004, o[..., :3] / np.maximum(al, 0.004), 0)
    return np.dstack([rgb, o[..., 3:4]]).clip(0, 255).astype(np.uint8)

def build(src, refname, outname):
    ref = np.asarray(Image.open(REF + refname + ".webp").convert("RGBA")); RH, RW = ref.shape[:2]; rn = RW // 4
    k = key(Image.open(src)); H, W = k.shape[:2]
    # the four figures: columns that hold anything, split at the widest empty gaps
    col = (k[..., 3] > 40).sum(axis=0) > 2
    runs = []; x = 0
    while x < W:
        if col[x]:
            s = x
            while x < W and col[x]: x += 1
            runs.append([s, x])
        else: x += 1
    while len(runs) > 4:                               # merge across the narrowest gap (a hoof detached from its horse)
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]; i = int(np.argmin(gaps))
        runs[i][1] = runs[i + 1][1]; del runs[i + 1]
    assert len(runs) == 4, runs
    sheet = np.zeros((RH, RW, 4), np.uint8); report = []
    for i, (x0, x1) in enumerate(runs):
        fig = k[:, x0:x1]; bx0, by0, bx1, by1 = bbox(fig[..., 3]); fig = fig[by0:by1, bx0:bx1]
        rf = ref[:, i * rn:(i + 1) * rn]; rx0, ry0, rx1, ry1 = bbox(rf[..., 3])
        s = (rx1 - rx0) / fig.shape[1]                 # same width from tail to nose
        w, h = rx1 - rx0, max(1, round(fig.shape[0] * s))
        top = ry1 - h                                  # same lowest hoof
        if top < 0: s2 = ry1 / fig.shape[0]; w, h, top = max(1, round(fig.shape[1] * s2)), ry1, 0
        small = resize_premult(fig, (w, h))
        ox = rx0 + ((rx1 - rx0) - w) // 2
        cell = Image.new("RGBA", (rn, RH), (0, 0, 0, 0)); cell.alpha_composite(Image.fromarray(small, "RGBA"), (ox, top))
        sheet[:, i * rn:(i + 1) * rn] = np.asarray(cell)
        report.append(f"frame {i}: source {fig.shape[1]}x{fig.shape[0]} scale {s:.3f} -> {w}x{h} at x{ox} y{top} | reference box x{rx0}-{rx1} y{ry0}-{ry1} | clipped top: {top == 0 and h == ry1 and ry1 - round(fig.shape[0]*s) < 0}")
    Image.fromarray(sheet, "RGBA").save(REF + outname + ".webp", quality=92, method=6)
    print(outname, (W, H), runs); print("\n".join(report))
    return sheet, ref

if len(sys.argv) != 3: raise SystemExit(__doc__)
build(sys.argv[1], "rider", "rider-f")
build(sys.argv[2], "rider-back", "rider-f-back")
