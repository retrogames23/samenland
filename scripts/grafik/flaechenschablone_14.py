"""Writes the six outline-free colour templates of picture order 14 (docs/grafik/auftraege/14-stadthaus.md): flat areas without lines or text, in the projection
and light of the earlier templates. Constructions for picture orders, not game assets. Two storeys and a gable (rule S3), one house per town character with the eaves
and one with the gable to the street.
korn-traufe, korn-giebel: timber frame with clay. huegel-traufe, huegel-giebel: rubble and slate. kueste-giebel, kueste-traufe: brick.
Usage: python3 scripts/grafik/flaechenschablone_14.py NAME OUT.png   (needs Pillow); prints the width of the house in world units"""
import sys
from PIL import Image, ImageChops, ImageDraw
SS, K = 3, 46.0                                  # supersampling, picture pixels per world unit
W, H, OX, OY = 1700, 1900, 850.0, 1480.0
which, out = sys.argv[1:3]
SWAP = which.endswith("traufe")                  # ridge along the other axis, the long wall is the left one
im = Image.new("RGB", (W * SS, H * SS), "#808080"); d = ImageDraw.Draw(im)
# g runs along the gable wall, l along the long wall (0 = middle of the tile, positive = towards the viewer), both in tiles; z in world units
def P(g, l, z=0):
    u, v = (l, g) if SWAP else (g, l)
    return ((OX + (u - v) * 16 * K) * SS, (OY + (u + v) * 8 * K - z * K) * SS)
area = lambda pts, c: d.polygon([P(*p) for p in pts], fill=c)
LIGHT = {"oak": "#8a5e38", "door": "#74502f", "board": "#8f7050", "brick": "#a5643f", "stone": "#9a7d5d", "clay": "#d9bd8a", "field": "#9a8c78", "glass": "#5d655f"}
SHADE = {"oak": "#7f5633", "door": "#6f4b2c", "board": "#836648", "brick": "#945a39", "stone": "#8a6f53", "clay": "#cfb381", "field": "#918471", "glass": "#545c57"}
GC, LC = (SHADE, LIGHT) if SWAP else (LIGHT, SHADE)
hill, coast = which.startswith("huegel"), which.startswith("kueste")
ROOF, END, EDGE, UNDER = ("#5f5a55", "#57524d", "#4d4945", "#463f39") if hill else ("#96543a", "#85492f", "#743f2a", "#54382a")
T = .016                                         # half a timber
B, C = .26, .41                                  # half the width of the gable, half the length of the long wall
# top of the ground floor, eaves, ridge, overhang of the upper storey, wall of the ground floor, of the upper storey, of the gable triangle
Z, E, R, J, low, up, top = {
    "korn-traufe": (9.4, 14.8, 22.4, .035, "clay", "clay", "clay"), "korn-giebel": (7.4, 13.0, 21.4, .035, "clay", "clay", "clay"),
    "huegel-traufe": (7.4, 13.3, 21.2, .035, "stone", "clay", "clay"), "huegel-giebel": (7.4, 13.0, 21.4, 0, "stone", "stone", "board"),
    "kueste-giebel": (8.2, 13.4, 21.6, 0, "brick", "brick", "brick"), "kueste-traufe": (7.2, 12.8, 20.6, .035, "brick", "brick", "brick")}[which]
frame = not coast and low == "clay"; step = which == "kueste-giebel"
b, c = B + J, C + J                              # upper storey
# posts and brackets of the street wall, clear of its openings
posts = {"korn-traufe": (-C + T, -.045, .07, .237, C - T), "korn-giebel": (-B + T, .025, B - T), "huegel-traufe": (-C + T, -.225, -.02, .165, C - T), "kueste-traufe": (-C + T, -.07, .115, C - T)}.get(which, ())
long_posts = posts if SWAP else (-C + T, -.13, .08, .25, C - T); gable_posts = (-B + T, 0, B - T) if SWAP else posts
half = lambda z: (R - z) / (R - E) * b           # half the width of the gable at height z
gable = lambda a, e, z0, z1, col, p=C: area([(a, p, z0), (e, p, z0), (e, p, z1), (a, p, z1)], col)
long_ = lambda a, e, z0, z1, col, p=B: area([(p, a, z0), (p, e, z0), (p, e, z1), (p, a, z1)], col)
front = long_ if SWAP else gable                 # the wall towards the street
FC, F, S = (LC, C, B) if SWAP else (GC, B, C)    # its colours, half its length, its plane
# ground floor
for draw, col, n in ((long_, LC, C), (gable, GC, B)):
    draw(-n, n, 0, Z, col[low])
    if frame:
        draw(-n, n, 0, .9, col["field"]); draw(-n, n, .9, 1.6, col["oak"])
        for t in (long_posts if n == C else gable_posts): draw(t - T, t + T, 1.6, Z, col["oak"])
