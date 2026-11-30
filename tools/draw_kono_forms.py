"""Draws KONO's evolved forms (store/konoPet › FORMS): every one of KONO's island frames, recolored into the
form's fur and given its markings, laid out like the paint shop's colors (public/garden/kono/colors/<form>/
<pose>.webp, the same size as the classic frame with KONO in the same place), so the island, the KONO bar
and KONO's corner show a form exactly the way they show a paint.

How: KONO's cream fur is repainted in the form's color keeping its light and shade (the fluffy texture), the
brown outline is darkened into the form's own outline color, and the eyes, cheeks and feet stay as they are.
Markings (a leaf on top, glasses, stripes, a heart…) are painted on KONO's pixel grid (4 px), only where
there's fur, using where the head is in each pose (src/game/data/konoOutfits.ts › POSE_HEADS).

It also draws KONO's petpets (store/konoPet › PETPETS: tiny companions made from a mini KONO, public/garden/petpets/<id>.webp).

Run: python3 -I tools/draw_kono_forms.py [--preview out.png] [--petpets-preview out.png]"""
import colorsys, os, re, sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KONO = os.path.join(ROOT, 'public/garden/kono')
U = 4
FRAMES = ['idle', 'happy', 'excited', 'question', 'sleep', 'read', 'tea', 'sit', 'fishing', 'pond',
          'walk-down-01', 'walk-down-02', 'walk-down-03', 'walk-up-01', 'walk-up-02', 'walk-up-03',
          'walk-left-01', 'walk-left-02', 'walk-right-01', 'walk-right-02']
BACK = {'walk-up-01', 'walk-up-02', 'walk-up-03'}
# Belly marks only where KONO faces you standing up (elsewhere a book, a cup or the pond is in front of it).
FRONT = {'idle', 'happy', 'excited', 'question', 'walk-down-01', 'walk-down-02', 'walk-down-03'}
# Head features stay off the fishing pose (it has its own straw hat).
NO_HEAD = {'fishing'}

def heads():
    text = open(os.path.join(ROOT, 'src/game/data/konoOutfits.ts')).read()
    out = {}
    for m in re.finditer(r"'([\w-]+)': \{x: ([\d.]+), y: ([\d.]+), w: ([\d.]+)", text):
        out[m.group(1)] = tuple(float(v) for v in m.group(2, 3, 4))
    return out

# The forms: fur color, outline color, and what's painted on.
FORMS = {
    'sprout': {'fur': (168, 226, 178), 'line': (58, 118, 74), 'marks': ['leaf']},
    'spark':  {'fur': (255, 216, 112), 'line': (176, 110, 30), 'marks': ['bolt']},
    'scruff': {'fur': (166, 178, 210), 'line': (66, 74, 112), 'marks': ['scruff']},
    'sage':   {'fur': (204, 186, 242), 'line': (96, 70, 150), 'marks': ['glasses', 'star']},
    'dash':   {'fur': (255, 160, 140), 'line': (170, 70, 60), 'marks': ['stripes']},
    'mochi':  {'fur': (255, 208, 182), 'line': (190, 100, 80), 'marks': ['cherry']},
    'puff':   {'fur': (236, 242, 255), 'line': (120, 140, 196), 'marks': ['heart']},
    'prism':  {'fur': (142, 220, 214), 'line': (40, 120, 124), 'marks': ['splats']},
    'golden': {'fur': (255, 214, 96), 'line': (176, 120, 20), 'marks': ['sparkles']},
}

def hsv(p): return colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)

def kind(p):
    """What a pixel is: fur, outline, or something to keep (eyes, cheeks, feet, the fishing rod…)."""
    if p[3] == 0: return None
    h, s, v = hsv(p); deg = h * 360
    if 14 <= deg <= 62 and s < 0.5 and v > 0.55: return 'fur'
    if (deg <= 40 or deg >= 345) and 0.25 <= v <= 0.75 and s > 0.3 and p[0] > p[2]: return 'line'
    return None

def fur_patches(img):
    src = img.load(); w, h = img.size
    seen = set(); patches = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or kind(src[x, y]) != 'fur': continue
            stack = [(x, y)]; seen.add((x, y)); patch = []
            while stack:
                a, b = stack.pop(); patch.append((a, b))
                for dx in (-2, -1, 0, 1, 2):
                    for dy in (-2, -1, 0, 1, 2):
                        n = (a + dx, b + dy)
                        if 0 <= n[0] < w and 0 <= n[1] < h and n not in seen and kind(src[n]) == 'fur':
                            seen.add(n); stack.append(n)
            patches.append(patch)
    big = max((len(p) for p in patches), default=0)
    return {px for p in patches if len(p) >= big * 0.04 for px in p}

