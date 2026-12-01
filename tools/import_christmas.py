"""Imports the Christmas art pack (December to Valentine's week, the island's winter look):

- the island, one painted picture per time of day (christmas-sanctuary-<phase>.png, 1448 x 1086, drawn on
  the regular island's footprint) -> public/garden/terrace-23.0/christmas/<phase>.webp + -poster.webp,
  and src/game/data/christmasIsland.ts: where the night picture's string lights and windows are (so the
  island can make them twinkle) and where its snow globe is (so it can snow inside);
- KONO's house in the Christmas room (christmas-home-<phase>.png) -> public/garden/house/room-christmas-<phase>.webp;
- the decorations (Decorate › Christmas), each already cut out and painted for the four times of day
  (<phase>/christmas-<name>-<phase>.png) -> public/garden/registered-22.8.6/christmas/<id>/<phase>.webp,
  and KONO's house furniture painted the same way -> public/garden/house/<id>-<phase>.webp,
  and src/game/data/christmasDecor.ts; the snow globe's snowfall (animation/snow-globe-snowfall.png, 4 x 3
  frames over the globe's whole square picture) becomes one row of frames cropped like the globe;
- a holiday bookshelf for KONO's house, cut out of its white background -> public/garden/house/holiday-bookshelf.webp.

Lists every picture in tools/public-allowlist.json.
Run: python3 -I tools/import_christmas.py PACK_DIR [PACK_DIR ...] --bookshelf FILE [--preview FILE]
(each source picture is looked up by name in the pack folders.)
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from import_season_decor import cut_out  # noqa: E402  (the same white-background cut-out as the season packs)

PHASES = ['morning', 'afternoon', 'evening', 'night']
ISLAND_OUT = os.path.join(ROOT, 'public', 'garden', 'terrace-23.0', 'christmas')
HOUSE_OUT = os.path.join(ROOT, 'public', 'garden', 'house')
DECOR_OUT = os.path.join(ROOT, 'public', 'garden', 'registered-22.8.6', 'christmas')
ALLOWLIST = os.path.join(ROOT, 'tools', 'public-allowlist.json')
SIZE = (1448, 1086)
MAX_SIDE = 640
# Decorate › Christmas: id, label, source name, and its width on the 1448-wide island ('tree' fits like the trees).
DECOR = [
    ('tree-outdoor', 'Snowy Christmas Tree', 'tree-outdoor', 'tree'),
    ('tree-indoor', 'Potted Christmas Tree', 'tree-indoor', 150),
    ('snowman', 'Snowman', 'snowman', 120),
    ('snow-globe', 'Snow Globe', 'snow-globe', 140),
    ('gifts', 'Gift Pile', 'gifts', 130),
    ('wreath', 'Wreath', 'wreath', 120),
    ('lights', 'String Lights', 'lights', 150),
    ('candy-cane-lantern', 'Candy Cane Lantern', 'candy-cane-lantern', 80),
    ('gift-sleigh', 'Gift Sleigh', 'gift-sleigh', 190),
    ('workshop-cabin', 'North Pole Workshop', 'north-pole-workshop', 'home'),
    ('snowy-bench', 'Snowy Bench', 'snowy-bench', 120),
    ('peppermint-stone', 'Peppermint Stepping Stone', 'candy-cane-stepping-stone', 90, 'path'),
    ('candy-cane-paver', 'Candy Cane Paver', 'candy-cane-striped-paver', 120, 'path'),
]
# KONO's house: furniture painted for each time of day -> public/garden/house/<id>-<phase>.webp.
HOUSE_FURNITURE = [('cocoa-hutch', 'cocoa-hutch'), ('quilt-rocker', 'quilt-rocker'), ('stocking-hearth', 'stocking-hearth'), ('evergreen-garland', 'evergreen-garland'), ('gingerbread-house', 'gingerbread-house')]


def find(dirs, name):
    for d in dirs:
        for base, _, files in os.walk(d):
            if name in files:
                return os.path.join(base, name)
    raise SystemExit('missing ' + name)


def island(dirs, written):
    os.makedirs(ISLAND_OUT, exist_ok=True)
    for name in os.listdir(ISLAND_OUT):
        os.remove(os.path.join(ISLAND_OUT, name))
    pics = {}
    for phase in PHASES:
        img = Image.open(find(dirs, 'christmas-sanctuary-%s.png' % phase)).convert('RGB')
        if img.size != SIZE:
            raise SystemExit('island %s is %s, not %s' % (phase, img.size, SIZE))
        pics[phase] = img
        img.save(os.path.join(ISLAND_OUT, phase + '.webp'), 'WEBP', quality=86, method=6)
        img.resize((SIZE[0] // 2, SIZE[1] // 2), Image.LANCZOS).save(os.path.join(ISLAND_OUT, phase + '-poster.webp'), 'WEBP', quality=70, method=6)
        written += ['/garden/terrace-23.0/christmas/%s%s.webp' % (phase, s) for s in ('', '-poster')]
    return pics


def lights(night):
    """The night picture's warm lights: string-light bulbs (small) and lit windows (bigger), as 0..1 points."""
    a = np.asarray(night).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    warm = (r > 205) & (g > 150) & (b < 170) & (r - b > 70)
    H, W = warm.shape
    cell = 10
    seen = []
    for y0 in range(0, H, cell):
        for x0 in range(0, W, cell):
            m = warm[y0:y0 + cell, x0:x0 + cell]
            n = int(m.sum())
            if n < 3:
                continue
            ys, xs = np.nonzero(m)
            seen.append((n, x0 + xs.mean(), y0 + ys.mean()))
    # Merge neighbours into one light each.
    seen.sort(reverse=True)
    out = []
    for n, x, y in seen:
        for o in out:
            if (o['px'] - x) ** 2 + (o['py'] - y) ** 2 < 18 ** 2:
                o['n'] += n
                break
        else:
            out.append({'px': x, 'py': y, 'n': n})
    out = [o for o in out if o['n'] >= 6][:70]
    return [{'kind': 'lamp' if o['n'] > 60 else 'light', 'x': round(o['px'] / W, 4), 'y': round(o['py'] / H, 4), 'r': 0.022 if o['n'] > 60 else 0.009} for o in out]


