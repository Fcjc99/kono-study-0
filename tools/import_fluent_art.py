"""KONO's small art, from Microsoft's Fluent Emoji (3D set, MIT license; see docs/asset-licenses.md): the island's
friends, the treasures and keepsakes, presents, gifts, snacks, the parcel and the butterfly. Each is repainted in
KONO's look: fine pixels, few colors, warm light from above and a reddish-brown outline.

  npm pack @lobehub/fluent-emoji-3d@1.1.0 && tar xzf lobehub-fluent-emoji-3d-1.1.0.tgz
  python3 -I tools/import_fluent_art.py package/assets [--preview sheet.png]

Lists every picture in tools/public-allowlist.json."""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1]
LINE = (116, 62, 46)

def src(c):
    im=Image.open(os.path.join(SRC, c+'.webp')).convert('RGBA');return im.crop(im.getchannel('A').point(lambda a:255 if a>24 else 0).getbbox())
def warm(im):
    a=np.asarray(im).astype(float).copy();rgb=a[...,:3];h=np.linspace(1.07,.9,a.shape[0])[:,None,None]
    rgb*=h;rgb*=np.array([1.03,1.0,.93]);l=rgb.mean(-1,keepdims=True);rgb=l+(rgb-l)*.9;a[...,:3]=rgb.clip(0,255);return Image.fromarray(a.astype('uint8'),'RGBA')
def pixel(im,w,h,colors=26,pad=1):
    """Fit in w x h cells, few colors, hard edges, a warm outline one cell wide."""
    im=warm(im);k=min((w-2*pad)/im.width,(h-2*pad)/im.height);n=(max(1,round(im.width*k)),max(1,round(im.height*k)))
    p=np.asarray(im).astype(float);al=p[...,3:]/255
    pre=Image.fromarray(np.concatenate([p[...,:3]*al,p[...,3:]],-1).astype('uint8'),'RGBA').resize(n,Image.LANCZOS)
    q=np.asarray(pre).astype(float);aa=np.maximum(q[...,3:],1)/255;rgb=(q[...,:3]/aa).clip(0,255);mask=q[...,3]>120
    sm=Image.fromarray(rgb.astype('uint8')).filter(ImageFilter.UnsharpMask(1,70,0));flat=np.asarray(sm)[mask]
    pal=Image.fromarray(flat[None]).quantize(colors,method=Image.Quantize.MEDIANCUT);out=np.zeros((h,w,4),'uint8')
    qq=np.asarray(sm.quantize(palette=pal,dither=Image.Dither.NONE).convert('RGB'));x=(w-n[0])//2;y=h-pad-n[1]
    full=np.zeros((h,w),bool);full[y:y+n[1],x:x+n[0]]=mask;out[y:y+n[1],x:x+n[0],:3]=qq;out[...,3]=full*255
    nb=np.zeros_like(full)
    for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):nb|=np.roll(full,(dy,dx),(0,1))
    edge=nb&~full;out[edge]=(*LINE,255);return Image.fromarray(out,'RGBA')
def up(im,k):return im.resize((im.width*k,im.height*k),Image.NEAREST)

def fit(im, w, h):
    k = min(w / im.width, h / im.height); return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
