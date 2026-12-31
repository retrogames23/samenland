"""Writes the outline-free colour template of picture order 01c: the house body of schablone.py --handwerker as flat areas without lines or
text, with timber frame, thatch overhang and wall light as ordered. A construction for picture orders, not a game asset.
Usage: python3 scripts/grafik/flaechenschablone.py OUT.png   (needs Pillow)"""
import sys
from PIL import Image, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1310.0
A, B, C, E, R = -.40, .16, .42, 7.5, 14.5        # footprint in tiles, eaves and ridge in world units
M, SH, SV = (A + B) / 2, .19, -.03                # ridge line, lean-to depth, front end of the lean-to
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
P = lambda u, v, z=0: ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
left = lambda s0, s1, z0, z1, c: area([(s0, C, z0), (s1, C, z0), (s1, C, z1), (s0, C, z1)], c)     # gable wall
right = lambda t0, t1, z0, z1, c: area([(B, t0, z0), (B, t1, z0), (B, t1, z1), (B, t0, z1)], c)    # long wall
LOAM, LOAM_R, OAK, OAK_R, STONE, STONE_R = "#d9bd8a", "#c6ab7c", "#8a5e38", "#7f5633", "#9a8d7a", "#8f8371"
T = .018                                         # half a timber in tiles; heights in units
# long wall
right(C, -C, 0, E, LOAM_R); right(C, -C, 0, 1.1, STONE_R); right(C, -C, 1.1, 1.6, OAK_R); right(C, -C, 4.1, 4.6, OAK_R)
for t in (C - T, .22, .04, -.2, -C + T): right(t + T, t - T, 1.1, E, OAK_R)
right(.175, .085, 2.2, 4.6, "#6f4b2c")            # small closed shutter
# gable, with the underside of the thatch behind its left edge
o, f, k = .045, .04, 1.1; ze = E - o / (B - M) * (R - E)
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#5f4429")
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], LOAM); left(A, B, 0, 1.1, STONE); left(A, B, 1.1, 1.6, OAK); left(A, B, 5.5, 6.0, OAK)
for s in (A + T, -.063, .098, B - T): left(s - T, s + T, 1.1, 5.5, OAK)
left(-.255, -.225, 6.0, 9.6, OAK); left(-.015, .015, 6.0, 9.6, OAK); left(M - T, M + T, 6.0, R - 1, OAK); left(A + .1, B - .1, 9.6, 10.1, OAK)
left(-.045, .08, 0, 5.5, "#74502f")              # door 5.5 units, foot on the ground
left(-.34, -.081, 2.6, 5.5, "#3d3024")             # work hatch, dark inside
area([(-.345, C, 5.5), (-.081, C, 5.5), (-.081, C + .08, 5.2), (-.345, C + .08, 5.2)], "#94683f")   # its shutter, lifted
# lean-to with wood store, open to the lower right
area([(B, SV, 0), (B + SH, SV, 0), (B + SH, SV, 4.2), (B, SV, 6)], "#8d6540")
area([(B + SH, SV, 0), (B + SH, -C, 0), (B + SH, -C, 4.2), (B + SH, SV, 4.2)], "#4a382a")
area([(B + SH, SV, 0), (B + SH, -C, 0), (B + SH, -C, 2.7), (B + SH, SV, 2.7)], "#b08a5a")
for t in (SV, -C + .03): area([(B + SH, t, 0), (B + SH, t - .03, 0), (B + SH, t - .03, 4.2), (B + SH, t, 4.2)], OAK_R)
area([(B, SV + .03, 6.2), (B, -C - .02, 6.2), (B + SH + .04, -C - .02, 4.1), (B + SH + .04, SV + .03, 4.1)], "#8b6f50")
# thatch: slope with overhang, its thickness at the eaves and along the gable
area([(B + o, C + f, ze), (B + o, -C - f, ze), (M, -C - f, R), (M, C + f, R), ], "#8a6238")
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], "#7d5932")
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k), (M, -C - f, R + k), (M, C + f, R + k)], "#986f45")
for s in (B + o, A - o): area([(s, C + f, ze), (s, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], "#a57b4e")
im.resize((W, H), Image.LANCZOS).save(sys.argv[1])
