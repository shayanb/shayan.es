#!/usr/bin/env python3
"""Draws the link-preview pictures (1200 x 630) that _data/seo.yml points to.

Each page's entry in _data/seo.yml has a "card": kicker, title, line and, if you like, a list of
"stickers" (file names from assets/lid/img, without .webp). This script draws one picture per entry
into assets/og/: the dark grey lid of the homepage, a paper label with the words, and the stickers.

Run it from the repository root after changing a card's words or adding a page:

    python3 assets/og/_tools/make_og.py            # every page
    python3 assets/og/_tools/make_og.py /about/    # only this page

Needs: pip install pillow pyyaml fonttools brotli   (fonttools and brotli unpack the site's .woff2 fonts)
Jekyll ignores this folder (its name starts with "_"), so the script is not published.
"""
import io, os, random, sys
import yaml
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
W, H = 1200, 630
PAPER, INK, HOT, TAPE = (247, 243, 232), (21, 18, 14), (240, 57, 43), (16, 16, 16)
LID_TOP, LID_BOTTOM = (72, 73, 78), (44, 45, 49)


def font_bytes(rel):
    """A .woff2 from the site, unpacked to plain TrueType bytes that Pillow can read."""
    f = TTFont(os.path.join(ROOT, rel)); f.flavor = None
    out = io.BytesIO(); f.save(out); return out.getvalue()


BRIC = font_bytes('assets/lid/fonts/bricolage-grotesque-latin-standard-normal.woff2')
MONO = font_bytes('assets/lid/fonts/dm-mono-latin-500-normal.woff2')


def bric(size, weight):
    f = ImageFont.truetype(io.BytesIO(BRIC), size)
    f.set_variation_by_axes([min(96, max(12, size)), weight, 100])
    return f


def mono(size):
    return ImageFont.truetype(io.BytesIO(MONO), size)


def shadowed(layer, blur=14, offset=(0, 10), alpha=150):
    """The layer with a soft drop shadow under it, on a canvas with room for the blur."""
    pad = blur * 3
    canvas = Image.new('RGBA', (layer.width + pad * 2, layer.height + pad * 2), (0, 0, 0, 0))
    sh = Image.new('RGBA', layer.size, (0, 0, 0, 255)); sh.putalpha(layer.getchannel('A').point(lambda a: a * alpha // 255))
    canvas.alpha_composite(sh, (pad + offset[0], pad + offset[1]))
    canvas = canvas.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(layer, (pad, pad))
    return canvas, pad


def place(base, layer, x, y, angle=0, **shadow):
    """Paste a layer with its shadow, rotated, so that its top-left corner sits near (x, y)."""
    canvas, pad = shadowed(layer, **shadow)
    if angle:
        canvas = canvas.rotate(angle, resample=Image.BICUBIC, expand=True)
    dx = (canvas.width - layer.width) // 2; dy = (canvas.height - layer.height) // 2
    base.alpha_composite(canvas, (int(x - dx), int(y - dy)))


def tape(text, size=22, bg=TAPE, fg=(244, 241, 234)):
    """A strip of label tape, as on the site's menus."""
    f = mono(size); text = text.upper(); track = size * 0.16
    w = sum(f.getlength(c) + track for c in text) - track
    padx, pady = int(size * 0.8), int(size * 0.62)
    im = Image.new('RGBA', (int(w) + padx * 2, size + pady * 2), bg + (255,))
    d = ImageDraw.Draw(im)
    for yy in range(im.height):  # the gloss of embossed tape
        t = yy / im.height
        a = int(46 * max(0, 1 - t / .45)) if t < .45 else 0
        b = int(70 * max(0, (t - .55) / .45))
        d.line([(0, yy), (im.width, yy)], fill=(255, 255, 255, a) if a else (0, 0, 0, b))
    im2 = Image.new('RGBA', im.size, bg + (255,)); im2.alpha_composite(im)
    d = ImageDraw.Draw(im2); x = padx
    for c in text:
        d.text((x, pady - size * 0.08), c, font=f, fill=fg); x += f.getlength(c) + track
    return im2


def wrap(text, font, width):
    lines, cur = [], ''
    for word in text.split():
        trial = (cur + ' ' + word).strip()
        if font.getlength(trial) <= width or not cur: cur = trial
        else: lines.append(cur); cur = word
    if cur: lines.append(cur)
    return lines


def paper_label(title, line, width, max_height=376):
    """The cream label with the page's words on it. The title shrinks until the label fits."""
    pad = 40; inner = width - pad * 2
    lf = bric(30, 420); ll = wrap(line, lf, inner)[:2] if line else []; lh = 40; gap = 30
    for size in (92, 84, 76, 68, 62, 56, 50, 46):
        tf = bric(size, 800); tl = wrap(title, tf, inner); th = int(size * 1.04)
        height = pad + th * len(tl) + (gap + lh * len(ll) if ll else 0) + pad - 4
        if len(tl) <= 3 and all(tf.getlength(l) <= inner for l in tl) and height <= max_height: break
    im = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, width - 1, height - 1], radius=7, fill=PAPER + (255,))
    d.rounded_rectangle([0, 0, width - 1, 9], radius=7, fill=HOT + (255,)); d.rectangle([0, 6, width - 1, 9], fill=HOT + (255,))
    y = pad - int(size * 0.10)
    for l in tl:
        d.text((pad, y), l, font=tf, fill=INK); y += th
    if ll:
        y += gap
        for l in ll:
            d.text((pad, y), l, font=lf, fill=(21, 18, 14, 205)); y += lh
    return im


