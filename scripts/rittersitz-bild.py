"""Leitet das Bild des Rittersitzes aus der Fürstenburg ab (src/assets/sprites/court/castle.webp):
Bergfried, rechter Flügel und Eckturm, ohne Graben und Brücke, Fahnen in Blau und Silber statt des fürstlichen Adlers.
Dazu eine reine Lichtmaske der Fenster in gleicher Größe. Aufruf: python scripts/rittersitz-bild.py"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent / "src/assets/sprites"
src = Image.open(ROOT / "court/castle.webp").convert("RGBA")
W, H = src.size

# Umriss in dreifacher Größe des Ausgangsbilds
UMRISS = [
    (632, 236), (632, 214), (646, 214), (646, 192), (660, 192), (660, 172), (677, 172), (677, 152), (694, 152), (694, 92),
    (740, 92), (740, 120), (770, 120), (770, 0), (1440, 0), (1440, 700), (1370, 704), (1370, 800), (1267, 868),
    (1200, 838), (1120, 888), (1030, 848), (966, 882), (742, 772), (742, 690), (724, 682), (676, 650), (634, 640),
]
mask = Image.new("L", (W * 3, H * 3), 0)
ImageDraw.Draw(mask).polygon(UMRISS, fill=255)
mask = mask.resize((W, H), Image.LANCZOS)
a = np.asarray(src).astype(float)
a[..., 3] = np.minimum(a[..., 3], np.asarray(mask))

# Fahnen und Wappentuch: Rot wird Blau, Gelb wird Silber, der Adler verschwindet
def tuch(x0, y0, x1, y1):
    x0, y0, x1, y1 = (int(v / 3) for v in (x0, y0, x1, y1))
    t = a[y0:y1, x0:x1]
    r, g, b = t[..., 0], t[..., 1], t[..., 2]
    rot = (r > 120) & (g < 75) & (b < 75)
    gelb = (r > 170) & (g > 120) & (b < 110)
    stoff = ndimage.binary_closing(rot | gelb, iterations=2) & (t[..., 3] > 0)
    hell = np.clip(r / 200, 0.55, 1.1)[..., None]
    silber = ndimage.binary_fill_holes(ndimage.binary_closing(gelb, iterations=3))
    stoff |= silber
    farbe = np.where(silber[..., None], [206, 212, 220], [44, 78, 138])
    t[..., :3] = np.where(stoff[..., None], np.clip(farbe * np.where(silber[..., None], 1, hell), 0, 255), t[..., :3])

tuch(684, 384, 728, 520)
# Wappentuch am Bergfried: oben Silber, unten Blau, ohne Reste von Adler, Kreuz und gelbem Saum
for y in range(H):
    for x in range(W):
        X, Y = x * 3 + 1.5, y * 3 + 1.5
        if 687 <= X <= 725 and 391 <= Y <= 508:
            falte = 1.05 - 0.22 * abs((X - 701) / 21)
            a[y, x, :3] = np.array([206, 212, 220] if Y < 449 else [44, 78, 138]) * falte
tuch(780, 24, 874, 86)
tuch(1274, 340, 1312, 394)

img = Image.fromarray(a.astype("uint8"), "RGBA")
box = img.getbbox()
img = img.crop(box)
out = ROOT / "mark"
img.save(out / "rittersitz.webp", quality=92, method=6)

# Fenster im fertigen Bild, von Hand gesetzt: Mitte, Breite, Höhe in dreifacher Größe
FENSTER = [
    (67, 345, 17, 38), (109, 370, 17, 38), (50, 424, 9, 32), (119, 462, 11, 34), (88, 272, 9, 28), (219, 377, 8, 22),
    (191, 466, 8, 24), (262, 512, 17, 40), (312, 543, 17, 40), (360, 573, 17, 40), (262, 602, 11, 24), (357, 652, 13, 28),
    (447, 652, 19, 42), (538, 657, 15, 42), (320, 440, 15, 24), (450, 572, 9, 28), (604, 620, 9, 28), (687, 620, 11, 32),
    (604, 722, 9, 28), (687, 722, 11, 32),
]
licht = Image.new("L", (img.width * 3, img.height * 3), 0)
z = ImageDraw.Draw(licht)
for x, y, b, h in FENSTER:
    z.rounded_rectangle((x - b / 2, y - h / 2, x + b / 2, y + h / 2), radius=b / 2, fill=235, corners=(True, True, False, False))
licht = np.asarray(licht.filter(ImageFilter.GaussianBlur(1.5)).resize(img.size, Image.LANCZOS)).astype(float)
# Nur das dunkle Glas leuchtet voll; Fensterkreuz und Gewände bleiben im Licht als dunklere Linien stehen
grau = np.asarray(img.convert("L")).astype(float)
for x, y, b, h in FENSTER:
    x0, x1, y0, y1 = int((x - b / 2) / 3) - 1, int((x + b / 2) / 3) + 2, int((y - h / 2) / 3) - 1, int((y + h / 2) / 3) + 2
    g = grau[y0:y1, x0:x1]
    innen = g[licht[y0:y1, x0:x1] > 120]
    dunkel, hell = np.percentile(innen, 45), max(np.percentile(innen, 95), np.percentile(innen, 45) + 25)
    licht[y0:y1, x0:x1] *= 1 - 0.72 * np.clip((g - dunkel) / (hell - dunkel), 0, 1)
licht = Image.fromarray(licht.astype("uint8"), "L")
nacht = Image.new("RGBA", img.size, (255, 196, 92, 0))
nacht.putalpha(licht)
nacht.save(out / "rittersitz-night.webp", quality=90, method=6)
print(box, img.size)
