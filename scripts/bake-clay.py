# Paints the toy-clay Earth. usage: python3 scripts/bake-clay.py  (needs numpy + pillow) -> public/data/clay.jpg, relief.png
import json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
W, H = 4096, 2048
D = 'public/data/'
def load(n, mode): return Image.open(D + n).convert(mode).resize((W, H), Image.BICUBIC)
def gauss(a, r):
    # two box passes via cumulative sums, wrapping in longitude
    r = max(1, int(r))
    for _ in range(2):
        for ax in (1, 0):
            p = np.concatenate([np.take(a, range(-r, 0), ax), a, np.take(a, range(0, r + 1), ax)], ax) if ax == 1 else np.pad(a, ((r, r + 1), (0, 0)), 'edge')
            c = np.cumsum(p, ax, dtype=np.float64)
            z = np.zeros_like(np.take(c, [0], ax)); c = np.concatenate([z, c], ax)
            n = a.shape[ax]
            a = ((np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return a
def ss(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
rng = np.random.default_rng(7)
def noise(cells):
    g = rng.random((cells, cells * 2)).astype(np.float32); g = np.concatenate([g, g[:, :1]], 1)
    im = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
    return np.asarray(im, np.float32) / 255
# crisp land mask from the vector countries (antialiased)
S = 2
m = Image.new('L', (W * S, H * S), 0); d = ImageDraw.Draw(m)
f = lambda p: ((p[0] + 180) / 360 * W * S, (90 - p[1]) / 180 * H * S)
for c in json.load(open(D + 'countries.json', encoding='utf-8')):
    for poly in c['polys']:
        if len(poly[0]) > 2: d.polygon([f(p) for p in poly[0]], fill=255)
land = gauss(np.asarray(m.resize((W, H), Image.LANCZOS), np.float32) / 255, 1)
rgb = np.asarray(load('world.jpg', 'RGB'), np.float32) / 255
hgt = np.asarray(load('height.png', 'L'), np.float32) / 255
wat = np.asarray(load('water.png', 'L'), np.float32) / 255
lat = np.abs(90 - (np.arange(H) + .5) / H * 180)[:, None] * np.ones((1, W), np.float32)
n1, n2 = noise(90), noise(260)
w = np.maximum(land, .02)  # blur colours over land only, so the sea never bleeds in
w = np.where(land > .5, 1, .001).astype(np.float32)
sm = lambda k, r: gauss(rgb[..., k] * w, r) / gauss(w, r)
R, G, B = (sm(k, 5) for k in range(3))
lum = (R + G + B) / 3
veg = (G - R) * 6 + (G - B) * 1.2 + (n1 - .5) * .10 + (n2 - .5) * .06
dry = ss(lum + (n1 - .5) * .05, .30, .52)
h = gauss(hgt, 5)
P = {k: np.array([int(v[i:i+2], 16) / 255 for i in (0, 2, 4)], np.float32) for k, v in dict(
    forest='3c9a4a', jungle='2f8a4c', grass='86c94e', meadow='b4d65a', dryg='dcc667', sand='f3d48c', rock='c79b72', high='b98963', snow='fbf6ea',
    taiga='4f9a63', tundra='b9c98a', deep='2a8fd0', sea='3ba9e0', shal='6fd3e8', foam='f3fbf4', shore='f6e2ab').items()}
mix = lambda a, b, t: a + (b - a) * t[..., None]
one = np.ones((H, W, 1), np.float32)
col = mix(one * P['dryg'], P['sand'], dry)
col = mix(col, P['meadow'], ss(veg, -.22, -.04))
col = mix(col, P['grass'], ss(veg, -.06, .10))
col = mix(col, P['forest'], ss(veg, .10, .24) * ss(.42 - lum, 0, .12))
col = mix(col, P['jungle'], ss(veg, .12, .3) * ss(24 - lat, 0, 8) * ss(.30 - lum, 0, .08))
col = mix(col, P['taiga'], ss(lat + (n1 - .5) * 8, 50, 58) * ss(.36 - lum, 0, .12) * .8)
col = mix(col, P['tundra'], ss(lat + (n1 - .5) * 8, 64, 72) * .75)
col = mix(col, P['rock'], ss(h + (n2 - .5) * .06, .34, .56) * .75)
col = mix(col, P['high'], ss(h, .60, .80) * .45)
bright = ss(np.minimum(np.minimum(R, G), B) + (n2 - .5) * .06, .52, .68)
snow = np.maximum(bright * np.maximum(ss(h, .18, .4), ss(lat, 55, 66)), ss(lat + (n1 - .5) * 6, 71, 78))
snow = np.maximum(snow, ss(90 - (np.arange(H) + .5) / H * 180, -60, -64)[:, None] * one[..., 0])  # Antarctica
col = mix(col, P['snow'], snow)
col *= (1 + (n1 - .5) * .07 + (n2 - .5) * .05)[..., None]  # thumb-print variation
# lakes: water mask inside land
lake = ss(gauss(wat, 1), .5, .75) * ss(land, .6, .95)
lake *= ss(1 - ss(lat, 80, 84), 0, 1)
# sea with soft shelves
near = gauss(land, 40); near2 = gauss(land, 12)
sea = mix(one * P['deep'], P['sea'], ss(near, .01, .30))
sea = mix(sea, P['shal'], ss(near2 + (n2 - .5) * .05, .10, .46))
sea *= (1 + (n1 - .5) * .05)[..., None]
coast = gauss(land, 2)
out = mix(sea, col, ss(land, .35, .65))
out = mix(out, P['shal'] * .8 + P['sea'] * .2, lake)
out = mix(out, P['foam'], (ss(coast, .10, .28) * (1 - ss(land, .30, .55))) * .9)
out = mix(out, P['shore'], ss(land, .45, .65) * (1 - ss(gauss(land, 4), .80, .97)) * (1 - snow) * .75)
pole = ss((90 - (np.arange(H) + .5) / H * 180)[:, None] + (n1 - .5) * 7, 80, 83)
out = mix(out, P['snow'], pole)
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(D + 'clay.jpg', quality=88, optimize=True)
# relief: rounded mountains, gentle plateaus, flat sea
rel = gauss(np.clip(hgt, 0, 1), 6)
rel = (np.power(rel, 1.15) * .55 + np.clip(gauss(hgt, 4) - gauss(hgt, 46), 0, 1) * 1.7) * ss(land, .3, .8) + .035 * ss(gauss(land, 3), .3, .8)
rel = np.maximum(rel, snow * ss(lat, 62, 72) * ss(land, .3, .8) * .09)
Image.fromarray((np.clip(gauss(rel, 2), 0, 1) * 255).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS).save(D + 'relief.png', optimize=True)
print('ok')
