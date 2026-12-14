#!/usr/bin/env python3
"""Derives the mounted Schulzin from the shared rider sheets (run from the repository root: python3 scripts/derive-rider-f.py).

rider.webp / rider-back.webp show the prince's messenger: a bearded man in a hat. A woman mayor on horseback was drawn
with that sheet. This writes rider-f.webp / rider-f-back.webp: the hat and beard give way to the white veil and wimple
she wears on foot (talk-f-work*.webp), the coat is tinted to her brown dress. Horse, tack, pose and frame layout stay
pixel for pixel, so the trot and its ground line are the same.

A stopgap made by retouching, not a painted sheet: fine at the size the game draws a rider, plain when enlarged.
"""
from PIL import Image, ImageDraw, ImageFilter
import colorsys
SRC = "src/assets/sprites/"
VEIL, VEIL_SH, VEIL_LINE = (244, 239, 228), (222, 214, 198), (168, 158, 140)
SKIN, SKIN_SH = (214, 170, 140), (176, 128, 100)

def head_of(fr, x0, x1):
    px = fr.load(); w, h = fr.size
    for y in range(h):
        xs = [x for x in range(x0, x1) if px[x, y][3] > 120]
        if len(xs) >= 3: return (sum(xs) / len(xs), y)
    raise SystemExit("no head")

def dress(fr, box, S):
    """Grey-olive coat → the mayor's dark brown dress (keeps the painted light and folds)."""
    px = fr.load(); x0, y0, x1, y1 = box
    for y in range(max(0, y0), min(fr.height, y1)):
        for x in range(max(0, x0), min(fr.width, x1)):
            r, g, b, a = px[x, y]
            if a < 30: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < 0.34 and 0.05 < h < 0.30 and 0.12 < v < 0.80:      # the coat's olive grey, not horse, strap, satchel or skin
                nr, ng, nb = colorsys.hsv_to_rgb(0.05, 0.58, v * 0.72)
                px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)

def shade(big, layer, S):
    """Lay a painted layer on the sprite: soft edge, light from the upper right, a darker rim below — like the sheet's own cloth."""
    from PIL import ImageChops
    a = layer.getchannel("A")
    soft = layer.filter(ImageFilter.GaussianBlur(S * 0.45))
    # shadow: the layer's own alpha shifted down-left, darkens what it covers
    sh = ImageChops.offset(a, -S, int(S * 1.2)).filter(ImageFilter.GaussianBlur(S * 1.1))
    dark = Image.new("RGBA", big.size, (60, 48, 36, 0)); dark.putalpha(sh.point(lambda v: int(v * 0.10)))
    inner = Image.composite(dark, Image.new("RGBA", big.size, (0, 0, 0, 0)), a)
    soft.alpha_composite(inner)
    big.alpha_composite(soft)

