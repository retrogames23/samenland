"""Writes the three outline-free colour templates of picture order 08 (docs/grafik/auftraege/08-workshop-farmhouse.md): flat areas without lines or text,
in the projection and light of the earlier templates, rubble stone and slate for the farmhouses of the hill villages. Constructions for picture orders, not game assets.
torhaus: gable to the street with the big gate, stone walls, boarded gable. querhaus: long side to the street, stone dwelling with the door on the left, boarded barn
with the big gate on the right. querhaus-b (order 08b): the same house, its door stands between two oak posts, because the door without posts came back as a low hole in the masonry.
walmhof: gable with the gate under a half hip, low stone base, timber framing with clay panels above it.
Gate and door are drawn 10 % higher than the rule of STILVORLAGE.md 2.4 and reach a beam or the eaves, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_08.py torhaus|querhaus|querhaus-b|walmhof OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 55.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
POSTS = which == "querhaus-b"; which = which.removesuffix("-b")
SWAP, HIP = which == "querhaus", which == "walmhof"    # SWAP: ridge along the other axis, the long wall is the left one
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
T, DOOR, GATE = .018, 6.05, 8.8                  # half a timber, height of the door and of the gate
A, B, C, E, R = {"torhaus": (-.31, .25, .46, 7.2, 14.8), "querhaus": (-.29, .23, .46, 9.2, 15.4), "walmhof": (-.31, .25, .46, 7.2, 14.8)}[which]
M = (A + B) / 2; o, f, k = .04, .035, .45; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the slate roof
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
leaves = lambda m: (m - .003, m + .003, 0, GATE if not SWAP else E, "#5d3f24")
H1, IN = (11.7, .2) if HIP else (R, 0)           # height of the cut gable, set-back of the ridge end
TIE = E - .3 if SWAP else GATE                   # beam below the boards of the gable; the gate reaches it
long_(-C, C, 0, E, LC["stone"])
if not HIP: area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], UNDER)
area([(A, C, 0), (B, C, 0), (B, C, E), (M + half(H1), C, H1), (M - half(H1), C, H1), (A, C, E)], GC["stone"])
if SWAP:
    S, D = .16, -.15                            # border between dwelling and barn, middle of the house door
    long_(S, C, 0, E, LC["board"]); long_(S, C, 0, .6, LC["oak"])
    long_(-C, S, DOOR, E, LC["board"]); long_(-C, S, DOOR, DOOR + .6, LC["oak"])                                         # beam over the stone wall, boards up to the eaves
    for t in (S, C - T): long_(t - T, t + T, 0, E, LC["oak"])
    if POSTS: long_(D - .06 - 2 * T, D + .06 + 2 * T, 0, DOOR, LC["oak"])
    long_(D - .06, D + .06, 0, DOOR, LC["door"]); G = (S + C - T) / 2; w = (C - T - S) / 2 - T
    for t in (-.34, .04): long_(t - .04, t + .04, 2.4, 4.7, LC["door"])                                                 # shut hatches
    long_(G - w, G + w, 0, E, LC["door"]); long_(*leaves(G))                                                         # gate of two leaves up to the eaves
    z = DOOR; area([(A, C, z), (B, C, z), (B, C, E), (M, C, R), (A, C, E)], GC["board"]); gable(A, B, z, z + .6, GC["oak"])
    gable(M - .035, M + .035, 9.6, 11.6, GC["door"])
else:
    top = lambda z, c: area([(M - half(z), C, z), (M + half(z), C, z), (M + half(H1), C, H1), (M - half(H1), C, H1)], c)
    w = .115
    if HIP:
        base = 2.6; long_(-C, C, base, E, LC["clay"]); area([(A, C, base), (B, C, base), (B, C, E), (M + half(H1), C, H1), (M - half(H1), C, H1), (A, C, E)], GC["clay"])
        for z0, z1 in ((base, base + .6), (E - .6, E)): long_(-C, C, z0, z1, LC["oak"])
        gable(A, B, base, base + .6, GC["oak"])
        for t in (-C + T, -.27, -.09, .09, .27, C - T): long_(t - T, t + T, base, E, LC["oak"])
        for s in (A + T, B - T): gable(s - T, s + T, base, E, GC["oak"])
        for s in (M - .07, M + .07): gable(s - T, s + T, TIE, H1, GC["oak"])
        for t in (-.18, .18): long_(t - .04, t + .04, 3.9, 6.0, LC["door"])                                              # shut hatches of the stalls
    else:
        top(TIE, GC["board"]); gable(M - .035, M + .035, 10.4, 12.2, GC["door"])
        for t in (-.25, .0, .25): long_(t - .04, t + .04, 2.9, 5.2, LC["door"])
    h = half(TIE); area([(M - h, C, TIE), (M + h, C, TIE), (M + half(TIE + .7), C, TIE + .7), (M - half(TIE + .7), C, TIE + .7)], GC["oak"])
    for s in (M - w - T, M + w + T): gable(s - T, s + T, 0, TIE, GC["oak"])
    gable(M - w, M + w, 0, GATE, GC["door"]); gable(*leaves(M))                                                          # gate of two leaves up to the beam
# slate: slope with overhang, its thin edge at the eaves; oak boards along a straight gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], EDGE)
if HIP:
    hz = H1 - f / IN * (R - H1); s = lambda z: (R - z) / (R - ze) * (B + o - M)                                         # the half hip runs on over the gable
    area([(A - o, C + f, ze), (M - s(hz), C + f, hz), (M - half(H1), C, H1), (A, C, E)], UNDER)
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C - IN, R + k), (M + s(hz), C + f, hz + k)], SLATE)
    area([(M - s(hz), C + f, hz + k), (M + s(hz), C + f, hz + k), (M, C - IN, R + k)], SLATE_HIP)
    area([(M - s(hz), C + f, hz), (M + s(hz), C + f, hz), (M + s(hz), C + f, hz + k), (M - s(hz), C + f, hz + k)], EDGE)
    for e, q in ((B + o, 1), (A - o, -1)): area([(e, C + f, ze), (e, C + f, ze + k), (M + q * s(hz), C + f, hz + k), (M + q * s(hz), C + f, hz)], GC["oak"])
else:
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], SLATE)
    for e in (B + o, A - o): area([(e, C + f, ze - .25), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R - .25)], GC["oak"])
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
