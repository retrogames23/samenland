"""Writes the two outline-free colour templates of picture order 13 (docs/grafik/auftraege/13-gateway-cottage-3-farmhouse-2.md): flat areas without lines or text,
in the projection and light of the earlier templates, brick and thatch for the harbour villages. Constructions for picture orders, not game assets.
haeuschen: dwelling with its long side to the street and a hipped roof over the short wall. bauernhaus: farmhouse with the great gate in the middle of a full gable, boarded triangle.
Sizes next to the dwellings of order 05 and the farmhouses of order 06, no stone base as on those. Doors stand between two posts and reach a beam or the eaves.
Usage: python3 scripts/grafik/flaechenschablone_13.py haeuschen|bauernhaus OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 58.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1310.0
which, out = sys.argv[1:3]
SWAP = which == "haeuschen"                      # ridge along the other axis, the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"oak": "#8a5e38", "door": "#74502f", "board": "#8f7050", "brick": "#a5643f"}
SHADE = {"oak": "#7f5633", "door": "#6f4b2c", "board": "#836648", "brick": "#945a39"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
THATCH, EDGE, SIDE, UNDER, DARK, DIM = "#986f45", "#7d5932", "#8a6238", "#5f4429", "#3b2e24", "#4a382b"
T, SILL = .018, .7                                # half a timber, height of the sill
A, B, C, E, R = {"haeuschen": (-.24, .20, .41, 7.0, 13.2), "bauernhaus": (-.40, .17, .45, 6.6, 15.2)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.0; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
TIE, TH, HIP = 8.0, .6, .2                        # beam over the gable wall, its thickness, depth of the hipped end
posts = (-C + T, -.235, -.03, .15, C - T) if SWAP else (-C + T, -.14, .14, C - T)
long_(-C, C, 0, E, LC["brick"]); long_(-C, C, 0, SILL, LC["oak"]); long_(-C, C, E - .5, E, LC["oak"])
for t in posts: long_(t - T, t + T, 0, E, LC["oak"])
if SWAP:
    gable(A, B, 0, E, GC["brick"]); gable(A, B, 0, SILL, GC["oak"])
    for s in (A + T, M, B - T): gable(s - T, s + T, 0, E, GC["oak"])
    gable(M + .07, M + .14, 2.6, 4.6, GC["door"])
    long_(-.03, .15, 0, E, LC["oak"]); long_(-.03 + 2 * T, .15 - 2 * T, 0, E, LC["door"])      # door up to the eaves
    for t in (-.135, .27): long_(t - .04, t + .04, 2.6, 4.6, LC["door"])
else:
    area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], UNDER)
    area([(A, C, 0), (B, C, 0), (B, C, E), (M + half(TIE), C, TIE), (M - half(TIE), C, TIE), (A, C, E)], GC["brick"]); gable(A, B, 0, SILL, GC["oak"])
    area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M, C, R)], GC["board"])
    area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M + half(TIE + TH), C, TIE + TH), (M - half(TIE + TH), C, TIE + TH)], GC["oak"])
    for s in (A + T, B - T): gable(s - T, s + T, 0, E, GC["oak"])
    g = .13; gable(M - g - 2 * T, M + g + 2 * T, 0, TIE, GC["oak"]); gable(M - g, M + g, 0, TIE, GC["door"]); gable(M - .002, M + .002, 0, TIE, "#5e4026")   # two leaves, shut
    for t in (-.295, .0): long_(t - .04, t + .04, 2.6, 4.5, LC["door"])
# thatch: slope with overhang, its thickness at the eaves and along the gable or the hipped end
n = C - HIP if SWAP else C + f
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], EDGE)
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, n, R + k)], THATCH)
if SWAP:
    area([(A - o, C + f, ze + k), (B + o, C + f, ze + k), (M, n, R + k)], "#8f6840")
    area([(A - o, C + f, ze), (B + o, C + f, ze), (B + o, C + f, ze + k), (A - o, C + f, ze + k)], "#765430")
else:
    for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], SIDE)
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