# openings of the street wall: door or gate, leaded windows of the heated room beside it, hatches
def frame_(a, e, z0, z1, col, p): front(a - .018, e + .018, z0 - .5, z1 + .5, FC["oak"], p); front(a, e, z0, z1, FC[col], p)
def arch(m, w, z, r, col, grow=0):               # opening with a pointed (r > 2) or a low round top
    bow = (lambda s: (2.56 - 2.2 * s * s) ** .5 - .6) if r > 2 else (lambda s: (1 - s * s) ** .5)
    side = [(w + grow, 0)] + [((w + grow) * bow(i / 24), z + (r + grow * 16) * i / 24) for i in range(25)]
    q = [(m - x, y) for x, y in side] + [(m + x, y) for x, y in reversed(side)]
    area([(S, x, y) if SWAP else (x, S, y) for x, y in q], col)
if which == "korn-traufe":
    arch(-.19, .105, 5.4, 2.6, FC["oak"], .024); arch(-.19, .105, 5.4, 2.6, FC["door"]); front(-.192, -.188, 0, 7.9, "#5e4026", S)
    for m in (.153, .31): frame_(m - .035, m + .035, 2.9, 5.2, "glass", S)
    frame_(.118, .188, 6.9, 8.5, "door", S)
elif which == "korn-giebel":
    front(.06, .2, 0, Z, FC["oak"], S); front(.085, .175, 0, 5.9, FC["door"], S); front(.085, .175, 5.9, 6.5, FC["oak"], S); front(.085, .175, 6.5, Z, FC["clay"], S)
    for m in (-.17, -.075): frame_(m - .034, m + .034, 2.9, 5.2, "glass", S)
elif which == "kueste-giebel":
    arch(.07, .062, 4.8, 1.5, "#8a5033", .02); arch(.07, .062, 4.8, 1.5, FC["door"])
    for m in (-.165, -.07): frame_(m - .032, m + .032, 2.9, 5.4, "glass", S)
else:
    m = {"huegel-traufe": -.12, "huegel-giebel": .1, "kueste-traufe": -.17}[which]
    front(m - .065, m + .065, 0, 6.3, FC["oak"], S); front(m - .045, m + .045, 0, 5.6, FC["door"], S)
    for q in {"huegel-traufe": (.08, .25), "huegel-giebel": (-.16, -.055), "kueste-traufe": (.03, .2)}[which]: frame_(q - .034, q + .034, 2.9, 5.2, "glass", S)
# side wall: one shut hatch on the ground floor
(gable if SWAP else long_)(*((.06, .15) if SWAP else (-.1, .0)), 3.0, 5.0, (GC if SWAP else LC)["door"], C if SWAP else B)
# upper storey on brackets
if J:
    area([(b, -c, Z), (b, c, Z), (B, C, Z), (B, -C, Z)], UNDER); area([(-b, c, Z), (b, c, Z), (B, C, Z), (-B, C, Z)], UNDER)
    for t in long_posts: area([(B, t - T, Z - 1.9), (B, t + T, Z - 1.9), (b, t + T, Z), (b, t - T, Z)], LC["oak"])
    for t in gable_posts: area([(t - T, C, Z - 1.9), (t + T, C, Z - 1.9), (t + T, c, Z), (t - T, c, Z)], GC["oak"])