def lid(seed):
    """The bead-blasted dark grey lid."""
    rnd = random.Random(seed)
    grad = Image.new('RGB', (1, H))
    for y in range(H):
        t = y / (H - 1); grad.putpixel((0, y), tuple(int(a + (b - a) * t) for a, b in zip(LID_TOP, LID_BOTTOM)))
    base = grad.resize((W, H)).convert('RGBA')
    noise = Image.effect_noise((W, H), 14).convert('L')
    grain = Image.merge('RGBA', (noise, noise, noise, Image.new('L', (W, H), 18)))
    base = Image.alpha_composite(base, grain)
    sheen = Image.new('L', (W, H), 0); ImageDraw.Draw(sheen).ellipse([-200, -420, 900, 260], fill=70)
    sheen = sheen.filter(ImageFilter.GaussianBlur(140))
    base = Image.alpha_composite(base, Image.merge('RGBA', (Image.new('L', (W, H), 255),) * 3 + (sheen,)))
    return base, rnd


def sticker(name, box):
    im = Image.open(os.path.join(ROOT, 'assets/lid/img', name + '.webp')).convert('RGBA')
    im.thumbnail((box, box), Image.LANCZOS)
    return im


# Where up to four stickers go on the right of the card: (centre x, centre y, size, tilt).
SPOTS = {
    1: [(960, 330, 360, -6)],
    2: [(900, 235, 300, -8), (1030, 440, 250, 7)],
    3: [(880, 215, 270, -8), (1065, 330, 220, 9), (900, 465, 215, 5)],
    4: [(860, 200, 240, -8), (1060, 215, 215, 7), (890, 450, 215, 6), (1075, 440, 200, -5)],
}


def draw(url, entry):
    card = entry.get('card') or {}
    out = entry.get('image')
    if not card or not out: return None
    base, rnd = lid(url)
    names = (card.get('stickers') or [])[:4]
    for name, (cx, cy, box, tilt) in zip(names, SPOTS.get(len(names), [])):
        s = sticker(name, box); tilt += rnd.uniform(-2, 2)
        place(base, s, cx - s.width / 2, cy - s.height / 2, angle=tilt, blur=12, offset=(0, 9), alpha=140)
    label_w = 640 if names else 900
    label = paper_label(card.get('title', ''), card.get('line', ''), label_w)
    top = 134 + max(0, (388 - label.height) // 2)
    place(base, label, 64, top, angle=1.6, blur=18, offset=(0, 14), alpha=150)
    place(base, tape('Shayan Eskandari', 22), 56, 52, angle=1.5, blur=6, offset=(0, 4), alpha=130)
    k = tape(card.get('kicker', ''), 22, bg=HOT)
    place(base, k, 56 + 330, 58, angle=-1.2, blur=6, offset=(0, 4), alpha=130)
    address = 'shayan.es' + ('' if url == '/' else url.rstrip('/'))
    place(base, tape(address, 20), 60, H - 88, angle=-1, blur=6, offset=(0, 4), alpha=130)
    path = os.path.join(ROOT, out.lstrip('/'))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    base.convert('RGB').save(path, quality=88, optimize=True, progressive=True)
    return path


def main():
    seo = yaml.safe_load(open(os.path.join(ROOT, '_data/seo.yml'), encoding='utf-8'))
    only = set(sys.argv[1:])
    for url, entry in seo['pages'].items():
        if only and url not in only: continue
        path = draw(url, entry)
        if path: print(f'{url:12s} -> {os.path.relpath(path, ROOT)}  {os.path.getsize(path) // 1024} KB')


if __name__ == '__main__':
    main()
