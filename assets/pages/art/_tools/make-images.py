# Makes the small WebP copies of the Art page's pictures, and the list the page finds them in.
#
#   python3 assets/pages/art/_tools/make-images.py            makes the copies that are missing, rewrites img-manifest.js
#   python3 assets/pages/art/_tools/make-images.py --force    makes every copy again
#
# Needs PyYAML and Pillow. Reads _data/index/art.yml. For every path under image/images it writes two copies next
# to the page's code: /img/art/stickers/Foo-01.jpeg -> assets/pages/art/img/stickers-foo-01.webp (the closer look)
# and stickers-foo-01-s.webp (the wall). img-manifest.js then lists, per YAML path, the two file names and the size.
# The page works without this step: a picture that is not in the list is shown from its YAML path as it is.
import sys, os, re, json
import yaml
from PIL import Image, ImageOps

here = os.path.dirname(os.path.abspath(__file__))
page = os.path.normpath(os.path.join(here, '..'))                  # assets/pages/art
repo = os.path.normpath(os.path.join(page, '..', '..', '..'))      # the site's root
force = '--force' in sys.argv

art = yaml.safe_load(open(os.path.join(repo, '_data', 'index', 'art.yml'), encoding='utf-8')) or {}

def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s).lower()).strip('-')

def first_frame(path):
    im = Image.open(path)
    try: im.seek(0)
    except Exception: pass
    return ImageOps.exif_transpose(im)

paths = []
for items in art.values():
    if not isinstance(items, list): continue
    for it in items:
        if not isinstance(it, dict): continue
        srcs = it.get('images') or it.get('image') or []
        if isinstance(srcs, str): srcs = [srcs]
        for s in srcs:
            s = str(s or '').strip()
            if s and s not in paths: paths.append(s)

os.makedirs(os.path.join(page, 'img'), exist_ok=True)
manifest, made, left = {}, 0, []
for src in paths:
    name = slug(re.sub(r'\.[A-Za-z0-9]+$', '', re.sub(r'^/?(img/)?(art/)?', '', src)))
    small, large = name + '-s.webp', name + '.webp'
    fs, fl = os.path.join(page, 'img', small), os.path.join(page, 'img', large)
    orig = os.path.join(repo, src.lstrip('/'))
    if (force or not (os.path.exists(fs) and os.path.exists(fl))) and os.path.exists(orig) and not re.match(r'https?://', src):
        im = first_frame(orig).convert('RGB')
        for f, mw, mh, q in ((fs, 560, 620, 74), (fl, 1100, 1300, 76)):
            c = im.copy(); c.thumbnail((mw, mh), Image.LANCZOS)
            c.save(f, 'WEBP', quality=q, method=6)
        made += 1
    if os.path.exists(fs) and os.path.exists(fl):
        w, h = first_frame(fl).size
        manifest[src] = {'s': small, 'l': large, 'w': w, 'h': h}
    else:
        left.append(src)

lines = ',\n'.join(' ' + json.dumps(k, ensure_ascii=False) + ': ' + json.dumps(v, ensure_ascii=False) for k, v in manifest.items())
open(os.path.join(page, 'img-manifest.js'), 'w', encoding='utf-8').write(
    '// Made by _tools/make-images.py from _data/index/art.yml. Do not edit by hand.\n'
    '// YAML image path -> its small (s) and large (l) WebP copy in img/, and the size of the large one.\n'
    'window.ART_IMG = {\n' + lines + '\n};\n')
print('pictures in art.yml', len(paths), '| copies made now', made, '| listed', len(manifest), '| without a copy', len(left))
for s in left: print('  no copy (the page uses the picture itself):', s)