def recolor(img, fur, line):
    """Fur first; then the outline, but only where it touches fur (so a brown dock or rock nearby stays)."""
    out = img.copy(); px = out.load(); src = img.load(); w, h = img.size
    ref = 0.93
    mask = Image.new('L', img.size, 0); mp = mask.load()
    # KONO's fur is one big patch (or a few, split by a book or a cup); stray specks on a dock or a rock aren't.
    keep = fur_patches(img)
    for y in range(h):
        for x in range(w):
            p = src[x, y]
            if (x, y) in keep:
                l = (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) / 255 / ref
                c = [min(255, round(ch * l)) if l <= 1 else round(ch + (255 - ch) * min(1, (l - 1) * 3)) for ch in fur]
                px[x, y] = (*c, p[3]); mp[x, y] = 255
    near = mask.filter(ImageFilter.MaxFilter(13)).load()
    for y in range(h):
        for x in range(w):
            p = src[x, y]
            if near[x, y] and kind(p) == 'line':
                l = hsv(p)[2] / 0.55
                px[x, y] = (*[max(0, min(255, round(ch * l))) for ch in line], p[3])
    return out, mask

def bbox(mask):
    return mask.getbbox() or (0, 0, *mask.size)

def block(d, mask, x, y, color, n=1, z=U):
    """A square of KONO's art pixels (z px each), painted only where there's fur when `mask` is given."""
    x, y = int(x // U * U), int(y // U * U)
    for dx in range(n):
        for dy in range(n):
            X, Y = x + dx * z, y + dy * z
            if mask is None or mask.getpixel((min(mask.width - 1, X + z // 2), min(mask.height - 1, Y + z // 2))):
                d.rectangle((X, Y, X + z - 1, Y + z - 1), fill=color)

def shape(d, mask, ox, oy, rows, palette, z=U, line=None):
    """A little pixel drawing: rows of characters, one per art pixel ('.' is empty), `z` px each; `line` outlines it."""
    if line:
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != '.':
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        block(d, mask, ox + i * z + dx * U, oy + j * z + dy * U, line, 1, z)
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch != '.': block(d, mask, ox + i * z, oy + j * z, palette[ch], 1, z)

LEAF = ['..gG.', '.gGg.', 'gGgs.', '..s..', '..s..']
BOLT = ['...YY', '..YY.', '.YYYY', '..YY.', '.YY..', 'YY...']
HEART = ['.PP.PP.', 'PPPPPPP', 'PPPPPPP', '.PPPPP.', '..PPP..', '...P...']
CHERRY = ['...s.', '..s..', '.RR..', 'RrRR.', 'RRRR.', '.RR..']
STAR = ['..Y..', '.YYY.', 'YYYYY', '.YYY.', '.Y.Y.']
SPARK = ['.W.', 'WWW', '.W.']

def mark(img, mask, form, pose, head):
    d = ImageDraw.Draw(img); w, h = img.size
    x0, y0, x1, y1 = bbox(mask); cx, bw, bh = (x0 + x1) / 2, x1 - x0, y1 - y0
    hx, hy = (head[0] * w, head[1] * h) if head else (cx, y0)
    back = pose not in FRONT
    if pose in NO_HEAD: head = None
    Z = 2 * U  # head features and belly marks are drawn at twice KONO's pixel size, so they read at a glance
    belly = (cx, y0 + bh * 0.8)
    top = max(0, hy - Z)
    for m in FORMS[form]['marks']:
        if m == 'leaf' and head:
            shape(d, None, hx - 2.5 * Z, top - Z, LEAF, {'g': (92, 170, 92), 'G': (140, 210, 120), 's': (70, 130, 70)}, Z, (40, 96, 50))
        elif m == 'glasses' and head:
            F = (60, 44, 90); L = (226, 240, 255)
            shape(d, None, hx - 6.5 * U, top + U, ['.FFFF...FFFF.', 'FLLLLF.FLLLLF', 'FLWLLFFFLWLLF', 'FLLLLF.FLLLLF', '.FFFF...FFFF.'], {'F': F, 'L': L, 'W': (255, 255, 255)}, U, (40, 30, 60))
        elif m == 'cherry' and head:
            shape(d, None, hx - 2 * Z, top - 2 * Z, CHERRY, {'R': (220, 50, 70), 'r': (255, 150, 160), 's': (80, 140, 70)}, Z, (120, 30, 40))
        elif m == 'bolt' and not back:
            shape(d, None, belly[0] - 2.5 * U, belly[1] - 2.5 * U, BOLT, {'Y': (240, 140, 30)}, U, (150, 80, 20))
        elif m == 'heart' and not back:
            shape(d, None, belly[0] - 3.5 * U, belly[1] - 3 * U, HEART, {'P': (244, 120, 165)}, U, (190, 70, 110))
        elif m == 'star' and not back:
            shape(d, None, belly[0] - 2.5 * U, belly[1] - 2.5 * U, STAR, {'Y': (250, 210, 80)}, U, (150, 110, 30))
        elif m == 'stripes':
            # Two bold racing stripes over the top of KONO's head, from front-left to back-right.
            for off in (0, 4):
                for t in range(14):
                    for w in range(2):
                        block(d, mask, x0 + bw * 0.3 + (t + off) * U, y0 + bh * 0.04 + (t + w) * U, (255, 246, 236))
        elif m == 'splats':
            spots = [(0.24, 0.3, (244, 110, 165)), (0.7, 0.24, (250, 205, 70)), (0.42, 0.82, (150, 110, 230)), (0.76, 0.78, (244, 110, 165)), (0.18, 0.74, (250, 205, 70)), (0.55, 0.16, (150, 110, 230))]
            for fx, fy, c in spots: shape(d, mask, x0 + bw * fx, y0 + bh * fy, ['.c.', 'ccc', '.c.'], {'c': c})
        elif m == 'sparkles':
            for fx, fy in ((0.24, 0.26), (0.74, 0.3), (0.5, 0.84), (0.16, 0.72), (0.82, 0.74)):
                shape(d, mask, x0 + bw * fx, y0 + bh * fy, SPARK, {'W': (255, 255, 236)})
        elif m == 'scruff':
            dark = tuple(round(c * 0.7) for c in FORMS[form]['fur'])
            for fx, fy in ((0.2, 0.25), (0.8, 0.3), (0.35, 0.14), (0.65, 0.12), (0.14, 0.55), (0.86, 0.6), (0.3, 0.84), (0.7, 0.86)):
                shape(d, mask, x0 + bw * fx, y0 + bh * fy, ['d..', '.d.', '..d'], {'d': dark})
    return img


# --- Petpets: tiny companions made from KONO itself (a mini KONO, the same fluffy fur, outline, eyes and
# cheeks), each in its own color with its own feature, drawn on KONO's art-pixel grid and scaled up 4x.
PAD = 8
PETPETS = {
    'crab':   {'fur': (250, 150, 128), 'line': (168, 64, 52), 'feature': 'claws'},
    'sprig':  {'fur': (184, 232, 168), 'line': (60, 120, 64), 'feature': 'sprout'},
    'nimbus': {'fur': (240, 246, 255), 'line': (116, 140, 200), 'feature': 'cloud'},
    'glim':   {'fur': (190, 170, 236), 'line': (84, 62, 140), 'feature': 'wings'},
}
CLAW = ['CC..CC', 'CCc.CC', 'CCCCCC', '.CCCC.', '..CC..']
SPROUT = ['.gG.Gg', 'gGGgGG', '.GgsGg', '...s..', '...s..']
WING = ['.WWW', 'WWWWW', 'WWWW.', '.WW..']
ANTENNA = ['y....y', '.a..a.', '..aa..']

def mini_kono():
    src = Image.open(os.path.join(KONO, 'idle.webp')).convert('RGBA')
    art = src.resize((src.width // U, src.height // U), Image.NEAREST)
    m = art.resize((art.width // 2, art.height // 2), Image.BOX)
    px = m.load()
    for y in range(m.height):
        for x in range(m.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 110 else (0, 0, 0, 0)
    out = Image.new('RGBA', (m.width + 2 * PAD, m.height + 2 * PAD), (0, 0, 0, 0)); out.alpha_composite(m, (PAD, PAD))
    return out

def put(img, rows, ox, oy, pal, line, flip=False):
    """A little drawing at art-pixel size, outlined in `line` like KONO."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0)); lp = layer.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row[::-1] if flip else row):
            X, Y = ox + x, oy + y
            if ch != '.' and 0 <= X < img.width and 0 <= Y < img.height: lp[X, Y] = (*pal[ch], 255)
    a = layer.split()[3].point(lambda v: 255 if v else 0)
    ring = Image.new('RGBA', img.size, (0, 0, 0, 0)); ring.paste(Image.new('RGBA', img.size, (*line, 255)), (0, 0), a.filter(ImageFilter.MaxFilter(3)))
    ring.alpha_composite(layer)
    return ring

def petpet(spec):
    base = mini_kono()
    body, _ = recolor(base, spec['fur'], spec['line'])
    bb = body.getbbox(); x0, y0, x1, y1 = bb; cx = (x0 + x1) // 2; line = spec['line']
    back = Image.new('RGBA', body.size, (0, 0, 0, 0)); front = Image.new('RGBA', body.size, (0, 0, 0, 0))
    f = spec['feature']
    if f == 'claws':
        pal = {'C': (236, 96, 80), 'c': (255, 170, 150)}
        front.alpha_composite(put(body, CLAW, x0 - 5, y0 + 6, pal, line))
        front.alpha_composite(put(body, CLAW, x1 - 1, y0 + 6, pal, line, flip=True))
    elif f == 'sprout':
        front.alpha_composite(put(body, SPROUT, cx - 3, y0 - 4, {'g': (92, 170, 92), 'G': (140, 210, 120), 's': (70, 130, 70)}, (40, 96, 50)))
    elif f == 'cloud':
        puff = ['.PPP.', 'PPPPP', 'PPPPP', '.PPP.']
        back.alpha_composite(put(body, puff, x0 - 3, y0 + 8, {'P': (250, 252, 255)}, line))
        back.alpha_composite(put(body, puff, x1 - 2, y0 + 8, {'P': (250, 252, 255)}, line))
        front.alpha_composite(put(body, ['.b.', 'bbb', '.b.'], cx + 6, y1 + 1, {'b': (120, 170, 240)}, (60, 100, 180)))
    elif f == 'wings':
        pal = {'W': (226, 240, 255)}
        back.alpha_composite(put(body, WING, x0 - 4, y0 + 4, pal, (120, 140, 200)))
        back.alpha_composite(put(body, WING, x1 - 1, y0 + 4, pal, (120, 140, 200), flip=True))
        front.alpha_composite(put(body, ANTENNA, cx - 3, y0 - 3, {'a': (70, 50, 100), 'y': (255, 230, 110)}, (70, 50, 100)))
        # a glowing tummy
        glow = Image.new('RGBA', body.size, (0, 0, 0, 0)); gp = glow.load()
        for dy in range(-2, 3):
            for dx in range(-3, 4):
                if dx * dx / 9 + dy * dy / 4 <= 1: gp[cx + dx, y1 - 5 + dy] = (255, 236, 130, 255)
        front.alpha_composite(glow)
    out = Image.new('RGBA', body.size, (0, 0, 0, 0)); out.alpha_composite(back); out.alpha_composite(body); out.alpha_composite(front)
    out = out.crop(out.getbbox())
    return out.resize((out.width * U, out.height * U), Image.NEAREST)

def draw_petpets():
    out_dir = os.path.join(ROOT, 'public/garden/petpets'); os.makedirs(out_dir, exist_ok=True)
    imgs = []
    for pid, spec in PETPETS.items():
        im = petpet(spec); im.save(os.path.join(out_dir, pid + '.webp'), 'WEBP', lossless=True, method=6); imgs.append(im)
    return imgs

def main():
    H = heads()
    preview = []
    for form, spec in FORMS.items():
        out_dir = os.path.join(KONO, 'colors', form); os.makedirs(out_dir, exist_ok=True)
        for pose in FRAMES:
            src = Image.open(os.path.join(KONO, pose + '.webp')).convert('RGBA')
            img, mask = recolor(src, spec['fur'], spec['line'])
            img = mark(img, mask, form, pose, H.get(pose))
            img.quantize(colors=128, method=Image.Quantize.FASTOCTREE).convert('RGBA').save(os.path.join(out_dir, pose + '.webp'), 'WEBP', lossless=True, method=6)
            if pose == 'happy': preview.append(img)
    if '--preview' in sys.argv:
        path = sys.argv[sys.argv.index('--preview') + 1]
        w = max(i.width for i in preview); h = max(i.height for i in preview)
        sheet = Image.new('RGBA', (w * len(preview), h), (214, 236, 214, 255))
        for k, i in enumerate(preview): sheet.alpha_composite(i, (k * w, h - i.height))
        sheet.save(path)
    pets = draw_petpets()
    if '--petpets-preview' in sys.argv:
        path = sys.argv[sys.argv.index('--petpets-preview') + 1]
        sheet = Image.new('RGBA', (sum(i.width + 20 for i in pets), max(i.height for i in pets) + 20), (214, 236, 214, 255)); x = 10
        for i in pets: sheet.alpha_composite(i, (x, 10)); x += i.width + 20
        sheet.save(path)
    print('Drew', len(FORMS), 'forms x', len(FRAMES), 'frames and', len(pets), 'petpets')

if __name__ == '__main__':
    main()
