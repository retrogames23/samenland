"""Writes the three outline-free colour templates of picture order 03 (docs/grafik/auftraege/03-workshop-handwerker.md): flat areas without lines or text,
in the projection and light of the earlier templates, rubble stone and slate for the hill villages. Constructions for picture orders, not game assets.
schmiede: gable to the street with a work gate, open slate lean-to with an anvil.  traufhaus: long side to the street, door and work hatch in it.
fachwerk: gable to the street, stone below and timber framing above, door and work hatch, board shed with firewood at the long wall.
Doors and gates are drawn 10 % higher than the rule of STILVORLAGE.md 2.4, because the painted ones of order 02 came out 15 to 20 % too low.
Usage: python3 scripts/grafik/flaechenschablone_03.py schmiede|traufhaus|fachwerk OUT.png   (needs Pillow); prints the width of the house in world units"""
import math, sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1240.0
which, out = sys.argv[1:3]
SWAP = which == "traufhaus"                       # ridge along the other axis: the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"rubble": "#9a7d5d", "loam": "#d9bd8a", "oak": "#8a5e38", "door": "#74502f", "slate": "#4f4b48"}
SHADE = {"rubble": "#8a6f53", "loam": "#c6ab7c", "oak": "#7f5633", "door": "#6f4b2c", "slate": "#4a4643"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
DARK, SLATE, T, DOOR, GATE = "#3d3024", "#5f5a56", .018, 6.05, 8.8          # T: half a timber
A, B, C, E, R = {"schmiede": (-.36, .14, .36, 8.6, 14.8), "traufhaus": (-.24, .20, .42, 8.0, 13.0), "fachwerk": (-.32, .12, .38, 8.2, 14.0)}[which]
M = (A + B) / 2; o, f, k = .035, .03, .5; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the slate roof
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
slope = lambda g: E + (R - E) * (1 - abs(g - M) / (B - M))                  # height of the gable wall at g
FRAME = {"schmiede": 99, "traufhaus": E, "fachwerk": 4.4}[which]            # height at which the timber framing starts
long_(-C, C, 0, E, LC["rubble"])
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], GC["rubble"])
if which != "schmiede":                          # framed gable, in the third house framed walls above the stone as well
    area([(A, C, FRAME), (B, C, FRAME), (B, C, E), (M, C, R), (A, C, E)], GC["loam"]); gable(A, B, FRAME, FRAME + .6, GC["oak"])
    for s in (M - .1, M, M + .1): gable(s - T * .8, s + T * .8, max(FRAME, 7), slope(s) - .5, GC["oak"])
if which == "fachwerk":
    long_(-C, C, FRAME, E, LC["loam"]); long_(-C, C, FRAME, FRAME + .6, LC["oak"]); long_(-C, C, E - .6, E, LC["oak"])
    for t in (-C + T, -.2, 0, .2, C - T): long_(t - T, t + T, FRAME, E, LC["oak"])
    for s in (A + T, B - T): gable(s - T, s + T, FRAME, E, GC["oak"])
    gable(A, B, E - .3, E + .3, GC["oak"])
if which == "schmiede":
    a, b = M - .15, M + .15                      # work gate, one leaf shut, the other folded inwards
    gable(a - .02, b + .02, GATE, GATE + .7, GC["oak"]); gable(a, b, 0, GATE, DARK); gable(a, M, 0, GATE, GC["door"])
    long_(.2, .28, 2.8, 5.2, LC["door"])       # small shut hatch
    s, back, front = .20, -C, .06                # lean-to: depth, far and near end
    area([(B, back, 0), (B, front, 0), (B, front, 7), (B, back, 7)], "#5d4a38")
    box = lambda g, l, r, z0, z1, c1, c2, c3, q=1: (area([(g - r, l + r * q, z0), (g + r, l + r * q, z0), (g + r, l + r * q, z1), (g - r, l + r * q, z1)], c1),
        area([(g + r, l + r * q, z0), (g + r, l - r * q, z0), (g + r, l - r * q, z1), (g + r, l + r * q, z1)], c2), area([(g - r, l + r * q, z1), (g + r, l + r * q, z1), (g + r, l - r * q, z1), (g - r, l - r * q, z1)], c3))
    box(B + .12, -.1, .035, 0, 1.7, "#7b5a3a", "#6b4d31", "#8a6845"); box(B + .12, -.1, .02, 1.7, 2.2, "#4b4a4a", "#444343", "#5a5958"); box(B + .12, -.1, .028, 2.2, 2.9, "#525151", "#494848", "#6a6968", 2.2)
    for t in (back + .02, front - .02): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 5.7), (B + s, t - T, 5.7)], LC["oak"])
    area([(B + s, back, 5.2), (B + s, front, 5.2), (B + s, front, 5.7), (B + s, back, 5.7)], LC["oak"])
    area([(B, front + .03, 7.9), (B, back - f, 7.9), (B + s + .04, back - f, 5.8), (B + s + .04, front + .03, 5.8)], "#57524e")
    area([(B + s + .04, front + .03, 5.4), (B + s + .04, back - f, 5.4), (B + s + .04, back - f, 5.8), (B + s + .04, front + .03, 5.8)], SHADE["slate"])
    area([(B, front + .03, 7.4), (B + s + .04, front + .03, 5.3), (B + s + .04, front + .03, 5.8), (B, front + .03, 7.9)], "#8a5e38")