def globe(_morning):
    """The island's snow globe: its glass dome, measured on the pictures (the same spot in all four): the
    center and size, 0..1 over the map's width and height."""
    return {'x': round(1209 / SIZE[0], 4), 'y': round(489 / SIZE[1], 4), 'w': round(150 / SIZE[0], 4), 'h': round(132 / SIZE[1], 4)}


def room(dirs, written):
    for phase in PHASES:
        img = Image.open(find(dirs, 'christmas-home-%s.png' % phase)).convert('RGB')
        if img.size != SIZE:
            raise SystemExit('room %s is %s, not %s' % (phase, img.size, SIZE))
        img.save(os.path.join(HOUSE_OUT, 'room-christmas-%s.webp' % phase), 'WEBP', quality=84, method=6)
        written.append('/garden/house/room-christmas-%s.webp' % phase)


def phased_crop(pics, pad=6):
    """One crop for every phase (the union of what's painted), so the pictures line up when the light changes."""
    box = None
    for p in pics:
        b = p.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    return (max(0, box[0] - pad), max(0, box[1] - pad), min(pics[0].width, box[2] + pad), min(pics[0].height, box[3] + pad))


def furniture(dirs, written):
    for id_, src in HOUSE_FURNITURE:
        pics = [Image.open(find(dirs, 'christmas-%s-%s.png' % (src, phase))).convert('RGBA') for phase in PHASES]
        box = phased_crop(pics)
        for phase, p in zip(PHASES, pics):
            img = p.crop(box)
            img.thumbnail((512, 512), Image.LANCZOS)
            img.save(os.path.join(HOUSE_OUT, '%s-%s.webp' % (id_, phase)), 'WEBP', quality=88, method=6)
            written.append('/garden/house/%s-%s.webp' % (id_, phase))


def decor(dirs, written):
    os.makedirs(DECOR_OUT, exist_ok=True)
    items = []
    for id_, label, src, size, *kind in DECOR:
        pics = [Image.open(find(dirs, 'christmas-%s-%s.png' % (src, phase))).convert('RGBA') for phase in PHASES]
        box = phased_crop(pics)
        cw, ch = box[2] - box[0], box[3] - box[1]
        scale = min(1.0, MAX_SIDE / max(cw, ch))
        w, h = round(cw * scale), round(ch * scale)
        os.makedirs(os.path.join(DECOR_OUT, id_), exist_ok=True)
        for phase, p in zip(PHASES, pics):
            p.crop(box).resize((w, h), Image.LANCZOS).save(os.path.join(DECOR_OUT, id_, phase + '.webp'), 'WEBP', quality=88, method=6)
            written.append('/garden/registered-22.8.6/christmas/%s/%s.webp' % (id_, phase))
        alpha = np.asarray(pics[1].crop(box).getchannel('A')) > 128
        rows = np.nonzero(alpha.any(1))[0]
        item = {'id': id_, 'label': label, 'width': w, 'height': h, 'contentWidth': w, 'contentHeight': h, 'anchorY': round(float(rows.max() + 1) / ch, 4), 'size': size}
        if kind:
            item['path'] = True  # lies flat on the ground, under everything else, like the paths
        if id_ == 'snow-globe':
            item['snowfall'] = snowfall(dirs, box, w, h, written)
        items.append(item)
    return items


