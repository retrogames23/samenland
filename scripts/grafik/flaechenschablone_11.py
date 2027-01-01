"""Writes the three outline-free colour templates of picture order 11 (docs/grafik/auftraege/11-grain-handwerker.md): flat areas without lines or text,
in the projection and light of the earlier templates, clay panels and thatch for the village craftsmen of the grain villages. Constructions for picture orders, not game assets.
werkstatt: gable to the street with work hatch and door, fire wood under a board roof at the long wall. wagner: gable with an open gate, two wheels under a small thatched roof on posts.
traufhaus: long side to the street with work hatch, door and shut hatch, no annex.
Same layout as the houses of orders 01c and 02, sizes between the dwellings of order 10 and the farmhouses of order 09. Doors are drawn 10 % higher than the rule of
STILVORLAGE.md 2.4, stand between two posts and reach a beam or the eaves, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_11.py werkstatt|wagner|traufhaus OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from math import cos, pi, sin
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
SWAP = which == "traufhaus"                      # ridge along the other axis, the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"stone": "#9a8c78", "oak": "#8a5e38", "door": "#74502f", "board": "#8f7050", "clay": "#d9bd8a"}
SHADE = {"stone": "#8a7d6b", "oak": "#7f5633", "door": "#6f4b2c", "board": "#836648", "clay": "#c6ab7c"}
if SWAP: SHADE |= {"clay": "#cfb381", "stone": "#918471"}                                                      # painted right gables of long houses came back too dark
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
THATCH, EDGE, SIDE, UNDER, DARK, DIM = "#986f45", "#7d5932", "#8a6238", "#5f4429", "#3b2e24", "#4a382b"
T, DOOR, BASE = .018, 6.05, 1.2                  # half a timber, height of the door, height of the stone base
A, B, C, E, R = {"werkstatt": (-.34, .14, .37, 6.6, 13.8), "wagner": (-.35, .12, .36, 7.0, 14.0), "traufhaus": (-.25, .19, .41, 7.5, 13.5)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.0; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
def shutter(wall, a, b):                         # open work hatch with its lifted board shutter
    wall(a - .02, b + .02, 2.3, 2.7, LIGHT["oak"]); wall(a, b, 2.7, 5.3, DARK)
    q = lambda t, e, z: (t, C + e, z) if wall is gable else (B + e, t, z)
    area([q(a - .015, 0, 5.5), q(b + .015, 0, 5.5), q(b + .015, .085, 4.8), q(a - .015, .085, 4.8)], LIGHT["board"])
TIE, TH = {"werkstatt": DOOR + .15, "wagner": 7.9, "traufhaus": E}[which], .6
long_(-C, C, 0, E, LC["clay"]); long_(-C, C, 0, BASE, LC["stone"]); long_(-C, C, BASE, BASE + .5, LC["oak"]); long_(-C, C, E - .5, E, LC["oak"])
for t in {"werkstatt": (-C + T, -.02, .17, C - T), "wagner": (-C + T, .0, .17, C - T), "traufhaus": (-C + T, -.25, C - T)}[which]: long_(t - T, t + T, BASE, E, LC["oak"])
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], UNDER)
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], GC["clay"])
gable(A, B, 0, BASE, GC["stone"]); gable(A, B, BASE, BASE + .5, GC["oak"])
area([(M - half(max(TIE, E)), C, TIE), (M + half(max(TIE, E)), C, TIE), (M + half(TIE + TH), C, TIE + TH), (M - half(TIE + TH), C, TIE + TH)], GC["oak"])   # beam over the gable wall, the door reaches it
for s in (A + T, B - T): gable(s - T, s + T, BASE, E, GC["oak"])
if SWAP:
    D = .06; long_(D - .06 - 2 * T, D + .06 + 2 * T, 0, E, LC["oak"]); long_(D - .06, D + .06, 0, E, LC["door"])        # door up to the eaves
    shutter(long_, -.19, -.07); long_(.25, .33, 2.9, 4.9, LC["door"])
    gable(M - T, M + T, TIE + TH, R - .6, GC["oak"]); gable(M - .04, M + .04, 3.0, 5.0, GC["door"])
elif which == "werkstatt":
    D = B - .06 - 2 * T; gable(D - .06 - 2 * T, D + .06 + 2 * T, 0, TIE, GC["oak"]); gable(D - .06, D + .06, 0, TIE, GC["door"])
    shutter(gable, A + .075, D - .145); gable(M - T, M + T, TIE + TH, R - .6, GC["oak"]); long_(.215, .295, 2.7, 4.7, LC["door"])
    # fire wood: low store with boarded side under a sloping roof of boards
    a, b, s = -C + .03, .1, .17
    area([(B, a, 0), (B + s, a, 0), (B + s, a, 3.4), (B, a, 5.2)], DIM); area([(B, b, 0), (B + s, b, 0), (B + s, b, 3.3), (B, b, 5.1)], "#94714a")
    area([(B + s, a, 0), (B + s, b, 0), (B + s, b, 3.3), (B + s, a, 3.3)], DIM); area([(B + s, a, 0), (B + s, b, 0), (B + s, b, 2.6), (B + s, a, 2.6)], "#a67f55")
    for t in (a + T, b - T): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 3.3), (B + s, t - T, 3.3)], SHADE["oak"])
    r = s + .035; area([(B, a - .025, 5.6), (B, b + .025, 5.6), (B + r, b + .025, 3.5), (B + r, a - .025, 3.5)], "#8b7a66")
    area([(B + r, a - .025, 3.2), (B + r, b + .025, 3.2), (B + r, b + .025, 3.5), (B + r, a - .025, 3.5)], "#6b5c4b"); area([(B, b + .025, 5.3), (B + r, b + .025, 3.2), (B + r, b + .025, 3.5), (B, b + .025, 5.6)], LIGHT["oak"])
else:
    a, b = A + 4 * T, B - 4 * T; gable(a - 2 * T, b + 2 * T, 0, TIE, GC["oak"]); gable(a, b, 0, TIE, GC["door"]); gable(M + .01, b, 0, TIE, DARK)      # left leaf shut, right half open
    for s in (M - .09, M, M + .09): gable(s - T, s + T, TIE + TH, R - abs(s - M) / (B - M) * (R - E) - .7, GC["oak"])
    long_(.215, .295, 2.9, 4.9, LC["door"])
    def wheel(l, r, g):                          # wagon wheel standing upright against the wall, one tile = 16 * sqrt(1.25) units along the ground
        q = lambda w, e: P(g, l + e * cos(w) / 17.9, r + e * sin(w)); ring = lambda e: [q(i * pi / 24, e) for i in range(48)]
        d.polygon(ring(r), fill="#8f6a44"); d.polygon(ring(r * .8), fill=DIM)
        for i in range(8): d.line([q(i * pi / 4, 0), q(i * pi / 4, r * .85)], fill="#8f6a44", width=int(.2 * K * SS))
        d.polygon(ring(r * .2), fill="#7a5836")
    a, b, s = -C + .03, .14, .17
    wheel(-.13, 2.0, B + .07); wheel(.05, 1.9, B + .07)
    for t in (a + T, b - T): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 4.6), (B + s, t - T, 4.6)], SHADE["oak"])
    r = s + .03; area([(B, a - .025, 6.4), (B, b + .025, 6.4), (B + r, b + .025, 5.0), (B + r, a - .025, 5.0)], "#90693f")
    area([(B + r, a - .025, 4.4), (B + r, b + .025, 4.4), (B + r, b + .025, 5.0), (B + r, a - .025, 5.0)], EDGE); area([(B, b + .025, 5.8), (B + r, b + .025, 4.4), (B + r, b + .025, 5.0), (B, b + .025, 6.4)], SIDE)
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], EDGE)
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], THATCH)
for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], SIDE)
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
