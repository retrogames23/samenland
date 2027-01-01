"""Writes the three outline-free colour templates of picture order 12 (docs/grafik/auftraege/12-gateway-handwerker.md): flat areas without lines or text,
in the projection and light of the earlier templates, brick and thatch for the village craftsmen of the harbour villages. Constructions for picture orders, not game assets.
bootsbauer: gable to the street with an open gate, a stack of planks under a small thatched roof on posts. traufhaus: brick house, long side to the street with work hatch, door and shut hatch.
giebelhaus: gable with work hatch and door under a boarded triangle, fire wood in a shed of boards at the long wall.
Same layout as the houses of order 04, sizes between the dwellings of order 05 and the farmhouses of order 06, no stone base as on those. Doors are drawn 10 % higher than the
rule of STILVORLAGE.md 2.4, stand between two posts and reach a beam or the eaves, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_12.py bootsbauer|traufhaus|giebelhaus OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 58.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
SWAP = which == "traufhaus"                      # ridge along the other axis, the long wall is the left one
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
T, DOOR, SILL = .018, 6.05, .7                    # half a timber, height of the door, height of the sill
A, B, C, E, R = {"giebelhaus": (-.35, .14, .39, 6.7, 14.0), "bootsbauer": (-.36, .13, .37, 7.1, 14.3), "traufhaus": (-.26, .20, .43, 7.6, 13.9)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.0; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
def shutter(wall, a, b):                         # open work hatch with its lifted board shutter
    wall(a - .02, b + .02, 2.3, 2.7, LIGHT["oak"]); wall(a, b, 2.7, 5.3, DARK)
    q = lambda t, e, z: (t, C + e, z) if wall is gable else (B + e, t, z)
    area([q(a - .015, 0, 5.5), q(b + .015, 0, 5.5), q(b + .015, .085, 4.8), q(a - .015, .085, 4.8)], LIGHT["board"])
TIE, TH = {"giebelhaus": DOOR + .15, "bootsbauer": 8.0, "traufhaus": E}[which], .6
long_(-C, C, 0, E, LC["brick"])
if not SWAP:
    long_(-C, C, 0, SILL, LC["oak"]); long_(-C, C, E - .5, E, LC["oak"])
    for t in (-C + T, -.0, .19, C - T): long_(t - T, t + T, 0, E, LC["oak"])
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], UNDER)
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], GC["brick"])
if not SWAP: gable(A, B, 0, SILL, GC["oak"])
if which == "bootsbauer": area([(A, C, E), (B, C, E), (M + half(TIE), C, TIE), (M - half(TIE), C, TIE)], GC["oak"])
else: area([(A, C, TIE), (B, C, TIE), (B, C, E), (M, C, R), (A, C, E)], GC["board"])                              # boarded triangle
area([(M - half(max(TIE, E)), C, TIE), (M + half(max(TIE, E)), C, TIE), (M + half(TIE + TH), C, TIE + TH), (M - half(TIE + TH), C, TIE + TH)], GC["oak"])   # beam over the gable wall, the door reaches it
if not SWAP:
    for s in (A + T, B - T): gable(s - T, s + T, 0, E, GC["oak"])
if SWAP:
    D = .06; long_(D - .06 - 2 * T, D + .06 + 2 * T, 0, E, LC["oak"]); long_(D - .06, D + .06, 0, E, LC["door"])        # door up to the eaves
    shutter(long_, -.19, -.07); long_(.25, .33, 2.9, 4.9, LC["door"])
    long_(-.215, -.045, 5.5, 6.0, LC["oak"]); gable(M - .04, M + .04, 3.0, 5.0, GC["door"])
elif which == "giebelhaus":
    D = B - .06 - 2 * T; gable(D - .06 - 2 * T, D + .06 + 2 * T, 0, TIE, GC["oak"]); gable(D - .06, D + .06, 0, TIE, GC["door"])
    shutter(gable, A + .075, D - .145)
    # fire wood: low store with boarded side under a sloping roof of boards
    a, b, s = -C + .03, .1, .17
    area([(B, a, 0), (B + s, a, 0), (B + s, a, 3.4), (B, a, 5.2)], DIM); area([(B, b, 0), (B + s, b, 0), (B + s, b, 3.3), (B, b, 5.1)], "#94714a")
    area([(B + s, a, 0), (B + s, b, 0), (B + s, b, 3.3), (B + s, a, 3.3)], DIM); area([(B + s, a, 0), (B + s, b, 0), (B + s, b, 2.6), (B + s, a, 2.6)], "#a67f55")
    for t in (a + T, b - T): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 3.3), (B + s, t - T, 3.3)], SHADE["oak"])
    r = s + .035; area([(B, a - .025, 5.6), (B, b + .025, 5.6), (B + r, b + .025, 3.5), (B + r, a - .025, 3.5)], "#8b7a66")
    area([(B + r, a - .025, 3.2), (B + r, b + .025, 3.2), (B + r, b + .025, 3.5), (B + r, a - .025, 3.5)], "#6b5c4b"); area([(B, b + .025, 5.3), (B + r, b + .025, 3.2), (B + r, b + .025, 3.5), (B, b + .025, 5.6)], LIGHT["oak"])
else:
    a, b = A + 4 * T, B - 4 * T; gable(a - 2 * T, b + 2 * T, 0, TIE, GC["oak"]); gable(a, b, 0, TIE, GC["door"]); gable(M + .01, b, 0, TIE, DARK)      # left leaf shut, right half open
    gable(M - T, M + T, TIE + TH, R - .6, GC["oak"])
    long_(.215, .295, 2.9, 4.9, LC["door"])
    a, b, s = -C + .03, .14, .17
    c, e = a + .05, b - .05                       # planks lying flat along the wall
    area([(B + .03, e, 0), (B + .13, e, 0), (B + .13, e, 2.6), (B + .03, e, 2.6)], "#a67f55"); area([(B + .13, c, 0), (B + .13, e, 0), (B + .13, e, 2.6), (B + .13, c, 2.6)], "#94714a")
    area([(B + .03, c, 2.6), (B + .03, e, 2.6), (B + .13, e, 2.6), (B + .13, c, 2.6)], "#b08a5e")
    for t in (a + T, b - T): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 4.6), (B + s, t - T, 4.6)], SHADE["oak"])
    r = s + .03; area([(B, a - .025, 6.4), (B, b + .025, 6.4), (B + r, b + .025, 5.0), (B + r, a - .025, 5.0)], "#90693f")
    area([(B + r, a - .025, 4.4), (B + r, b + .025, 4.4), (B + r, b + .025, 5.0), (B + r, a - .025, 5.0)], EDGE); area([(B, b + .025, 5.8), (B + r, b + .025, 4.4), (B + r, b + .025, 5.0), (B, b + .025, 6.4)], SIDE)
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], EDGE)
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], THATCH)
for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], SIDE)
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
