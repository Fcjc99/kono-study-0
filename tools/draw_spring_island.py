"""Makes the island's two warm-weather looks, dressed with KONO's own painted pieces:

- spring (March 20 to May 20): fresh green grass dotted with little flowers, flowering bushes, a soft
  blue-pink sky, a cherry blossom tree on the hilltop, smaller ones round the edge, flowers and a birdhouse
  (petals and butterflies drift in game/systems/SpringSystem);
- end of semester (May 21 to June 20): sunny early-summer grass, a bright sky, string lights, balloon
  bunches, fruit trees, a picnic under a parasol, a trophy and a graduation board (confetti and
  tossed caps in game/systems/SpringSystem).

Writes public/garden/terrace-23.0/<spring|semester>/<phase>.webp (+ <phase>-poster.webp, the small
picture shown while the island loads). Lanterns on the birdhouse and the bunting's lights glow a little
at night. Shares its color helpers and sprite drawing with tools/draw_halloween_island.py.

Run: python3 tools/draw_spring_island.py   (add --preview DIR to also save half-size PNG previews)
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import draw_halloween_island as hw  # noqa: E402

ROOT, SRC, PHASES, U, OUTLINE, ALLOWLIST = hw.ROOT, hw.SRC, hw.PHASES, hw.U, hw.OUTLINE, hw.ALLOWLIST

SKIES = {
    'spring': {
        'morning': ((186, 214, 246), (252, 222, 232), 0.45),
        'afternoon': ((140, 196, 244), (246, 226, 240), 0.4),
        'evening': ((110, 90, 170), (252, 170, 170), 0.55),
        'night': ((20, 26, 70), (60, 50, 110), 0.45),
    },
    'semester': {
        'morning': ((150, 206, 250), (255, 236, 196), 0.42),
        'afternoon': ((90, 176, 246), (210, 236, 255), 0.42),
        'evening': ((120, 80, 160), (255, 170, 110), 0.55),
        'night': ((16, 24, 70), (52, 50, 110), 0.45),
    },
}
GRASS = {
    # base, highlight, shade (rgb 0..255)
    'spring': ((108, 196, 92), (168, 230, 120), (62, 140, 72)),
    'semester': ((124, 194, 70), (196, 228, 96), (74, 140, 52)),
}
FLOWER_COLORS = {
    'spring': [(255, 182, 214), (255, 255, 255), (255, 226, 110), (210, 170, 255)],
    'semester': [(255, 230, 110), (255, 255, 255), (255, 150, 120)],
}


def fresh(img, masks, phase, afternoon, look):
    """Grass to a fresh spring (or sunny early-summer) green shaded by the afternoon art's own light,
    with little flowers dotted over it and flowering bushes; a softer sky and a bright sea."""
    a = img.copy()
    H, W, _ = a.shape
    hsv = hw.rgb_to_hsv(afternoon)
    s, v = hsv[..., 1], hsv[..., 2]
    hue_deg = hsv[..., 0] * 360
    grassy = (masks['grass'] | ((hue_deg > 60) & (hue_deg < 175) & (s > 0.12) & masks['land'])) & ~masks['rock']
    bush = grassy & (s > 0.45) & (v < 0.62) & (hue_deg > 80)
    lum = (afternoon * np.array([0.3, 0.55, 0.15])).sum(-1, keepdims=True)
    t = np.clip((lum - 0.2) / 0.6, 0, 1)
    base, hi, sh = (np.array(c, float) / 255.0 for c in GRASS[look])
    green = sh * (1 - t) ** 2 + base * 2 * t * (1 - t) + hi * t ** 2
    # Flowers: tiny clusters of 2x2 px dots scattered over the grass (and more on the bushes in spring).
    rng = np.random.default_rng(31 if look == 'spring' else 37)
    flowers = np.zeros((H, W, 3))
    fmask = np.zeros((H, W), bool)
    ys, xs = np.nonzero(grassy[::3, ::3])
    pick = rng.random(len(xs)) < (0.012 if look == 'spring' else 0.006)
    colors = FLOWER_COLORS[look]
    for y, x in zip(ys[pick] * 3, xs[pick] * 3):
        c = np.array(colors[rng.integers(len(colors))], float) / 255.0
        flowers[y:y + 3, x:x + 3] = c
        fmask[y:y + 3, x:x + 3] = True
    if look == 'spring':
        by, bx = np.nonzero(bush[::4, ::4])
        bpick = rng.random(len(bx)) < 0.12
        for y, x in zip(by[bpick] * 4, bx[bpick] * 4):
            flowers[y:y + 3, x:x + 3] = np.array((255, 190, 220), float) / 255.0
            fmask[y:y + 3, x:x + 3] = True
    color = np.where(bush[..., None], green * 0.72, green)
    color = np.where(fmask[..., None] & grassy[..., None], flowers * (0.75 + 0.3 * lum), color)
    shade = {'morning': (1.0, 0.97, 0.95), 'afternoon': (1.0, 1.0, 1.0), 'evening': (0.8, 0.66, 0.7), 'night': (0.3, 0.36, 0.56)}[phase]
    rel = np.clip((img * np.array([0.3, 0.55, 0.15])).sum(-1, keepdims=True) / np.maximum(lum, 0.05), 0.4, 1.2)
    color = color * np.array(shade) * (0.75 + 0.25 * rel)
    out = np.where(grassy[..., None], a * 0.1 + color * 0.9, a)

    top, bottom, mix = SKIES[look][phase]
    g = hw.gradient(H, W, top, bottom, 0.0, 0.5)
    sky = masks['sky'][..., None]
    l2 = out.mean(-1, keepdims=True)
    out = np.where(sky, out * (1 - mix) + np.clip(g * (0.55 + 0.6 * l2), 0, 1) * mix, out)
    return np.clip(out, 0, 1)


# ---------------------------------------------------------------------------------------------
# Props: KONO's own painted pieces (the same ones Decorate has), standing on (x, y), `tall` map px high.

G = os.path.join(ROOT, 'public', 'garden')
R = 'registered-22.8.6/'
ART = {
    'cherry': R + 'tree-styles/cherry-blossom/afternoon.png', 'fruit': R + 'tree-styles/fruit-tree/afternoon.png', 'birdhouse': 'strip/mailbox.webp',
    'clover': 'objects/flowers/clover-1.png', 'yellow': 'objects/grass/flower-grass-02.png', 'rose': 'objects/grass/flower-grass-03.png', 'white': 'objects/grass/flower-grass-04.png', 'pink': 'objects/grass/flower-grass-05.png',
    'blanket': R + 'study-decor/picnic-study-blanket/afternoon.png', 'board': R + 'signs/afternoon/sign_02_large_message_board.png', 'shrine': R + 'study-decor/exam-project-shrine/afternoon.png',
    'post': 'strip/lantern-afternoon.webp', 'lights': 'house/string-lights.webp', 'balloons': 'presents/balloons.webp', 'cap': 'kono/outfits/gradcap.webp', 'parasol': 'strip/parasol.webp',
}
PROPS = {
    'spring': [
        ('cherry', 730, 266, 236), ('pink', 560, 262, 40), ('yellow', 880, 262, 38),
        ('cherry', 236, 520, 128), ('cherry', 1246, 548, 132), ('cherry', 402, 800, 116), ('cherry', 1040, 806, 116),
        ('birdhouse', 1066, 486, 96),
        ('pink', 500, 356, 44), ('yellow', 930, 352, 44), ('clover', 1150, 430, 46), ('rose', 330, 446, 44), ('white', 292, 640, 46), ('pink', 1130, 660, 48), ('clover', 556, 810, 50), ('yellow', 860, 812, 46), ('rose', 690, 772, 44), ('white', 1000, 560, 38), ('pink', 470, 560, 36), ('clover', 640, 420, 38),
    ],
    'semester': [
        ('board', 730, 268, 108), ('cap', 730, 269, 46), ('balloons', 632, 262, 92), ('balloons', 830, 262, 92),
        ('fruit', 236, 522, 138), ('fruit', 1246, 552, 142), ('fruit', 402, 800, 124),
        ('parasol', 806, 640, 128), ('blanket', 770, 706, 92), ('shrine', 1120, 486, 96),
        ('white', 500, 356, 42), ('yellow', 940, 352, 42), ('clover', 300, 640, 46), ('white', 1130, 668, 46), ('yellow', 556, 812, 46), ('clover', 1020, 800, 48), ('balloons', 1010, 800, 84),
    ],
}
# String lights (semester): from post to post.
STRUNG = [(420, 482, 636, 456), (836, 456, 1040, 482)]


def art(name):
    im = Image.open(os.path.join(G, ART[name])).convert('RGBA')
    box = im.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()
    return im.crop(box)


def draw_props(w, h, look):
    layer = hw.Layer(w, h)
    glows = layer.glows = []
    props = [(y, 'stand', (name, x, y, tall)) for name, x, y, tall in PROPS[look]]
    if look == 'semester':
        props += [(y0, 'strung', (x0, y0, x1, y1)) for x0, y0, x1, y1 in STRUNG]
    for _, kind, a in sorted(props, key=lambda p: (p[0], p[2][0] == 'cap')):
        if kind == 'stand':
            name, x, y, tall = a
            im = art(name)
            im = im.resize((max(1, round(im.width * tall / im.height)), tall), Image.LANCZOS)
            if name not in ('cap', 'blanket'):
                layer.d.ellipse([x - im.width * 0.34, y - 7, x + im.width * 0.34, y + 5], fill=(30, 50, 20, 60))
            # (The graduation cap hangs in the middle of the board.)
            layer.img.alpha_composite(im, (int(x - im.width / 2), int(y - im.height - (42 if name == 'cap' else 0))))
        else:
            x0, y0, x1, y1 = a
            for x, y in ((x0, y0), (x1, y1)):
                p = art('post'); p = p.resize((round(p.width * 104 / p.height), 104), Image.LANCZOS)
                layer.img.alpha_composite(p, (int(x - p.width * 0.34), int(y - 104)))
                glows.append((x + p.width * 0.3, y - 60, 60))
            n = art('lights').resize((x1 - x0, 74), Image.LANCZOS)
            layer.img.alpha_composite(n, (x0 + 4, int(min(y0, y1) - 104)))
            glows += [(x0 + (x1 - x0) * k / 6, min(y0, y1) - 60, 30) for k in range(1, 6)]
    return layer


LIGHT = {
    'morning': (1.0, 0.98, 0.96), 'afternoon': (1.0, 1.0, 1.0), 'evening': (0.86, 0.72, 0.76), 'night': (0.42, 0.46, 0.66),
}


def composite(base, layer, phase):
    props = np.asarray(layer.img).astype(float) / 255.0
    rgb = props[..., :3] * np.array(LIGHT[phase])[None, None, :]
    alpha = props[..., 3:4]
    out = base * (1 - alpha) + rgb * alpha
    # Lanterns and string lights glow in the evening and at night.
    if phase in ('evening', 'night'):
        H, W = out.shape[:2]
        yy, xx = np.mgrid[0:H, 0:W]
        for x, y, r in getattr(layer, 'glows', []):
            d = np.clip(1 - np.hypot(xx - x, yy - y) / (r * 1.6), 0, 1)[..., None] ** 2
            out = out + d * np.array((1.0, 0.72, 0.32)) * (0.4 if phase == 'night' else 0.24)
    return np.clip(out, 0, 1)


def main():
    preview = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None
    afternoon = np.asarray(Image.open(os.path.join(SRC, 'afternoon.png')).convert('RGB')).astype(float) / 255.0
    masks = hw.island_masks(afternoon)
    H, W = masks['grass'].shape
    for look in ('spring', 'semester'):
        out_dir = os.path.join(SRC, look)
        os.makedirs(out_dir, exist_ok=True)
        layer = draw_props(W, H, look)
        for phase in PHASES:
            original = np.asarray(Image.open(os.path.join(SRC, phase + '.png')).convert('RGB')).astype(float) / 255.0
            img = composite(fresh(original, masks, phase, afternoon, look), layer, phase)
            out = Image.fromarray((img * 255).round().astype(np.uint8))
            out.save(os.path.join(out_dir, phase + '.webp'), 'WEBP', quality=84, method=6)
            out.resize((W // 2, H // 2), Image.LANCZOS).save(os.path.join(out_dir, phase + '-poster.webp'), 'WEBP', quality=62, method=6)
            if preview:
                out.resize((W // 2, H // 2), Image.LANCZOS).save(os.path.join(preview, look + '-' + phase + '.png'))
            print(look, phase, os.path.getsize(os.path.join(out_dir, phase + '.webp')) // 1024, 'KB')

    # The build only ships files listed in tools/public-allowlist.json: keep both looks listed, right
    # after the regular island maps.
    art = ['/garden/terrace-23.0/' + look + '/' + phase + suffix for look in ('spring', 'semester') for phase in PHASES for suffix in ('.webp', '-poster.webp')]
    allow = [p for p in json.load(open(ALLOWLIST)) if not p.startswith(('/garden/terrace-23.0/spring/', '/garden/terrace-23.0/semester/'))]
    at = max((i for i, p in enumerate(allow) if p.startswith('/garden/terrace-23.0/')), default=len(allow) - 1) + 1
    allow = allow[:at] + art + allow[at:]
    with open(ALLOWLIST, 'w') as f:
        json.dump(allow, f, indent=1)
        f.write('\n')


if __name__ == '__main__':
    main()