def blank(w=256, h=256): return Image.new('RGBA', (w, h), (0, 0, 0, 0))
def on(base, im, x, y): base.alpha_composite(im, (int(x), int(y))); return base
def trim(im): return im.crop(im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
def recolor(im, dark, light):
    """The same shading in new colors, from `dark` to `light`."""
    a = np.asarray(im).astype(float).copy(); l = a[..., :3] @ [.3, .59, .11]; m = a[..., 3] > 60; lo, hi = np.percentile(l[m], [3, 97])
    t = ((l - lo) / max(1, hi - lo)).clip(0, 1)[..., None]; a[..., :3] = np.array(dark) * (1 - t) + np.array(light) * t
    return Image.fromarray(a.astype('uint8'), 'RGBA')
def ours(path): return trim(Image.open(os.path.join(ROOT, 'public/garden', path)).convert('RGBA'))

def fox():
    # The set only has a fox's face: it sits on the dog's body, in the fox's own orange.
    d = recolor(src('1f415'), (150, 62, 24), (255, 158, 70)); c = on(blank(300, 270), d, 40, 270 - d.height)
    a = np.asarray(c).copy(); a[:int(270 - d.height * .47), :int(40 + d.width * .5), 3] = 0; c = Image.fromarray(a, 'RGBA')
    return trim(on(c, fit(src('1f98a'), 158, 158), 0, 26))
def acorn(cap=None, nut=None):
    c = src('1f330').transpose(Image.Transpose.FLIP_TOP_BOTTOM); a = np.asarray(c).copy(); cut = int(c.height * .4)
    body = Image.fromarray(a[cut:], 'RGBA'); top = Image.fromarray(a[:cut], 'RGBA')
    body = body.resize((c.width, int(body.height * 1.25)), Image.LANCZOS); w = blank(c.width + 24, c.height + 90); stem = Image.new('RGBA', (18, 40), (104, 64, 38, 255))
    on(w, stem, w.width // 2 - 9, 0)
    on(w, recolor(body, *(nut or ((170, 98, 42), (240, 178, 104)))), 12, 34 + cut)
    return trim(on(w, recolor(top.resize((c.width + 24, cut + 16), Image.LANCZOS), *(cap or ((92, 54, 32), (166, 112, 70)))), 0, 26))
def pinecone():
    # Scales laid over each other, row by row, each one a chestnut.
    s = fit(recolor(src('1f330'), (92, 52, 30), (214, 152, 96)), 84, 84); edge = s.copy(); a = np.asarray(edge).copy(); a[..., :3] = (74, 40, 26); edge = Image.fromarray(a, 'RGBA'); w = blank(280, 300)
    for r, n in enumerate((2, 3, 4, 3, 2, 1)):
        for i in range(n):
            x, y = 140 - n * 29 + i * 58 - 13, 8 + r * 40
            for d in (-6, 6): on(w, edge, x + d, y + 3)
            on(w, s, x, y)
    return trim(w)
def balloons():
    b = src('1f388'); w = blank(300, 270)
    for (d, l), x, y, s in ((((38, 110, 190), (150, 214, 250)), 0, 34, 200), (((206, 140, 20), (255, 232, 120)), 128, 34, 200), (((180, 24, 50), (255, 130, 140)), 62, 0, 216)): on(w, fit(recolor(b, d, l), s, s), x, y)
    return trim(w)
def sea_glass(): return recolor(src('1faa8').filter(ImageFilter.GaussianBlur(3)), (44, 150, 150), (196, 246, 232))
def jar(*stars):
    j = src('1fad9'); a = np.asarray(j).astype(float).copy(); h, w = a.shape[:2]; y0, y1, x0, x1 = int(h * .3), int(h * .78), int(w * .1), int(w * .9)
    a[y0:y1, x0:x1, :3] = np.array([176, 224, 238]); j = Image.fromarray(a.astype('uint8'), 'RGBA')
    for c, x, y, s in stars: on(j, fit(src(c), s, s), w * x - s / 2, h * y - s / 2)
    return j
def arch():
    w = blank(256, 256); leaf = fit(src('1f33f'), 62, 62)
    pts = [(38, 232 - i * 26) for i in range(5)] + [(128 - 90 * math.cos(a), 124 - 92 * math.sin(a)) for a in [math.pi * i / 9 for i in range(1, 9)]] + [(218, 128 + i * 26) for i in range(5)]
    for x, y in pts: on(w, leaf, max(0, x - 31), max(0, min(194, y - 31)))
    for i, (x, y) in enumerate(pts):
        b = fit(src('1f338' if i % 2 else '1f33a'), 50, 50); on(w, b, max(0, min(206, x - 25)), max(0, min(206, y - 25)))
    return trim(on(w, fit(src('1f496'), 74, 74), 91, 6))
def photo():
    f = ours('house/picture-frame.webp').resize((230, 240), Image.LANCZOS); k = fit(ours('kono/happy.webp'), 104, 104); return on(on(f, k, 58, 76), fit(src('1f497'), 34, 34), 98, 52)
def plushie(): return on(fit(ours('kono/happy.webp'), 240, 240).copy(), fit(src('1f380'), 84, 84), 78, 150)
def scarf(): return recolor(src('1f9e3'), (150, 30, 42), (246, 104, 92))

# --- KONO's hats: cut from KONO's painted snowman and ghost, and from the set. `keep` says which pixels are hat.
def cut(im, keep):
    a = np.asarray(im).astype(float).copy(); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    a[..., 3] *= keep(x / w, y / h, r, g, b); return trim(Image.fromarray(a.astype('uint8'), 'RGBA'))
def snowman(): return Image.open(os.path.join(ROOT, 'public/garden/registered-22.8.6/christmas/snowman/afternoon.webp')).convert('RGBA')
def ghost(): return Image.open(os.path.join(ROOT, 'public/garden/registered-22.8.6/halloween/ghost-friend/afternoon.webp')).convert('RGBA')
def beanie(): return cut(snowman(), lambda x, y, r, g, b: (y < .262 - .035 * np.cos((x - .5) * 7)) & (x > .2) & (x < .8))
def witch_hat():
    # Cut along the brim (the ghost's face is under it), then set level.
    g, m = ghost(), Image.new('L', ghost().size, 0)
    ImageDraw.Draw(m).polygon([(70, 0), (360, 0), (360, 176), (345, 176), (312, 164), (340, 198), (312, 224), (287, 224), (276, 170), (243, 160), (216, 145), (180, 128), (150, 119), (130, 131), (112, 156), (105, 172), (70, 145)], fill=255)
    g.putalpha(ImageChops.multiply(g.getchannel('A'), m)); return trim(trim(g).rotate(19, Image.Resampling.BICUBIC, expand=True))
def wizard_hat():
    c = src('1f9d9'); hat = cut(c, lambda x, y, r, g, b: (y < .37) & (x < .87) & ~((x > .66) & (y < .275)) & ((b > r + 12) | (r + g + b < 260)))
    return recolor(hat, (62, 36, 140), (176, 142, 255))
def wizard():
    h = wizard_hat(); 
    for x, y, s in ((.5, .42, 34), (.36, .62, 24), (.62, .6, 26)): on(h, fit(src('2b50'), s, s), h.width * x - s / 2, h.height * y - s / 2)
    return h
def chef(): c = cut(src('1f9d1-200d-1f373'), lambda x, y, r, g, b: (y < .2) & (np.abs(r - b) < 60) & (r > 120)); return c.resize((c.width, int(c.height * 1.6)), Image.LANCZOS)
def ears():
    e = cut(src('1f430'), lambda x, y, r, g, b: y < .3); w = blank(e.width + 40, e.height + 26); band = stripe((224, 96, 140), (255, 178, 204), e.width + 40, 44); on(w, band, 0, e.height - 18); return trim(on(w, e, 20, 4))
def stripe(dark, light, w, h, bow=26):
    """A soft padded band, bent a little like it goes round a head."""
    y, x = np.mgrid[0:h + bow, 0:w]; mid = bow * (1 - ((x / w - .5) * 2) ** 2); t = (y - bow + mid) / h; inside = (t >= 0) & (t < 1); l = np.clip(1.15 - np.abs(t - .32) * 1.7, 0, 1)[..., None]
    a = np.zeros((h + bow, w, 4)); a[..., :3] = np.array(dark) * (1 - l) + np.array(light) * l; a[..., 3] = inside * 255; return Image.fromarray(a.astype('uint8'), 'RGBA')
def cuff(dark, light):
    """The knitted cuff of the snowman's hat."""
    return recolor(cut(snowman(), lambda x, y, r, g, b: (y > .155) & (y < .262 - .035 * np.cos((x - .5) * 7)) & (y > .205 - .05 * np.cos((x - .5) * 7)) & (x > .2) & (x < .8)), dark, light)
def headband(): c = stripe((196, 186, 194), (255, 253, 248), 330, 50, 34); return on(c, fit(src('2764-fe0f'), 56, 56), 137, 8)
def hoop(dark, light): return recolor(cut(src('1f3a7'), lambda x, y, r, g, b: (y < .42) & (r > 120)), dark, light)
def earmuffs():
    h = hoop((54, 108, 170), (164, 214, 250)).resize((300, 116), Image.LANCZOS); w = blank(368, 170); on(w, h, 34, 0); puff = fit(recolor(src('1f9f6'), (196, 186, 200), (255, 255, 255)), 110, 110)
    puff = cut(puff, lambda x, y, r, g, b: ((x - .5) ** 2 + (y - .52) ** 2) < .16); on(w, puff, 0, 74); return trim(on(w, puff.transpose(Image.Transpose.FLIP_LEFT_RIGHT), 368 - puff.width, 74))
def heartband():
    h = hoop((186, 40, 84), (255, 140, 172)).resize((300, 104), Image.LANCZOS); w = blank(300, 200); on(w, h, 0, 96); k = fit(src('2764-fe0f'), 104, 104)
    for x in (30, 166): on(w, stripe((186, 40, 84), (255, 140, 172), 14, 60, 0), x + 45, 74); on(w, k, x, 0)
    return trim(w)
def flowers():
    w = blank(400, 150); leaf = fit(src('1f33f'), 74, 74)
    pts = [(200 - 168 * math.cos(math.pi * i / 8), 108 - 66 * math.sin(math.pi * i / 8)) for i in range(9)]
    for x, y in pts: on(w, leaf, max(0, x - 37), max(0, y - 40))
    for i, (x, y) in enumerate(pts): b = fit(src(('1f338', '1f33c', '1f33a')[i % 3]), 62, 62); on(w, b, max(0, x - 31), max(0, y - 31))
    return trim(w)
def party():
    """A striped cone with a pompom."""
    h, w = 300, 230; y, x = np.mgrid[0:h, 0:w]; half = (y / h) * w / 2; u = (x - w / 2) / np.maximum(half, 1); inside = (np.abs(u) < 1) & (y < h - 16 * u ** 2); band = (((y + u * 26) / 44).astype(int)) % 3
    a = np.zeros((h, w, 4)); a[..., :3] = np.array([(72, 150, 236), (255, 214, 84), (240, 92, 130)])[band] * (1.08 - .42 * np.abs(u + .3))[..., None]; a[..., 3] = inside * 255
    c = blank(w, h + 44); on(c, Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA'), 0, 40); return trim(on(c, fit(recolor(src('1f9f6'), (214, 150, 20), (255, 240, 150)), 86, 86), w // 2 - 48, 0))
# name: (how it's made, the size it is on KONO (game/data/konoOutfits: px))
HATS = {'beanie': (beanie, 164, 134), 'witch': (witch_hat, 200, 140), 'wizard': (wizard, 190, 148), 'chef': (chef, 148, 96), 'crown': ('1f451', 124, 96), 'bow': ('1f380', 104, 88), 'gradcap': ('1f393', 180, 136),
        'sunhat': ('1f452', 216, 128), 'bunnyears': (ears, 150, 128), 'earmuffs': (earmuffs, 196, 96), 'heartband': (heartband, 164, 108), 'headband': (headband, 172, 44), 'flowers': (flowers, 200, 72), 'partyhat': (party, 96, 132)}

# --- Petpets: KONO's own painted self, small, each with a touch of what it is.
def petpet(color, extra):
    k = fit(ours(f'kono/colors/{color}/idle.webp'), 236, 236); w = blank(330, 300); on(w, k, (330 - k.width) // 2, 298 - k.height); extra(w); return trim(w)
def crab():
    claw = cut(src('1f980'), lambda x, y, r, g, b: (y < .36) & (x < .44)); claw = fit(recolor(claw, (176, 40, 36), (255, 150, 120)), 96, 96)
    return petpet('dash', lambda w: (on(w, claw, 0, 82), on(w, claw.transpose(Image.Transpose.FLIP_LEFT_RIGHT), 330 - claw.width, 82)))
def sprig(): l = cut(src('1f331'), lambda x, y, r, g, b: y < .66); return petpet('sprout', lambda w: on(w, fit(l, 124, 104), 103, 0))
def nimbus(): c = fit(src('2601-fe0f'), 112, 112); return petpet('puff', lambda w: (on(w, c, 0, 160), on(w, c.transpose(Image.Transpose.FLIP_LEFT_RIGHT), 330 - c.width, 160)))
def glim():
    v = recolor(cut(src('1f98b'), lambda x, y, r, g, b: (x < .47) & (y > .12)), (128, 170, 230), (236, 250, 255)); v = fit(v, 104, 120)
    def add(w):
        base = w.copy(); w.paste((0, 0, 0, 0), (0, 0, 330, 300)); on(w, v, 0, 90); on(w, v.transpose(Image.Transpose.FLIP_LEFT_RIGHT), 330 - v.width, 90); on(w, base, 0, 0)
    return petpet('sage', add)
PETPETS = {'crab': crab, 'sprig': sprig, 'nimbus': nimbus, 'glim': glim}

def sticker(code):
    """Die-cut: the picture with a wide white edge and a soft shadow."""
    p = pixel(src(code), 68, 68, 26, 1); w = blank(80, 80); on(w, p, 6, 5); a = np.asarray(w).copy(); m = a[..., 3] > 0; white = m.copy()
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            if dx * dx + dy * dy <= 18: white |= np.roll(m, (dy, dx), (0, 1))
    out = np.zeros((80, 80, 4), 'uint8'); sh = np.roll(white, 2, 0); out[sh] = (70, 50, 60, 60); out[white] = (255, 253, 248, 255); out[m] = a[m]; return Image.fromarray(out, 'RGBA')

FRIENDS = {'cat': '1f408', 'duck': '1f986', 'bunny': '1f407', 'frog': '1f438', 'hedgehog': '1f994', 'turtle': '1f422', 'owl': '1f989', 'fox': fox}
FINDS = {
    'pebble': '1faa8', 'acorn': acorn, 'leaf': lambda: recolor(src('1f341'), (190, 74, 26), (255, 176, 72)), 'feather': '1fab6', 'shell': '1f41a', 'clover': '1f340', 'pinecone': pinecone, 'seaglass': sea_glass,
    'mushroom': '1f344', 'crystal': lambda: recolor(src('1f48e'), (92, 52, 176), (232, 208, 255)), 'golden-acorn': lambda: acorn(((170, 108, 16), (246, 196, 70)), ((214, 150, 26), (255, 236, 130))),
    'star': '2b50', 'pumpkin': '1f383', 'snowflake': '2744-fe0f', 'candy-heart': '1f496', 'blossom': '1f338', 'diploma': '1f4dc',
    'yarn': '1f9f6', 'felt-fish': '1f41f', 'sailboat': '26f5', 'boot': '1f97e', 'lotus': '1fab7', 'umbrella': '2602-fe0f', 'carrot': '1f955', 'potted-plant': '1fab4',
    'berries': '1fad0', 'firefly-jar': lambda: jar(('2728', .36, .46, 62), ('2b50', .66, .42, 40), ('2b50', .56, .66, 46)), 'compass': '1f9ed', 'castle': '1f3f0',
    'scarf': scarf, 'honey-pot': '1f36f', 'little-book': '1f4d6', 'moon-charm': '1f319'}
PRESENTS = {'kite': '1fa81', 'balloons': balloons, 'teddy': '1f9f8', 'musicbox': lambda: ours('house/music-player.webp'), 'snowglobe': lambda: ours('registered-22.8.6/christmas/snow-globe/afternoon.webp'),
            'basket': '1f9fa', 'sailboat': '26f5', 'telescope': '1f52d'}
GIFTS = {'cushion': '1f496', 'lantern': '1f3ee', 'plushie': plushie, 'bench': lambda: ours('strip/bench-afternoon.webp'), 'wishjar': lambda: jar(('1f31f', .5, .54, 96), ('2b50', .28, .4, 36), ('2b50', .74, .68, 36)),
         'frame': photo, 'arch': arch, 'golden': lambda: recolor(src('1f496'), (196, 124, 14), (255, 240, 140))}
# The little pictures in KONO's card, corner and shops (components/KonoArt.tsx).
ICONS = tuple('1fa99 1f4a4 1f49b 1f62a 1f31f 1f642 1f971 1fae7 1f917 26bd 1f3ae 2705 1f41a 1f381 1f37c 1f9f8 1f392 1f3a7 2b50 1f4da 1f370 1f49e 1f3a8 1f50d 1f606 1f981 2601-fe0f 2728 1f36a 1f4ac 1f331 26a1 1f300 1f361 1f351 1f359 1f353 1f95f 1f371 1f9cb 1f43e 2600-fe0f 1f4b3 270b 1f9fd 1f497 1f44b 1f4c5 1f3c5 1f380 1f3ea 1f3e0 1f9f3'.split())
SNACKS = ('1f359', '1f353', '1f361', '1f36a', '1f95f', '1f351', '1f371', '1f370', '1f9cb')

STICKERS = {'2600-fe0f': '2600-fe0f', '26c4': '26c4', '2744-fe0f': '2744-fe0f', '2b50': '2b50', '1f308': '1f308', '1f331': '1f331', '1f337': '1f337', '1f338': '1f338', '1f339': '1f339', '1f340': '1f340', '1f36a': '1f36a', '1f36b': '1f36b', '1f36c': '1f36c', '1f381': '1f381', '1f383': '1f383', '1f388': '1f388', '1f389': '1f389', '1f393': '1f393', '1f3af': '1f3af', '1f3c6': '1f3c6', '1f423': '1f423', '1f426': '1f426', '1f47b': '1f47b', '1f48c': '1f48c', '1f48e': '1f48e', '1f497': '1f497', '1f49d': '1f49d', '1f4da': '1f4da', '1f4dc': '1f4dc', '1f525': '1f525', '1f987': '1f987', '1f98b': '1f98b', '1f9c1': '1f9c1'}

def find(kind): return kind() if callable(kind) else src(kind)
made = []
def write(folder, name, im, w, h, colors, k=2, pad=1):
    """w x h cells, k art pixels to a cell."""
    save(folder, name, up(pixel(im, w, h, colors, pad), k))
def save(folder, name, out):
    path = f'/garden/{folder}/{name}.webp'; full = os.path.join(ROOT, 'public' + path)
    os.makedirs(os.path.dirname(full), exist_ok=True); out.save(full, lossless=True, method=6); made.append((path, out))
for n, c in FRIENDS.items(): write('friends', n, find(c), 60, 52, 28)
for n, c in FINDS.items(): write('finds', n, find(c), 36, 36, 20)
for n, c in PRESENTS.items(): write('presents', n, find(c), 48, 48, 26)
for n, c in GIFTS.items(): write('gifts', n, find(c), 48, 48, 26)
for n, (c, w, h) in HATS.items(): write('kono/outfits', n, find(c), w // 2, h // 2, 40)
for n, c in PETPETS.items(): write('petpets', n, find(c), 72, 66, 28)
for n, c in STICKERS.items(): save('stickers', n, up(sticker(c), 2))
for c in SNACKS: write('snacks', c, src(c), 36, 36, 20)
write('strip', 'parasol', cut(src('26f1-fe0f'), lambda x, y, r, g, b: (y < .7) & ((r > g + 60) & (g < 120) | (np.minimum(np.minimum(r, g), b) > 150) | ((np.abs(x - (.62 - y * .42)) < .05) & (y > .4)))), 72, 72, 26); write('strip', 'parcel', src('1f381'), 48, 48, 24); write('strip', 'cap', src('1f393'), 60, 60, 24); write('strip', 'butterfly', recolor(src('1f98b'), (128, 62, 84), (255, 206, 110)), 36, 36, 20)

for c in ICONS: write('icons', c.split('-')[0], src(c), 30, 30, 20)

# --- The Lantern Isles (store/lanternIsles.ts): the animals KONO sketches, the neighbors, the boat, what
# KONO picks up, and the lanterns (KONO's own painted post, lit and gone out).
def driftwood():
    im = recolor(src('1fab5'), (112, 88, 72), (226, 206, 178)).rotate(78, expand=True, resample=Image.BICUBIC); return trim(im)
def boat():
    b = cut(src('26f5'), lambda x, y, r, g, b: ~((y > .74) & (b > r + 30))); return trim(b)
def lantern(lit):
    im = ours('strip/lantern-afternoon.webp')
    if lit: return im
    a = np.asarray(im).astype(float).copy(); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; glass = (x > w * .66) & (y > h * .2) & (y < h * .56) & (a[..., 0] > 120)
    l = a[..., :3].mean(-1, keepdims=True); a[..., :3] = np.where(glass[..., None], l * .42 + np.array([18, 22, 34]), a[..., :3]); return Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')
def star_crack():
    im = Image.new('RGBA', (22, 14), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = (96, 58, 40, 255)
    for q in ((1, 7, 20, 7), (5, 1, 16, 12), (16, 1, 5, 12), (11, 0, 11, 13)): d.line(q, fill=c)
    d.rectangle((9, 6, 12, 8), fill=(54, 30, 24, 255)); return im
CRITTERS = {'crab': '1f980', 'lobster': '1f99e', 'octopus': '1f419', 'jellyfish': '1fabc', 'puffer': '1f421', 'reef-fish': '1f420', 'seal': '1f9ad', 'flamingo': '1f9a9',
            'ladybug': '1f41e', 'chipmunk': '1f43f-fe0f', 'snail': '1f40c', 'caterpillar': '1f41b', 'deer': '1f98c', 'badger': '1f9a1', 'bat': '1f987', 'beetle': '1fab2',
            'hare': '1f407', 'cardinal': '1f426', 'reindeer': lambda: recolor(src('1f98c'), (74, 66, 72), (226, 220, 220)), 'raven': '1f426-200d-2b1b', 'swan': '1f9a2', 'goose': '1fabf', 'mouse': '1f401',
            'winter-moth': lambda: recolor(src('1f98b'), (110, 96, 104), (240, 230, 214))}
NEIGHBORS = {'otter': '1f9a6', 'beaver': '1f9ab', 'penguin': '1f427'}
MATERIALS = {'wood': driftwood, 'shell': '1f41a', 'fern': '1f33f', 'mushroom': '1f344', 'pinecone': pinecone, 'ice': '1f9ca'}
for n, c in {**CRITTERS, **NEIGHBORS}.items(): write('isles', n, find(c), 60, 54, 28)
for n, c in MATERIALS.items(): write('isles', 'm-' + n, find(c), 30, 30, 20)
for n, c in {'page': '1f4dc', 'journal': '1f4d6', 'pencil': '270f-fe0f', 'map': '1f5fa-fe0f'}.items(): write('isles', n, src(c), 32, 32, 20)
write('isles', 'boat', boat(), 64, 60, 28); save('isles', 'dig', up(star_crack(), 2))
for n, lit in (('lantern-lit', True), ('lantern-out', False)): save('isles', n, up(lantern(lit), 2))

allow = os.path.join(ROOT, 'tools/public-allowlist.json'); listed = json.load(open(allow))
listed += [p for p, _ in made if p not in listed]
open(allow, 'w').write('[\n' + ',\n'.join(' ' + json.dumps(p) for p in listed) + '\n]\n')
print(len(made), 'pictures')
if '--preview' in sys.argv:
    S = Image.new('RGBA', (14 * 124, (len(made) + 13) // 14 * 112), (168, 196, 92, 255))
    for i, (_, im) in enumerate(made): S.alpha_composite(im, (i % 14 * 124 + 2, i // 14 * 112 + 4))
    S.convert('RGB').save(sys.argv[sys.argv.index('--preview') + 1])