for draw, col, n, p in ((long_, LC, c, b), (gable, GC, b, c)):
    draw(-n, n, Z, E, col[up], p)
    if J:
        draw(-n, n, Z, Z + .9, col["oak"], p); draw(-n, n, E - .6, E, col["oak"], p)
        for t in ((-c + T, -.27, -.13, .08, .25, c - T) if n == c else (-b + T, -.1, .1, b - T)): draw(t - T, t + T, Z, E, col["oak"], p)
front_up = (lambda m, w, z0, z1: front(m - w, m + w, z0, z1, FC["door"], b if SWAP else c))
for m in {"korn-traufe": (-.2, .165), "korn-giebel": (0,), "huegel-traufe": (-.025, .33), "huegel-giebel": (-.12, .12), "kueste-giebel": (-.13, .0, .13), "kueste-traufe": (-.2, .165)}[which]:
    front_up(m, .036, *((Z + 1.1, Z + 3.1) if SWAP else (Z + 1.8, Z + 3.9)))
# gable triangle
if step:
    n, t = 5, .05; w = b / (n - .5); top_ = lambda i: E + 2.7 + i * (R - E) / (n - .5)
else:
    o, f, k = .045, .03, .6; ze = E - o / b * (R - E)
    area([(-b - o, c + f, ze), (0, c + f, R), (b + o, c + f, ze), (b, c, E), (0, c, R), (-b, c, E)], UNDER)
    area([(-b, c, E), (b, c, E), (0, c, R)], GC[top])
    z = E + 3.6
    if top != "board":
        area([(-half(z), c, z), (half(z), c, z), (half(z + .6), c, z + .6), (-half(z + .6), c, z + .6)], GC["oak"]); gable(-T, T, E, R - 1, GC["oak"], c)
        for s in (-.13, .13): gable(s - T, s + T, E, min(z, R - abs(s) / b * (R - E) - .4), GC["oak"], c)
    gable(-b, b, E - .3, E + .4, GC["oak"], c)
    if not SWAP: gable(-.042, .042, E + .9, E + 3.1, GC["door"], c)
# roof: slope with overhang, its thickness at the eaves and along the gable
if step:
    o, k = .015, .6; ze = E - o / b * (R - E); y = c - t
    area([(b + o, y, ze), (b + o, -c, ze), (b + o, -c, ze + k), (b + o, y, ze + k)], EDGE); area([(b + o, y, ze + k), (b + o, -c, ze + k), (0, -c, R + k), (0, y, R + k)], ROOF)
    for i in range(n):
        e = b - i * w if i else b + o; z = top_(i); z0 = top_(i - 1) if i else E - .7     # the lowest step leans out to the eaves
        area([(e, c, z0), (e, c - t, z0), (e, c - t, z), (e, c, z)], LC["brick"]); gable(-e, e, z0, z, GC["brick"], c)
        area([(-e, c, z), (e, c, z), (e, c - t, z), (-e, c - t, z)], "#b0704a")
    gable(-.042, .042, E + 1.6, E + 3.9, GC["door"], c)
    for s in (-.13, .13): gable(s - .028, s + .028, E + .5, E + 3.2, "#8f5536", c)          # blind niches
else:
    area([(b + o, c + f, ze), (b + o, -c - f, ze), (b + o, -c - f, ze + k), (b + o, c + f, ze + k)], EDGE)
    area([(b + o, c + f, ze + k), (b + o, -c - f, ze + k), (0, -c - f, R + k), (0, c + f, R + k)], ROOF)
    for e in (b + o, -b - o): area([(e, c + f, ze), (e, c + f, ze + k), (0, c + f, R + k), (0, c + f, R)], END)
im = im.resize((W, H), Image.LANCZOS); im.save(out)
x0, y0, x1, y1 = ImageChops.difference(im, Image.new("RGB", im.size, "#808080")).getbbox()
print(which, "Breite %.1f, Höhe %.1f Einheiten, Registerbreite %.1f" % ((x1 - x0) / K, (y1 - y0) / K, (x1 - x0) / K / 1.15), (x0, y0, x1, y1))
