# Makes the small copies of the company logos and the list the page looks them up in.
# Usage, from anywhere:  python3 assets/pages/experience/_tools/make-images.py
# Needs PyYAML and Pillow. Optional: the page works without it, a logo that has no small copy is loaded
# from its own path in the YAML.
#
# For every `logo:` in _data/index/careers.yml it makes img/<name>.webp (or copies an .svg) if that file is
# not there yet, then rewrites img-manifest.js (YAML path -> file in img/). A copy that already exists is
# never touched; delete it first to have it made again.
import json, os, re, shutil
import yaml
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.dirname(HERE)                                  # assets/pages/experience
ROOT = os.path.normpath(os.path.join(PAGE, '..', '..', '..'))  # the repo
IMG = os.path.join(PAGE, 'img')
MAX_W, MAX_H, QUALITY = 400, 200, 80                          # the plate shows a logo 44px high

def small_name(path):
    base, ext = os.path.splitext(os.path.basename(path))
    return re.sub(r'-logo$', '', base).replace('.', '-') + ('.svg' if ext.lower() == '.svg' else '.webp')

with open(os.path.join(ROOT, '_data', 'index', 'careers.yml'), encoding='utf-8') as f:
    careers = yaml.safe_load(f) or []

manifest = {}
for c in careers:
    path = str(c.get('logo') or '').strip() if isinstance(c, dict) else ''
    if not path.startswith('/'):
        continue                                              # no logo, or one on another site
    name, src = small_name(path), os.path.join(ROOT, path.lstrip('/'))
    dst = os.path.join(IMG, name)
    if not os.path.exists(dst):
        if not os.path.exists(src):
            print('missing in the repo, skipped:', path); continue
        if name.endswith('.svg'):
            shutil.copyfile(src, dst)
        else:
            im = Image.open(src)
            im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
            s = min(1, MAX_W / im.width, MAX_H / im.height)
            if s < 1: im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
            im.save(dst, 'WEBP', quality=QUALITY, method=6)
        print('made', os.path.relpath(dst, ROOT))
    manifest[path] = name

with open(os.path.join(PAGE, 'img-manifest.js'), 'w', encoding='utf-8') as f:
    f.write('// Made by _tools/make-images.py: logo path in careers.yml -> small copy in img/. A path that is not\n')
    f.write('// listed here is loaded from the site as it is, so this file never has to be up to date.\n')
    f.write('window.IMG_MANIFEST = ' + json.dumps(manifest, ensure_ascii=False, indent=1) + ';\n')
print('img-manifest.js:', len(manifest), 'logos')
