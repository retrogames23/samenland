"""Writes the three outline-free colour templates of picture order 10 (docs/grafik/auftraege/10-grain-cottage.md): flat areas without lines or text,
in the projection and light of the earlier templates, clay panels and thatch for the small dwellings of the grain villages. Constructions for picture orders, not game assets.
giebelkate: gable to the street with the door, boarded gable triangle. traufkate: long side to the street with the door, low boarded side room under a board roof at the gable.
walmkate: gable with the door under a half hip, clay panels above the beam.
All three stand on a low base of field stones like their neighbours and have no gate, so that they differ from the farmhouses of order 09 at first sight. Doors are drawn 10 % higher
than the rule of STILVORLAGE.md 2.4, stand between two posts and reach a beam or the eaves, because painted ones often came out too low.
Usage: python3 scripts/grafik/flaechenschablone_10.py giebelkate|traufkate|walmkate OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1160.0
which, out = sys.argv[1:3]
SWAP, HIP = which == "traufkate", which == "walmkate"   # SWAP: ridge along the other axis, the long wall is the left one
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
THATCH, THATCH_HIP, EDGE, SIDE, UNDER = "#986f45", "#a57b4e", "#7d5932", "#8a6238", "#5f4429"
T, DOOR, BASE = .018, 6.05, 1.2                  # half a timber, height of the door, height of the stone base
A, B, C, E, R = {"giebelkate": (-.26, .21, .34, 6.2, 12.6), "traufkate": (-.23, .19, .31, 7.5, 13.2), "walmkate": (-.27, .22, .36, 6.2, 12.8)}[which]
BACK = -.42 if SWAP else -C                      # the second house gives room for its side room
M = (A + B) / 2; o, f, k = .045, .04, 1.0; ze = E - o / (B - M) * (R - E)     # overhang at the eaves and the gable, thickness of the thatch
half = lambda z: (R - z) / (R - E) * (B - M)     # half the width of the gable at height z
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
TIE, TH = (E, .6) if SWAP else (DOOR + .15, .6)
H1, IN = (9.9, .18) if HIP else (R, 0)           # height of the cut gable, set-back of the ridge end
long_(BACK, C, 0, E, LC["clay"]); long_(BACK, C, 0, BASE, LC["stone"]); long_(BACK, C, BASE, BASE + .5, LC["oak"]); long_(BACK, C, E - .5, E, LC["oak"])
for t in {"giebelkate": (-C + T, -.11, .11, C - T), "traufkate": (BACK + T, C - T), "walmkate": (-C + T, -.19, .0, .19, C - T)}[which]: long_(t - T, t + T, BASE, E, LC["oak"])
if not HIP: area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], UNDER)
area([(A, C, 0), (B, C, 0), (B, C, E), (M + half(H1), C, H1), (M - half(H1), C, H1), (A, C, E)], GC["clay"])
gable(A, B, 0, BASE, GC["stone"]); gable(A, B, BASE, BASE + .5, GC["oak"])
if which == "giebelkate": area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M, C, R)], GC["board"])
area([(M - half(TIE), C, TIE), (M + half(TIE), C, TIE), (M + half(TIE + TH), C, TIE + TH), (M - half(TIE + TH), C, TIE + TH)], GC["oak"])      # beam over the gable wall, the door reaches it
for s in (A + T, B - T): gable(s - T, s + T, BASE, E, GC["oak"])
if SWAP:
    D = -.05; long_(D - .06 - 2 * T, D + .06 + 2 * T, 0, E, LC["oak"]); long_(D - .06, D + .06, 0, DOOR, LC["door"]); long_(D - .06, D + .06, DOOR, E, LC["door"])       # door up to the eaves
    for t in (-.28, .17): long_(t - .04, t + .04, 2.9, 4.9, LC["door"])                                             # two small shut hatches
    gable(M - T, M + T, TIE + TH, R - .6, GC["oak"])
else:
    a, b = (M - .06, M + .06) if not HIP else (M - .01, M + .11)                                                     # door in the middle or right of it
    gable(a - 2 * T, b + 2 * T, 0, TIE, GC["oak"]); gable(a, b, 0, TIE, GC["door"])
    if HIP:
        for s in (M - .06, M + .06): gable(s - T, s + T, TIE + TH, H1, GC["oak"])
        gable(A + .07, A + .15, 3.0, 5.0, GC["door"]); long_(.055, .135, 2.7, 4.7, LC["door"])
    else:
        gable(M - .035, M + .035, 7.9, 9.5, GC["door"]); long_(-.04, .04, 2.7, 4.7, LC["door"]); long_(.185, .265, 2.7, 4.7, LC["door"])
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, BACK - f, ze), (B + o, BACK - f, ze + k), (B + o, C + f, ze + k)], EDGE)
if HIP:
    hz = H1 - f / IN * (R - H1); s = lambda z: (R - z) / (R - ze) * (B + o - M)                                      # the half hip runs on over the gable
    area([(A - o, C + f, ze), (M - s(hz), C + f, hz), (M - half(H1), C, H1), (A, C, E)], UNDER)
    area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C - IN, R + k), (M + s(hz), C + f, hz + k)], THATCH)
    area([(M - s(hz), C + f, hz + k), (M + s(hz), C + f, hz + k), (M, C - IN, R + k)], THATCH_HIP)
    area([(M - s(hz), C + f, hz), (M + s(hz), C + f, hz), (M + s(hz), C + f, hz + k), (M - s(hz), C + f, hz + k)], SIDE)
    for e, q in ((B + o, 1), (A - o, -1)): area([(e, C + f, ze), (e, C + f, ze + k), (M + q * s(hz), C + f, hz + k), (M + q * s(hz), C + f, hz)], SIDE)
else:
    area([(B + o, C + f, ze + k), (B + o, BACK - f, ze + k), (M, BACK - f, R + k), (M, C + f, R + k)], THATCH)
    for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], SIDE)
if SWAP:
    s, a, b = .14, A + .05, B - .05                # side room of upright boards under a low sloping roof of boards
    area([(b, C, 0), (b, C + s, 0), (b, C + s, 3.5), (b, C, 5.4)], "#a27c50")
    area([(a, C + s, 0), (b, C + s, 0), (b, C + s, 3.5), (a, C + s, 3.5)], "#94714a")
    area([(M - .05, C + s, .9), (M + .04, C + s, .9), (M + .04, C + s, 2.6), (M - .05, C + s, 2.6)], SHADE["door"])
    r = s + .035
    area([(a - .025, C, 5.8), (b + .025, C, 5.8), (b + .025, C + r, 3.6), (a - .025, C + r, 3.6)], "#8b7a66")
    area([(a - .025, C + r, 3.3), (b + .025, C + r, 3.3), (b + .025, C + r, 3.6), (a - .025, C + r, 3.6)], "#6b5c4b")
    area([(b + .025, C, 5.5), (b + .025, C + r, 3.3), (b + .025, C + r, 3.6), (b + .025, C, 5.8)], LIGHT["oak"])
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print(which, "Breite %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (x1 - x0) / K / 1.15))
