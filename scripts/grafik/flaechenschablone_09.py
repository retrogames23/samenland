"""Writes the three outline-free colour templates of picture order 09 (docs/grafik/auftraege/09-grain-farmhouse.md): flat areas without lines or text,
in the projection and light of the earlier templates, clay panels and thatch for the farmhouses of the grain villages. Constructions for picture orders, not game assets.
hallenhaus: gable to the street with the big gate, clay panels up to the ridge, long low stall wall. langhaus: long side to the street with the house door between two posts,
the big gate in the gable on the right. walmhaus: gable with the gate under a half hip, the rear part of the long wall boarded as a barn.
All three stand on a low base of field stones like the craftsmen's houses of the same villages. Gate and door are drawn 10 % higher than the rule of STILVORLAGE.md 2.4
and reach a beam or the eaves, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_09.py hallenhaus|langhaus|walmhaus OUT.png   (needs Pillow); prints the width of the house in world units"""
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
LIGHT = {"stone": "#9a8c78", "oak": "#8a5e38", "door": "#74502f", "board": "#8f7050", "clay": "#d9bd8a"}
SHADE = {"stone": "#8a7d6b", "oak": "#7f5633", "door": "#6f4b2c", "board": "#836648", "clay": "#c6ab7c"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
T, DOOR, GATE = .018, 6.05, 8.8                  # half a timber, height of the door and of the gate
A, B, C, E, R = {"hallenhaus": (-.33, .27, .46, 6.4, 15.0), "langhaus": (-.30, .24, .46, 7.2, 14.4), "walmhaus": (-.31, .25, .46, 7.2, 14.8)}[which]
M = (A + B) / 2; o, f, k = .045, .04, 1.2; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
TIE, BASE, HIP = GATE, 1.5, which == "walmhaus"
H1, IN = (11.2, .22) if HIP else (R, 0)          # height of the cut gable, set-back of the ridge end
long_(-C, C, 0, E, LC["clay"]); S = -.1                                                     # S: border between stall and boarded barn of the walmhaus
if HIP: long_(-C, S, BASE, E, LC["board"])
long_(-C, C, 0, BASE, LC["stone"]); long_(-C, C, BASE, BASE + .6, LC["oak"]); long_(-C, C, E - .6, E, LC["oak"])
for t in {"hallenhaus": (-C + T, -.29, -.1, .1, .29, C - T), "langhaus": (-C + T, -.27, .27, C - T), "walmhaus": (-C + T, S, .09, .27, C - T)}[which]: long_(t - T, t + T, BASE, E, LC["oak"])
if not HIP: area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
area([(A, C, 0), (B, C, 0), (B, C, E), (M + half(H1), C, H1), (M - half(H1), C, H1), (A, C, E)], GC["clay"])
gable(A, B, 0, BASE, GC["stone"]); gable(A, B, BASE, BASE + .6, GC["oak"])
area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M + half(TIE + .7), C, TIE + .7), (M - half(TIE + .7), C, TIE + .7)], GC["oak"])    # beam, the gate reaches it
w = .115
for s in (A + T, B - T): gable(s - T, s + T, BASE, E, GC["oak"])
for s in (M - w - T, M + w + T): gable(s - T, s + T, 0, TIE, GC["oak"])
for s in (M - .075, M + .075): gable(s - T, s + T, TIE, min(H1, R - (.075 + T) / (B - M) * (R - E)), GC["oak"])
if not HIP: gable(M - .035, M + .035, TIE + .7, TIE + 2.5, GC["door"])                                                     # shut hatch of the loft
gable(M - w, M + w, 0, GATE, GC["door"]); gable(M - .003, M + .003, 0, GATE, "#5d3f24")                              # gate of two leaves down to the ground
if SWAP:
    D = -.04; long_(D - .055 - 2 * T, D + .055 + 2 * T, 0, E, LC["oak"]); long_(D - .055, D + .055, 0, min(DOOR, E), LC["door"])          # house door between two posts
    for t in (-.35, -.19, .18): long_(t - .04, t + .04, 3.1, 5.3, LC["door"])                                       # shut hatches
else:
    for t in ((-.195, 0, .195) if not HIP else (0, .18)): long_(t - .035, t + .035, 2.9, 4.9, LC["door"])           # shut hatches of the stalls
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
