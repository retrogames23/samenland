"""Writes the two outline-free colour templates of picture order 06 (docs/grafik/auftraege/06-gateway-farmhouse.md): flat areas without lines or text,
in the projection and light of the earlier templates, for the farmhouses of the harbour villages. Constructions for picture orders, not game assets.
walmhaus: gable to the street with the big gate under a deep half hip; brick panels in the gable, clay panels in the long wall of the stalls.
langhaus: long side to the street with door and hatches, brick panels; the big gate in the straight, boarded gable on the right.
Gate and doors are drawn 10 % higher than the rule of STILVORLAGE.md 2.4 (8 and 5.5), because painted ones come out lower.
Usage: python3 scripts/grafik/flaechenschablone_06.py walmhaus|langhaus OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 55.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
SWAP = which == "langhaus"                            # ridge along the other axis: the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"brick": "#a5643f", "oak": "#8a5e38", "door": "#74502f", "board": "#8f7050", "clay": "#b3946a"}
SHADE = {"brick": "#945a39", "oak": "#7f5633", "door": "#6f4b2c", "board": "#836648", "clay": "#a88a5f"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
T, DOOR, GATE = .018, 6.05, 8.8                  # half a timber, height of the door and of the gate
A, B, C, E, R = {"walmhaus": (-.31, .25, .46, 7.0, 14.6), "langhaus": (-.30, .24, .46, 7.2, 14.4)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.2; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
TIE, HIP = GATE + .5, which == "walmhaus"
H1, IN = (11.2, .22) if HIP else (R, 0)          # height of the cut gable, set-back of the ridge end
long_(-C, C, 0, E, LC["clay" if HIP else "brick"]); long_(-C, C, 0, .7, LC["oak"]); long_(-C, C, E - .6, E, LC["oak"])
for t in (-C + T, -.27, -.075, .075, .27, C - T): long_(t - T, t + T, 0, E, LC["oak"])
if not HIP: area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
area([(A, C, 0), (B, C, 0), (B, C, E), (M + half(H1), C, H1), (M - half(H1), C, H1), (A, C, E)], GC["brick"])
area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M + half(H1), C, H1), (M - half(H1), C, H1)], GC["board"])
area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M + half(TIE + .7), C, TIE + .7), (M - half(TIE + .7), C, TIE + .7)], GC["oak"])
w = .115; gable(A, B, 0, .7, GC["oak"])
for s in (A + T, B - T, M - w - T, M + w + T): gable(s - T, s + T, 0, E if abs(s - M) > .2 else TIE, GC["oak"])
gable(M - w, M + w, 0, GATE, GC["door"]); gable(M - .003, M + .003, 0, GATE, "#5d3f24")                              # gate of two leaves down to the ground
if HIP:
    for t in (-.18, .18): long_(t - .035, t + .035, 3.1, 5.2, LC["door"])                                           # shut hatches of the stalls
else:
    long_(-.055, .055, 0, DOOR, LC["door"])                                                                            # house door
    for t in (-.35, -.18, .18): long_(t - .04, t + .04, 2.9, 5.2, LC["door"])                                       # shut hatches
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], "#7d5932")
if HIP:
    hz = H1 - f / IN * (R - H1); s = lambda z: (R - z) / (R - ze) * (B + o - M)                                      # the half hip runs on over the gable
    area([(A - o, C + f, ze), (M - s(hz), C + f, hz), (M - half(H1), C, H1), (A, C, E)], "#5f4429")
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C - IN, R + k), (M + s(hz), C + f, hz + k)], "#986f45")
    area([(M - s(hz), C + f, hz + k), (M + s(hz), C + f, hz + k), (M, C - IN, R + k)], "#a57b4e")
    area([(M - s(hz), C + f, hz), (M + s(hz), C + f, hz), (M + s(hz), C + f, hz + k), (M - s(hz), C + f, hz + k)], "#8a6238")
    for e, q in ((B + o, 1), (A - o, -1)): area([(e, C + f, ze), (e, C + f, ze + k), (M + q * s(hz), C + f, hz + k), (M + q * s(hz), C + f, hz)], "#8a6238")
else:
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], "#986f45")
    for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], "#8a6238")
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