else:
    wall, colour = (long_, LC) if SWAP else (gable, GC)
    if SWAP:
        wall(.075, .195, 0, DOOR, colour["door"]); wall(.06, .21, DOOR, DOOR + .6, colour["oak"])                            # door with an oak lintel
        wall(-.17, -.01, 2.8, DOOR, DARK); wall(-.185, .005, DOOR, DOOR + .6, colour["oak"])                                 # work hatch, lifted shutter
        area([(B, -.175, DOOR), (B, -.005, DOOR), (B + .08, -.005, DOOR - .3), (B + .08, -.175, DOOR - .3)], "#94683f")
        wall(.285, .365, 2.8, 5.2, colour["door"]); gable(M + .05, M + .13, 2.8, 5.2, GC["door"]); gable(M - .04, M + .04, 8.4, 10.3, GC["door"])
    else:
        a, b = B - .175, B - .055; gable(a - T, b + T, 0, DOOR + .5, GC["oak"]); gable(a, b, 0, DOOR, GC["door"])               # door on the right
        gable(A + .04, A + .2, 2.6, DOOR - .3, DARK); gable(A + .025, A + .215, DOOR - .3, DOOR + .3, GC["oak"])            # work hatch, lifted shutter
        area([(A + .035, C, DOOR - .3), (A + .205, C, DOOR - .3), (A + .205, C + .08, DOOR - .6), (A + .035, C + .08, DOOR - .6)], "#94683f")
        gable(M - .035, M + .035, 9.3, 11.0, GC["door"])
        s, back, front = .17, -C, -.02           # board shed, open at its long side, firewood stacked inside
        area([(B, front, 0), (B + s, front, 0), (B + s, front, 4.2), (B, front, 5.6)], "#8a5e38")
        area([(B + s, front, 0), (B + s, back, 0), (B + s, back, 4.2), (B + s, front, 4.2)], "#4a382a")
        for row in range(4):
            for n in range(9):
                l, z, r = front - .035 - n * .036 - (row % 2) * .015, .45 + row * .72, .36
                if l > back + .02: area([(B + s, l + r * math.cos(i * math.pi / 12) / 16, z + r * math.sin(i * math.pi / 12)) for i in range(24)], ("#a57b4e", "#94683f")[(n + row) % 2])
        for t in (back + T, front - T): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 4.2), (B + s, t - T, 4.2)], LC["oak"])
        area([(B, front + .03, 6.0), (B, back - f, 6.0), (B + s + .04, back - f, 4.3), (B + s + .04, front + .03, 4.3)], "#7b644f")
        area([(B + s + .04, front + .03, 3.95), (B + s + .04, back - f, 3.95), (B + s + .04, back - f, 4.3), (B + s + .04, front + .03, 4.3)], "#6b5643")
# slate roof: slope with a small overhang, its thickness at the eaves, oak barge boards at the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], SHADE["slate"])
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], SLATE)
for s in (B + o, A - o): area([(s, C + f, ze - .3), (s, C + f, ze + k), (M, C + f, R + k), (M, C + f, R - .3)], GC["oak"])
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
