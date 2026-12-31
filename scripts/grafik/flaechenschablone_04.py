"""Writes the three outline-free colour templates of picture order 04 (docs/grafik/auftraege/04-gateway-handwerker.md): flat areas without lines or text,
in the projection and light of the earlier templates, brick and thatch for the harbour villages. Constructions for picture orders, not game assets.
bootsbauer: gable to the street with a work gate, open thatched lean-to with stacked planks.  traufhaus: long side to the street, solid brick walls, boarded gable.
fachwerk: gable to the street, timber framing with brick panels, boarded gable triangle, door and work hatch, board shed with firewood at the long wall.
Doors and gates are drawn 10 % higher than the rule of STILVORLAGE.md 2.4, because the painted ones of orders 02 and 03 often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_04.py bootsbauer|traufhaus|fachwerk OUT.png   (needs Pillow); prints the width of the house in world units"""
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
LIGHT = {"brick": "#a5643f", "oak": "#8a5e38", "door": "#74502f", "board": "#8f7050"}
SHADE = {"brick": "#945a39", "oak": "#7f5633", "door": "#6f4b2c", "board": "#836648"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
DARK, T, DOOR, GATE = "#3d3024", .018, 6.05, 8.8          # T: half a timber
A, B, C, E, R = {"bootsbauer": (-.36, .14, .36, 8.2, 14.6), "traufhaus": (-.24, .20, .42, 8.2, 13.2), "fachwerk": (-.32, .12, .38, 7.8, 14.0)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.1; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
slope = lambda g: E + (R - E) * (1 - abs(g - M) / (B - M))                  # height of the gable wall at g
long_(-C, C, 0, E, LC["brick"])
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], GC["brick"])
if which != "traufhaus":                         # timber framing with brick panels
    long_(-C, C, 0, .7, LC["oak"]); long_(-C, C, E - .6, E, LC["oak"]); gable(A, B, 0, .7, GC["oak"])
    for t in (-C + T, -.18, .02, .2, C - T): long_(t - T, t + T, 0, E, LC["oak"])
    for s in (A + T, B - T): gable(s - T, s + T, 0, E, GC["oak"])
if which == "bootsbauer":
    for s in (M - .1, M, M + .1): gable(s - T * .8, s + T * .8, GATE, slope(s) - .5, GC["oak"])
else:                                            # upright boards in the gable triangle above an oak beam
    area([(A, C, E), (B, C, E), (M, C, R)], GC["board"]); gable(A, B, E - .3, E + .3, GC["oak"])
if which == "bootsbauer":
    a, b = M - .15, M + .15                      # work gate, one leaf shut, the other folded inwards
    gable(a - .02, b + .02, GATE, GATE + .6, GC["oak"]); gable(a, b, 0, GATE, DARK); gable(a, M, 0, GATE, GC["door"])
    long_(.2, .28, 2.8, 5.2, LC["door"])       # small shut hatch
    s, back, front = .20, -C, .06                # lean-to: depth, far and near end
    area([(B, back, 0), (B, front, 0), (B, front, 7), (B, back, 7)], "#4a382a")
    area([(B + .03, front - .05, .3), (B + .15, front - .05, .3), (B + .15, front - .05, 3.53), (B + .03, front - .05, 3.53)], "#6b4d31")
    area([(B + .15, back + .03, .3), (B + .15, front - .05, .3), (B + .15, front - .05, 3.53), (B + .15, back + .03, 3.53)], "#6b4d31")
    for n in range(6):                           # planks for boats, stacked flat, their long side to the viewer
        z, c = .3 + n * .55, ("#a57b4e", "#94683f")[n % 2]
        area([(B + .15, back + .03, z), (B + .15, front - .05, z), (B + .15, front - .05, z + .48), (B + .15, back + .03, z + .48)], c)
        area([(B + .03, front - .05, z), (B + .15, front - .05, z), (B + .15, front - .05, z + .48), (B + .03, front - .05, z + .48)], "#b08a5c")
    area([(B + .03, back + .03, 3.53), (B + .03, front - .05, 3.53), (B + .15, front - .05, 3.53), (B + .15, back + .03, 3.53)], "#b08a5c")
    for t in (back + .02, front - .02): area([(B + s, t - T, 0), (B + s, t + T, 0), (B + s, t + T, 5.2), (B + s, t - T, 5.2)], LC["oak"])
    area([(B + s, back, 4.7), (B + s, front, 4.7), (B + s, front, 5.2), (B + s, back, 5.2)], LC["oak"])
    area([(B, front + .03, 7.7), (B, back - f, 7.7), (B + s + .04, back - f, 5.7), (B + s + .04, front + .03, 5.7)], "#8f683f")
    area([(B + s + .04, front + .03, 4.9), (B + s + .04, back - f, 4.9), (B + s + .04, back - f, 5.7), (B + s + .04, front + .03, 5.7)], "#7d5932")
    area([(B, front + .03, 6.8), (B + s + .04, front + .03, 4.9), (B + s + .04, front + .03, 5.7), (B, front + .03, 7.7)], "#a57b4e")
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
        gable(M - .035, M + .035, 9.0, 10.8, GC["door"])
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
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], "#7d5932")
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], "#986f45")
for s in (B + o, A - o): area([(s, C + f, ze), (s, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], "#8a6238" if SWAP else "#a57b4e")
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
