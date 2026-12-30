"""Checks building pictures against the measurable rules of docs/grafik/STILVORLAGE.md (draft). Reads only, changes nothing.
Usage: python3 scripts/grafik/bildpruefung.py picture.webp ...   (needs numpy, Pillow, scipy, OpenCV)
Every value is a hint for the eye, not an approval; "?" means the picture has too few straight edges to measure."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from fluchtung import measure
SLOPE, CONVERGE, FRINGE, LIGHT, SATURATION, FRONT = (.45, .55), .07, 1.0, (1.0, 1.2), (.25, .60), (.25, .75)
def check(f):
    a = np.asarray(Image.open(f).convert("RGBA")).astype(float); A = a[..., 3]; h, w = A.shape; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = A > 200; res = {}
    if (A > 40).all(): return {"Grund": ("nicht transparent", False)}
    ys, xs = np.where(A > 40); margin = max(xs.min(), ys.min(), w - 1 - xs.max(), h - 1 - ys.max())
    res["Maße"] = (f"{w}x{h}", max(w, h) == 480 and margin <= 1)
    e = (A > 40) & ~nd.binary_erosion(m, iterations=3)
    v = 100 * (e & (r - g > 18) & (b - g > 18)).sum() / max(1, e.sum()); res["Saum %"] = (f"{v:.1f}", v <= FRINGE)
    q = measure(f) or [(np.nan,) * 3] * 2; s = [x[0] for x in q if not np.isnan(x[0])]; d = [abs(x[0] - x[1]) for x in q if not np.isnan(x[0])]
    res["Grundkante"] = ("/".join("%.2f" % x for x in s) or "?", all(SLOPE[0] <= x <= SLOPE[1] for x in s) if s else None)
    res["Fluchtung"] = ("%.2f" % max(d) if d else "?", max(d) <= CONVERGE if d else None)
    fx = np.median(np.where(A[ys.max()] > 40)[0]) / w; res["Vorderecke"] = (f"{fx:.2f}", FRONT[0] <= fx <= FRONT[1])
    # wall light: mean brightness left and right of the front corner, lower half of the picture (mostly walls, little roof)
    L = a[..., :3] @ [.2126, .7152, .0722]; c = int(fx * w); low = m.copy(); low[: h // 2] = False; l, t = low[:, :c], low[:, c:]
    k = L[:, :c][l].mean() / L[:, c:][t].mean() if l.sum() > 200 and t.sum() > 200 else np.nan
    res["Licht l/r"] = ("?" if np.isnan(k) else f"{k:.2f}", None if np.isnan(k) else LIGHT[0] <= k <= LIGHT[1])
    p = a[..., :3][m]; mx = p.max(1); sat = ((mx - p.min(1)) / np.maximum(mx, 1)).mean(); res["Sättigung"] = (f"{sat:.2f}", SATURATION[0] <= sat <= SATURATION[1])
    return res
if __name__ == "__main__":
    n = {}
    for f in sys.argv[1:]:
        R = check(f)
        for k, (_, ok) in R.items(): c = n.setdefault(k, [0, 0]); c[0] += bool(ok); c[1] += ok is not None
        print(f"{os.path.basename(f):28}", "  ".join(f"{k} {v}{'' if ok else ' ?' if ok is None and v != '?' else '' if ok is None else ' !'}" for k, (v, ok) in R.items()))
    print("im Rahmen (von messbaren):", ", ".join(f"{k} {a}/{b}" for k, (a, b) in n.items()))