def snowfall(dirs, box, w, h, written):
    """The snowfall frames (drawn over the globe's whole square picture), cropped like the globe and laid
    out in one row, so the page can step through them."""
    sheet = Image.open(find(dirs, 'snow-globe-snowfall.png')).convert('RGBA')
    meta = json.load(open(find(dirs, 'snow-globe-snowfall.json')))
    fw, fh, cols, count = meta['frameWidth'], meta['frameHeight'], meta['columns'], meta['frameCount']
    full = 1024
    k = fw / full
    crop = tuple(round(v * k) for v in box)
    frames = []
    for i in range(count):
        x, y = (i % cols) * fw, (i // cols) * fh
        f = sheet.crop((x, y, x + fw, y + fh)).crop(crop).resize((w // 2, h // 2), Image.LANCZOS)
        frames.append(f)
    row = Image.new('RGBA', (frames[0].width * count, frames[0].height), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        row.paste(f, (i * f.width, 0))
    row.save(os.path.join(DECOR_OUT, 'snow-globe', 'snowfall.webp'), 'WEBP', quality=90, method=6)
    written.append('/garden/registered-22.8.6/christmas/snow-globe/snowfall.webp')
    return {'frames': count, 'fps': meta.get('framesPerSecond', 10)}


def bookshelf(path, written):
    rgb = np.asarray(Image.open(path).convert('RGB'))
    color, alpha = cut_out(rgb)
    img = Image.fromarray((np.concatenate([color, alpha[..., None]], -1) * 255).astype(np.uint8), 'RGBA')
    img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox())
    img.thumbnail((512, 512), Image.LANCZOS)
    img.save(os.path.join(HOUSE_OUT, 'holiday-bookshelf.webp'), 'WEBP', quality=88, method=6)
    written.append('/garden/house/holiday-bookshelf.webp')
    return img


def main():
    args = sys.argv[1:]
    shelf = args[args.index('--bookshelf') + 1] if '--bookshelf' in args else None
    preview = args[args.index('--preview') + 1] if '--preview' in args else None
    dirs = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] not in ('--bookshelf', '--preview'))]
    written = []
    pics = island(dirs, written)
    glows, dome = lights(pics['night']), globe(pics['morning'])
    room(dirs, written)
    items = decor(dirs, written)
    furniture(dirs, written)
    shelf_img = bookshelf(shelf, written) if shelf else None
    with open(os.path.join(ROOT, 'src', 'game', 'data', 'christmasIsland.ts'), 'w') as f:
        f.write('// Generated by tools/import_christmas.py; do not edit by hand.\n')
        f.write('/** The Christmas island (December 1 to February 14): where its string lights and lit windows are, and its\n'
                ' * snow globe (center x, y and size w, h), all 0..1 across the island map. */\n')
        f.write('export const CHRISTMAS_ISLAND=' + json.dumps({'glows': glows, 'globe': dome}, separators=(',', ':')) + ' as const\n')
    with open(os.path.join(ROOT, 'src', 'game', 'data', 'christmasDecor.ts'), 'w') as f:
        f.write('// Generated by tools/import_christmas.py; do not edit by hand.\n')
        f.write("/** Decorate › Christmas. width/height are the picture in px; anchorY where it meets the ground; size is 'tree'\n"
                " * or 'home' (fitted like those) or its width on the 1448-wide island. The snow globe has its snowfall: a row of\n"
                ' * `frames` pictures the size of half the globe picture, played at `fps`. */\n')
        f.write("export type ChristmasDecor={id:string;label:string;width:number;height:number;contentWidth:number;contentHeight:number;anchorY:number;size:'tree'|'home'|number;path?:boolean;snowfall?:{frames:number;fps:number}}\n")
        f.write('export const CHRISTMAS_DECOR:ChristmasDecor[]=' + json.dumps(items, separators=(',', ':')) + '\n')
        f.write('export const christmasDecorTexturePath=(id:string,phase:string):string=>`/garden/registered-22.8.6/christmas/${id}/${phase}.webp`\n')
        f.write("export const CHRISTMAS_SNOWFALL_SRC='/garden/registered-22.8.6/christmas/snow-globe/snowfall.webp'\n")
    with open(ALLOWLIST) as f:
        files = json.load(f)
    files = [p for p in files if not (p.startswith('/garden/terrace-23.0/christmas/') or p.startswith('/garden/registered-22.8.6/christmas/') or p.startswith('/garden/house/room-christmas-') or p == '/garden/house/holiday-bookshelf.webp' or any(p.startswith('/garden/house/%s-' % f) for f, _ in HOUSE_FURNITURE))]
    files += written
    with open(ALLOWLIST, 'w') as f:
        json.dump(files, f, indent=1)
        f.write('\n')
    print(len(glows), 'lights;', 'globe', dome)
    if preview:
        img = pics['night'].copy()
        d = ImageDraw.Draw(img)
        for g in glows:
            x, y, r = g['x'] * SIZE[0], g['y'] * SIZE[1], g['r'] * SIZE[0]
            d.ellipse((x - r, y - r, x + r, y + r), outline=(0, 255, 0) if g['kind'] == 'light' else (255, 0, 255), width=2)
        gx, gy, gw, gh = dome['x'] * SIZE[0], dome['y'] * SIZE[1], dome['w'] * SIZE[0], dome['h'] * SIZE[1]
        d.rectangle((gx - gw / 2, gy - gh / 2, gx + gw / 2, gy + gh / 2), outline=(255, 0, 0), width=3)
        img.save(preview)
        if shelf_img:
            shelf_img.save(os.path.splitext(preview)[0] + '-shelf.png')


if __name__ == '__main__':
    main()
