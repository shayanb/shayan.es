# Writes ../img-manifest.js for the About page, and with --images also rebuilds the portrait's
# optimised copy and the four printed "plates" cut from it (see README.md here).
#
#   python3 -I make-images.py [--images] [--repo <site folder>] [--img <folder to write pictures to>] [--manifest <file>]
#
# Without --images it only lists what is in ../img against the portrait path in _data/index/about.yml,
# and needs nothing but Python. With --images it needs numpy and Pillow.
import sys, os, re, json

here = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
def opt(name, default=None):
    return argv[argv.index(name) + 1] if name in argv and argv.index(name) + 1 < len(argv) else default

repo = os.path.abspath(opt('--repo', os.path.join(here, '..', '..', '..', '..')))
img = os.path.abspath(opt('--img', os.path.join(here, '..', 'img')))
manifest = os.path.abspath(opt('--manifest', os.path.join(here, '..', 'img-manifest.js')))

# the portrait path: the top-level "portrait:" line of the About YAML
portrait = ''
with open(os.path.join(repo, '_data', 'index', 'about.yml'), encoding='utf-8') as f:
    for line in f:
        m = re.match(r'''^portrait:\s*["']?([^"'#\s]+)''', line)
        if m: portrait = m.group(1)
if not portrait.startswith('/'):
    sys.exit('about.yml has no "portrait: /img/..." line; nothing to do')

KINDS = ('tone', 'dots', 'lines', 'contour')

if '--images' in argv:
    import numpy as np
    from PIL import Image, ImageFilter, ImageOps
    src = Image.open(os.path.join(repo, portrait.lstrip('/'))).convert('RGB')
    W = 720; H = round(W * src.height / src.width)
    big = src.resize((W * 2, H * 2), Image.LANCZOS)
    os.makedirs(img, exist_ok=True)
    src.resize((W, H), Image.LANCZOS).save(os.path.join(img, 'portrait.webp'), 'WEBP', quality=84, method=6)

    g = ImageOps.autocontrast(big.convert('L'), cutoff=1)
    dark = 1 - np.asarray(g, dtype=np.float32) / 255          # 0 paper .. 1 ink
    hh, ww = dark.shape

    def save(alpha, name, q=80):
        a = Image.fromarray(np.clip(alpha * 255, 0, 255).astype('uint8'), 'L').resize((W, H), Image.LANCZOS)
        rgba = Image.merge('RGBA', (Image.new('L', (W, H), 0),) * 3 + (a,))
        p = os.path.join(img, name + '.webp'); rgba.save(p, 'WEBP', quality=q, method=6, exact=False)
        print(name, os.path.getsize(p))

    # 1 tone: a continuous single-ink print
    save(dark ** 1.15, 'plate-tone')

    # 2 dots: a 45 degree halftone screen
    yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
    cell = 13.0
    u = (xx + yy) / np.sqrt(2) / cell; v = (xx - yy) / np.sqrt(2) / cell
    du = u - np.round(u); dv = v - np.round(v)
    dist = np.sqrt(du * du + dv * dv)                          # 0 at dot centre .. .707
    soft = np.asarray(g.filter(ImageFilter.GaussianBlur(5)), dtype=np.float32) / 255
    rad = np.sqrt(np.clip(1 - soft, 0, 1)) * 0.62
    save(np.clip((rad - dist) * cell * 0.9, 0, 1), 'plate-dots', 82)

    # 3 lines: an engraver's line screen, thicker where darker
    period = 11.0
    tri = np.abs(((yy + xx * 0.18) / period) % 1 - 0.5) * 2     # 0 at line centre .. 1
    save(np.clip((np.clip(1 - soft, 0, 1) * 0.95 - tri) * period * 0.5, 0, 1), 'plate-lines', 82)

    # 4 contour: level lines, like a survey map of the face
    sm = g.filter(ImageFilter.GaussianBlur(7))
    lv = np.asarray(sm, dtype=np.float32) / 255
    steps = np.floor(lv * 9)
    e = np.zeros_like(lv)
    e[1:, :] = np.maximum(e[1:, :], (steps[1:, :] != steps[:-1, :]))
    e[:, 1:] = np.maximum(e[:, 1:], (steps[:, 1:] != steps[:, :-1]))
    ed = Image.fromarray((e * 255).astype('uint8'), 'L').filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    save(np.asarray(ed, dtype=np.float32) / 255 * 1.4, 'plate-contour', 82)

entry = {}
if os.path.exists(os.path.join(img, 'portrait.webp')): entry['src'] = 'portrait.webp'
entry['plates'] = [k for k in KINDS if os.path.exists(os.path.join(img, 'plate-' + k + '.webp'))]
with open(manifest, 'w', encoding='utf-8') as f:
    f.write('// Made by _tools/make-images.py. The portrait path in _data/index/about.yml -> its optimised copy and the\n'
            '// printed plates cut from it, all in img/. A path that is not listed here is used as it is, without plates.\n'
            'window.ABOUT_IMG = ' + json.dumps({portrait: entry}, indent=1, ensure_ascii=False) + ';\n')
print(os.path.basename(manifest) + ':', portrait, '->', entry)
