"""Writes docs/grafik/asset-bestand.tsv: every picture under src/assets with size, weight, loading class and rough measurements.
Usage: python3 scripts/grafik/bestand.py [output of fluchtung.py]   (needs numpy, Pillow, scipy). Reads pictures only, changes none."""
import os, re, sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
R = "src/assets/"
src = open("src/game/assets.ts").read()
excluded = set()
for m in re.findall(r'"!@/assets/([^"]+)"', src):
    a = re.match(r"(.*)\{(.*)\}(.*)", m)
    excluded |= {a[1] + x + a[3] for x in a[2].split(",")} if a else {m}
late = re.compile(r"/night/|/stube/|/doorgreen/|deer|boar|hunter|-night")
d = {}
if len(sys.argv) > 1:
    for l in open(sys.argv[1]):
        if "d=" in l and l.count("nan->nan") < 2: d[l.split()[0]] = l.rsplit("d=", 1)[1].strip()
rows = []
for f in sorted(glob.glob(R + "**/*", recursive=True)):
    if not re.search(r"\.(webp|png|jpe?g|avif)$", f): continue
    p = f[len(R):]
    a = np.asarray(Image.open(f).convert("RGBA")).astype(int); A = a[..., 3]; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    o = A > 40; e = o & ~nd.binary_erosion(A > 200, iterations=3); n = e.sum()
    fringe = 100 * (e & (r - g > 18) & (b - g > 18)).sum() / n if n and (A < 40).any() else None
    v = a[..., :3][A > (128 if (A > 128).any() else -1)]; hi, lo = v.max(1), v.min(1)
    if p.startswith("encounters/"): k = "bei Begegnung"
    elif p in excluded: k = "nicht ausgeliefert"
    elif p.startswith(("sprites/", "terrain/")) and p.endswith((".webp", ".png")): k = "nachgeladen" if late.search(f) else "Kern (vorab)"
    else: k = "Einzelimport"
    m = re.match(r"sprites/cohesive/([^/]+)\.webp$", p)
    rows.append([p, a.shape[1], a.shape[0], os.path.getsize(f), k, "%.2f" % ((hi - lo) / np.maximum(hi, 1)).mean(), "%d" % (v @ [.2126, .7152, .0722]).mean(),
                 "" if fringe is None else "%.1f" % fringe, d.get(m[1], "") if m else ""])
with open("docs/grafik/asset-bestand.tsv", "w") as t:
    t.write("pfad\tbreite\thoehe\tbytes\tladeklasse\tsaettigung\thelligkeit\tvioletter_saum_prozent\tfluchtung_d\n")
    for z in rows: t.write("\t".join(map(str, z)) + "\n")
s = {}
for z in rows: q = s.setdefault(z[4], [0, 0, 0]); q[0] += 1; q[1] += z[3]; q[2] += z[1] * z[2] * 4
for k, q in s.items(): print("%-20s %4d Dateien %6.2f MB  %6.1f MB dekodiert" % (k, q[0], q[1] / 1e6, q[2] / 1e6))
h = [z for z in rows if re.match(r"sprites/cohesive/[^/]+\.webp$", z[0]) and z[7]]
print("Gebäude mit Saum > 3 %:", sum(float(z[7]) > 3 for z in h), ">10 %:", sum(float(z[7]) > 10 for z in h), "von", len(h))