def front(fr):
    S = 6
    cx, ty = head_of(fr, 50, 100)
    dress(fr, (int(cx) - 30, ty + 18, int(cx) + 26, ty + 66), S)
    big = fr.resize((fr.width * S, fr.height * S), Image.LANCZOS)
    P = lambda x, y: ((cx + x) * S, (ty + y) * S)
    hole = Image.new("L", big.size, 0); hd = ImageDraw.Draw(hole)
    hd.ellipse([P(-17, -2), P(19, 12.5)], fill=255)
    hole = hole.filter(ImageFilter.GaussianBlur(S * 0.4))
    from PIL import ImageChops
    big.putalpha(ImageChops.subtract(big.getchannel("A"), hole))
    # 1) the cloth behind: veil falling from the crown over neck and shoulders
    L = Image.new("RGBA", big.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.polygon([P(-4, 6), P(-7.5, 14), P(-9.5, 24), P(-7, 28.5), P(-1, 29.5), P(3, 26), P(4.5, 17), P(4, 8)], fill=VEIL_SH)
    shade(big, L, S)
    # 2) the face, turned to the right
    L = Image.new("RGBA", big.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.ellipse([P(1.8, 8.2), P(9.2, 18.6)], fill=SKIN)
    d.polygon([P(8.6, 12.5), P(10.2, 14.6), P(8.8, 15.2)], fill=SKIN)           # nose
    d.ellipse([P(1.8, 9), P(5, 18.6)], fill=SKIN_SH)                              # cheek in the cloth's shade
    d.ellipse([P(6.6, 12.1), P(7.6, 13.1)], fill=(52, 36, 28))                    # eye
    d.line([P(6.0, 11.3), P(8.0, 11.0)], fill=(96, 66, 50), width=max(1, S // 4)) # brow
    d.line([P(6.9, 16.2), P(8.5, 16.0)], fill=(158, 82, 72), width=max(1, S // 3))
    big.alpha_composite(L.filter(ImageFilter.GaussianBlur(S * 0.3)))
    # 3) the cloth in front: cap over the skull, band on the brow, wimple under the chin
    L = Image.new("RGBA", big.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.pieslice([P(-6.5, 2.5), P(9.5, 19)], 150, 372, fill=VEIL)
    d.polygon([P(-6, 9.5), P(-8.5, 17), P(-9, 24.5), P(-5.5, 26.5), P(-2.5, 17), P(-1.5, 9.5)], fill=VEIL)
    d.polygon([P(-0.5, 17.8), P(3.5, 19.6), P(8.6, 18.9), P(8.8, 22.5), P(5.5, 26), P(-1.5, 25.5)], fill=VEIL)
    d.polygon([P(-2, 9), P(2.2, 8.2), P(2.6, 18.5), P(-0.5, 18.5)], fill=VEIL)
    shade(big, L, S)
    d = ImageDraw.Draw(big)
    d.line([P(-2.5, 10), P(-5.5, 19), P(-6.5, 25.5)], fill=VEIL_LINE + (150,), width=max(1, S // 3))
    d.line([P(0.5, 20.2), P(4, 21.8), P(8.4, 20.8)], fill=VEIL_LINE + (140,), width=max(1, S // 3))
    d.arc([P(-5.5, 3.5), P(8.5, 17.5)], 215, 300, fill=(255, 252, 244, 200), width=max(1, S // 3))
    return big.resize(fr.size, Image.LANCZOS)

def back(fr):
    S = 6
    cx, ty = head_of(fr, 20, 70)
    dress(fr, (int(cx) - 22, ty + 12, int(cx) + 30, ty + 62), S)
    big = fr.resize((fr.width * S, fr.height * S), Image.LANCZOS)
    P = lambda x, y: ((cx + x) * S, (ty + y) * S)
    from PIL import ImageChops
    hole = Image.new("L", big.size, 0); hd = ImageDraw.Draw(hole)
    hd.ellipse([P(-13, -2), P(13, 11.5)], fill=255)
    big.putalpha(ImageChops.subtract(big.getchannel("A"), hole.filter(ImageFilter.GaussianBlur(S * 0.4))))
    L = Image.new("RGBA", big.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.polygon([P(-5.5, 8), P(-8.5, 19), P(-8, 26), P(-2, 29.5), P(5, 28.5), P(8.5, 24), P(8.5, 18), P(6, 8)], fill=VEIL_SH)
    shade(big, L, S)
    L = Image.new("RGBA", big.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.ellipse([P(-6.5, 2.5), P(6.8, 16.5)], fill=VEIL)
    d.polygon([P(-5, 11), P(-7.5, 22), P(-5, 26.5), P(0, 27.5), P(2, 14)], fill=VEIL)
    shade(big, L, S)
    d = ImageDraw.Draw(big)
    d.line([P(1.5, 13), P(0.5, 21), P(-0.5, 27.5)], fill=VEIL_LINE + (150,), width=max(1, S // 3))
    d.line([P(4.5, 12), P(6.3, 20), P(6.3, 25)], fill=VEIL_LINE + (120,), width=max(1, S // 4))
    d.arc([P(-5.5, 3.5), P(5.8, 15.5)], 200, 320, fill=(255, 252, 244, 200), width=max(1, S // 3))
    return big.resize(fr.size, Image.LANCZOS)

for name, fn in (("rider", front), ("rider-back", back)):
    im = Image.open(SRC + name + ".webp").convert("RGBA"); n = im.width // 4
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    for i in range(4):
        out.alpha_composite(fn(im.crop((i * n, 0, i * n + n, im.height))), (i * n, 0))
    out.save(SRC + name.replace("rider", "rider-f") + ".webp", quality=92, method=6)
