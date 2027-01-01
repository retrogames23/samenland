"""Writes the two pictures for the order docs/grafik/auftraege/wald-01-verlassene-huette.md: the outline-free colour template of the abandoned
forest hut (gable with the door to the street, sagging thatch with a hole, door ajar) and its material board, cut from the boards of orders 05 and 07.
Constructions for picture orders, not game assets.
Usage: python3 scripts/grafik/flaechenschablone_huette.py TEMPLATE.png MATERIAL.jpg   (needs Pillow); prints the width of the hut in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 60.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 2000, 1700, 1000.0, 1130.0
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
P = lambda u, v, z=0: ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)   # tiles, heights in world units
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
A, B, C, E, R, T = -.27, .23, .33, 6.9, 13.0, .018
M = (A + B) / 2; o, f, k = .05, .04, 1.0; ze = E - o / (B - M) * (R - E)
gable = lambda a, b, z0, z1, c: area([(a, C, z0), (b, C, z0), (b, C, z1), (a, C, z1)], c)
long_ = lambda a, b, z0, z1, c: area([(B, a, z0), (B, b, z0), (B, b, z1), (B, a, z1)], c)
CLAY, CLAY_R, OAK, OAK_R, GAP = "#bd9f6e", "#ab9064", "#80583a", "#755035", "#2f2620"
# long wall: clay panels between posts, one panel broken open to the wattle
long_(-C, C, 0, E, CLAY_R)
area([(B, -.13, 1.6), (B, -.02, 1.3), (B, .0, 3.4), (B, -.05, 4.4), (B, -.14, 3.8)], "#6d5135")
long_(-C, C, 0, .6, OAK_R)
for t in (-C + T, -.17, .02, C - T): long_(t - T, t + T, 0, E, OAK_R)
long_(.11, .20, 2.9, 5.0, "#664529")             # shut hatch
# gable with its boarded triangle; the door stands a hand's breadth open
area([(A - o, C + f, ze), (M, C + f, R), (M, C, R), (A, C, E)], "#463525")
area([(A, C, 0), (B, C, 0), (B, C, E), (M, C, R), (A, C, E)], CLAY)
area([(A, C, E), (B, C, E), (M, C, R)], "#857057"); gable(A, B, 0, .6, OAK); gable(A, B, E - .3, E + .3, OAK)
for s in (A + T, B - T): gable(s - T, s + T, 0, E, OAK)
a, b = M - .06, M + .07; gable(a - .03, b + .03, 0, 6.5, OAK); gable(a, b, 0, 6.0, GAP)
area([(a, C, 0), (b - .035, C + .035, 0), (b - .035, C + .035, 6.0), (a, C, 6.0)], "#6f4d31")
# thatch: ridge sags in the middle, a hole with bare laths
n = 12; L = [C + f - i * (2 * C + 2 * f) / n for i in range(n + 1)]; sag = lambda i: R + k - 1.0 * (1 - (2 * i / n - 1) ** 2)
area([(B + o, C + f, ze), (B + o, -C - f, ze), (B + o, -C - f, ze + k), (B + o, C + f, ze + k)], "#6a5138")
area([(B + o, C + f, ze + k), (B + o, -C - f, ze + k)] + [(M, L[i], sag(i)) for i in range(n, -1, -1)], "#7f6747")
S = lambda q, t: (M + (B + o - M) * q, t, R + k - .9 + (ze + k - R - k + .9) * q)               # point on the slope, q from ridge to eaves
area([S(.30, .05), S(.26, -.06), S(.42, -.13), S(.62, -.08), S(.66, .03), S(.46, .10)], "#352a20")
for t in (.045, -.02, -.085): area([S(.30, t), S(.30, t - .014), S(.62, t - .014), S(.62, t)], "#7a5a3c")
for e in (B + o, A - o): area([(e, C + f, ze), (e, C + f, ze + k), (M, C + f, R + k), (M, C + f, R)], "#927650")
im = im.resize((W, H), Image.LANCZOS); im.save(sys.argv[1])
x0, _, x1, _ = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox(); print("Breite %.1f Einheiten" % ((x1 - x0) / K))
D = "docs/grafik/auftraege/"; one, two = Image.open(D + "05-materialtafel.jpg"), Image.open(D + "07-materialtafel-haus-3.jpg")
m = Image.new("RGB", (1220, 1140), "#808080")
m.paste(one.crop((48, 48, 800, 732)).resize((1120, 1019)).crop((0, 0, 1120, 560)), (50, 50))    # thatch, without its torn spot
m.paste(two.crop((828, 538, 992, 962)), (300, 660)); m.paste(one.crop((984, 788, 1172, 1212)), (740, 660))
m.save(sys.argv[2], quality=93)
