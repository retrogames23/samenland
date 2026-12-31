"""Writes the two outline-free colour templates of picture order 05 (docs/grafik/auftraege/05-gateway-cottage.md): flat areas without lines or text,
in the projection and light of the earlier templates, brick and thatch for the small dwellings of the harbour villages. Constructions for picture orders, not game assets.
fischerkate: gable to the street with the door, half-hipped thatch, timber framing with brick panels, a net hung up at the long wall.
kate: long side to the street, solid brick walls, door and two small hatches, a low thatched side room at the gable.
Doors are drawn 10 % higher than the rule of STILVORLAGE.md 2.4, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_05.py fischerkate|kate OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
SWAP = which == "kate"                            # ridge along the other axis: the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"brick": "#a5643f", "oak": "#8a5e38", "door": "#74502f", "board": "#8f7050"}
SHADE = {"brick": "#945a39", "oak": "#7f5633", "door": "#6f4b2c", "board": "#836648"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
T, DOOR = .018, 6.05                             # half a timber, height of the door
A, B, C, E, R = {"fischerkate": (-.27, .23, .40, 7.0, 13.0), "kate": (-.24, .20, .31, 8.2, 13.0)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.1; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
BACK = -C if which == "fischerkate" else -.42    # the second house gives room for its side room
long_(BACK, C, 0, E, LC["brick"])
if which == "fischerkate":
    H1, IN = 10.2, .20                            # height of the cut gable, set-back of the ridge end
    cut = (R - H1) / (R - E); gl, gr = M - (M - A) * cut, M + (B - M) * cut
    area([(A, C, 0), (B, C, 0), (B, C, E), (gr, C, H1), (gl, C, H1), (A, C, E)], GC["brick"])
    long_(-C, C, 0, .7, LC["oak"]); long_(-C, C, E - .6, E, LC["oak"]); gable(A, B, 0, .7, GC["oak"])
    for t in (-C + T, -.2, 0, .2, C - T): long_(t - T, t + T, 0, E, LC["oak"])
    for s in (A + T, B - T): gable(s - T, s + T, 0, E, GC["oak"])
    area([(A, C, E), (B, C, E), (gr, C, H1), (gl, C, H1)], GC["board"]); gable(A, B, E - .3, E + .3, GC["oak"])
    a, b = M - .06, M + .06; gable(a - T, b + T, 0, DOOR + .5, GC["oak"]); gable(a, b, 0, DOOR, GC["door"])                  # door in the middle
    gable(A + .06, A + .14, 2.9, 5.2, GC["door"])                                                                       # small shut hatch
    long_(.24, .32, 2.9, 5.2, LC["door"])
    area([(B, -.17, 4.7), (B, .15, 4.7), (B, .12, 1.4), (B, .02, .9), (B, -.09, 1.5), (B, -.15, 2.0)], "#6e5a41")       # net
    long_(-.19, .17, 4.6, 4.95, "#94683f")                                                                                # the pole it hangs from
else:
    area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
    area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], GC["brick"])
    area([(A, C, E), (B, C, E), (M, C, R)], GC["board"]); gable(A, B, E - .3, E + .3, GC["oak"])
    long_(-.11, .01, 0, DOOR, LC["door"]); long_(-.125, .025, DOOR, DOOR + .5, LC["oak"])                                # door with an oak lintel
    for t in (-.27, .16): long_(t - .04, t + .04, 2.9, 5.2, LC["door"])                                                  # two small shut hatches
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, BACK - f, ze), (B + o, BACK - f, ze + k), (B + o, C + f, ze + k)], "#7d5932")
if which == "fischerkate":
    hz = H1 - f / IN * (R - H1); s = lambda z: (R - z) / (R - ze) * (B + o - M)                                         # the half hip runs on over the gable
    area([(A - o, C + f, ze), (M - s(hz), C + f, hz), (gl, C, H1), (A, C, E)], "#5f4429")
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C - IN, R + k), (M + s(hz), C + f, hz + k)], "#986f45")
    area([(M - s(hz), C + f, hz + k), (M + s(hz), C + f, hz + k), (M, C - IN, R + k)], "#a57b4e")
    area([(M - s(hz), C + f, hz), (M + s(hz), C + f, hz), (M + s(hz), C + f, hz + k), (M - s(hz), C + f, hz + k)], "#8a6238")
    for e, q in ((B + o, 1), (A - o, -1)): area([(e, C + f, ze), (e, C + f, ze + k), (M + q * s(hz), C + f, hz + k), (M + q * s(hz), C + f, hz)], "#8a6238")
else:
    area([(B + o, C + f, ze + k), (B + o, BACK - f, ze + k), (M, BACK - f, R + k), (M, C + f, R + k)], "#986f45")
    for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], "#8a6238")
    s, a, b = .14, A + .05, B - .05                # side room of upright boards under its own low thatched slope
    area([(b, C, 0), (b, C + s, 0), (b, C + s, 3.9), (b, C, 6.0)], LIGHT["board"])
    area([(a, C + s, 0), (b, C + s, 0), (b, C + s, 3.9), (a, C + s, 3.9)], SHADE["board"])
    area([(M - .05, C + s, 1.0), (M + .04, C + s, 1.0), (M + .04, C + s, 2.8), (M - .05, C + s, 2.8)], SHADE["door"])
    r = s + .04
    area([(a - .03, C, 7.3), (b + .03, C, 7.3), (b + .03, C + r, 4.5), (a - .03, C + r, 4.5)], "#8f683f")
    area([(a - .03, C + r, 3.6), (b + .03, C + r, 3.6), (b + .03, C + r, 4.5), (a - .03, C + r, 4.5)], "#7d5932")
    area([(b + .03, C, 6.4), (b + .03, C + r, 3.6), (b + .03, C + r, 4.5), (b + .03, C, 7.3)], "#a57b4e")
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
