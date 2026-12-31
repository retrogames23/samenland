"""Writes the three outline-free colour templates of picture order 07 (docs/grafik/auftraege/07-workshop-cottage.md): flat areas without lines or text,
in the projection and light of the earlier templates, rubble stone and slate for the small dwellings of the hill villages. Constructions for picture orders, not game assets.
steinkate: gable to the street with the door, stone walls, boarded gable triangle. traufkate: long side to the street, stone walls, low boarded side room at the gable.
traufkate-b (order 07b): the same house, its door reaches the eaves without a lintel, because the painted lintel slid down and pressed the door.
walmkate: gable to the street under a half hip, low stone base, timber framing with clay panels above it.
Doors are drawn 10 % higher than the rule of STILVORLAGE.md 2.4, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_07.py steinkate|traufkate|traufkate-b|walmkate OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
HIGH = which == "traufkate-b"; which = which.removesuffix("-b")
SWAP, HIP = which == "traufkate", which == "walmkate"   # SWAP: ridge along the other axis, the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"stone": "#9a7d5d", "oak": "#8a5e38", "door": "#74502f", "board": "#8f7050", "clay": "#c9ab78"}
SHADE = {"stone": "#8a6f53", "oak": "#7f5633", "door": "#6f4b2c", "board": "#836648", "clay": "#b89b6c"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
SLATE, SLATE_HIP, EDGE, UNDER = "#5f5a55", "#6b655f", "#4d4945", "#463f39"
T, DOOR = .018, 6.05                             # half a timber, height of the door
A, B, C, E, R = {"steinkate": (-.26, .22, .36, 7.2, 13.8), "traufkate": (-.24, .20, .31, 8.2, 13.8), "walmkate": (-.27, .23, .38, 7.2, 13.8)}[which]
BACK = -.42 if SWAP else -C                      # the second house gives room for its side room
M = (A + B) / 2; o, f, k = .04, .035, .45; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the slate roof
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
H1, IN = (10.6, .19) if HIP else (R, 0)          # height of the cut gable, set-back of the ridge end
cut = (R - H1) / (R - E); gl, gr = M - (M - A) * cut, M + (B - M) * cut
long_(BACK, C, 0, E, LC["stone"])
if not HIP: area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], UNDER)
area([(A, C, 0), (B, C, 0), (B, C, E), (gr, C, H1), (gl, C, H1), (A, C, E)], GC["stone"])
if HIP:
    base = 2.6; long_(-C, C, base, E, LC["clay"]); area([(A, C, base), (B, C, base), (B, C, E), (gr, C, H1), (gl, C, H1), (A, C, E)], GC["clay"])
    long_(-C, C, base, base + .6, LC["oak"]); long_(-C, C, E - .6, E, LC["oak"]); gable(A, B, base, base + .6, GC["oak"]); gable(A, B, E - .3, E + .3, GC["oak"])
    for t in (-C + T, -.19, 0, .19, C - T): long_(t - T, t + T, base, E, LC["oak"])
    for s in (A + T, B - T): gable(s - T, s + T, base, E, GC["oak"])
    gable(M - T, M + T, E, H1, GC["oak"])
    a, b = M - .01, M + .11; gable(a - 2 * T, b + 2 * T, 0, DOOR + .55, GC["oak"]); gable(a, b, 0, DOOR, GC["door"])       # door right of the middle
    gable(A + .07, A + .15, 3.9, 6.0, GC["door"]); long_(.055, .135, 3.9, 6.0, LC["door"])                               # shut hatches
elif SWAP:
    area([(A, C, E), (B, C, E), (M, C, R)], GC["board"]); gable(A, B, E - .3, E + .3, GC["oak"])
    long_(-.13, -.01, 0, E if HIGH else DOOR, LC["door"])                                                                 # door, with an oak lintel in the first version
    if not HIGH: long_(-.155, .015, DOOR, DOOR + .55, LC["oak"])
    for t in (-.29, .15): long_(t - .04, t + .04, 2.9, 5.2, LC["door"])                                                  # two small shut hatches
else:
    area([(A, C, E), (B, C, E), (M, C, R)], GC["board"]); gable(A, B, E - .3, E + .3, GC["oak"])
    a, b = M - .06, M + .06; gable(a, b, 0, DOOR, GC["door"]); gable(a - .025, b + .025, DOOR, DOOR + .55, GC["oak"])       # door in the middle
    gable(M - .035, M + .035, 8.9, 10.6, GC["door"]); long_(-.17, -.09, 2.9, 5.2, LC["door"]); long_(.12, .20, 2.9, 5.2, LC["door"])
# slate: slope with overhang, its thin edge at the eaves; oak boards along a straight gable
area([(B + o, C + f, ze), (B + o, BACK - f, ze), (B + o, BACK - f, ze + k), (B + o, C + f, ze + k)], EDGE)
if HIP:
    hz = H1 - f / IN * (R - H1); s = lambda z: (R - z) / (R - ze) * (B + o - M)                                         # the half hip runs on over the gable
    area([(A - o, C + f, ze), (M - s(hz), C + f, hz), (gl, C, H1), (A, C, E)], UNDER)
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C - IN, R + k), (M + s(hz), C + f, hz + k)], SLATE)
    area([(M - s(hz), C + f, hz + k), (M + s(hz), C + f, hz + k), (M, C - IN, R + k)], SLATE_HIP)
    area([(M - s(hz), C + f, hz), (M + s(hz), C + f, hz), (M + s(hz), C + f, hz + k), (M - s(hz), C + f, hz + k)], EDGE)
    for e, q in ((B + o, 1), (A - o, -1)): area([(e, C + f, ze), (e, C + f, ze + k), (M + q * s(hz), C + f, hz + k), (M + q * s(hz), C + f, hz)], GC["oak"])
else:
    area([(B + o, C + f, ze + k), (B + o, BACK - f, ze + k), (M, BACK - f, R + k), (M, C + f, R + k)], SLATE)
    for e in (B + o, A - o): area([(e, C + f, ze - .25), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R - .25)], GC["oak"])
if SWAP:
    s, a, b = .14, A + .05, B - .05                # side room of upright boards under its own low slate slope
    area([(b, C, 0), (b, C + s, 0), (b, C + s, 3.9), (b, C, 6.0)], "#a27c50")
    area([(a, C + s, 0), (b, C + s, 0), (b, C + s, 3.9), (a, C + s, 3.9)], "#8f6c46")
    area([(M - .05, C + s, 1.0), (M + .04, C + s, 1.0), (M + .04, C + s, 2.8), (M - .05, C + s, 2.8)], SHADE["door"])
    r = s + .035
    area([(a - .025, C, 6.8), (b + .025, C, 6.8), (b + .025, C + r, 4.2), (a - .025, C + r, 4.2)], SLATE_HIP)
    area([(a - .025, C + r, 3.8), (b + .025, C + r, 3.8), (b + .025, C + r, 4.2), (a - .025, C + r, 4.2)], EDGE)
    area([(b + .025, C, 6.3), (b + .025, C + r, 3.7), (b + .025, C + r, 4.2), (b + .025, C, 6.8)], LIGHT["oak"])
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
