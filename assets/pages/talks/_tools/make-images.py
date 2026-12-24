# Makes the small copies of the country flags and the list the page looks them up in.
# Usage, from anywhere:  python3 assets/pages/talks/_tools/make-images.py
# Needs PyYAML and Pillow. Optional: the page works without it, a flag that has no small copy is loaded
# from the site's own /img/flags/<CODE>.png.
#
# For every `flag:` code in _data/index/lectures.yml it makes img/flags/<CODE>.webp from /img/flags/<CODE>.png
# if that file is not there yet, then rewrites img-manifest.js (site image path -> file in img/). A copy that
# already exists is never touched; delete it first to have it made again.
import json, os, re
import yaml
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.dirname(HERE)                                  # assets/pages/talks
ROOT = os.path.normpath(os.path.join(PAGE, '..', '..', '..'))  # the repo
OUT = os.path.join(PAGE, 'img', 'flags')

with open(os.path.join(ROOT, '_data', 'index', 'lectures.yml'), encoding='utf-8') as f:
    lectures = yaml.safe_load(f) or []

codes = []
for l in lectures:
    code = re.sub(r'\s+', ' ', str(l.get('flag') or '')).strip().upper() if isinstance(l, dict) else ''
    if re.fullmatch(r'[A-Z]{2}', code) and code not in codes:
        codes.append(code)

os.makedirs(OUT, exist_ok=True)
manifest = {}
for code in sorted(codes):
    path, dst = f'/img/flags/{code}.png', os.path.join(OUT, code + '.webp')
    if not os.path.exists(dst):
        src = os.path.join(ROOT, path.lstrip('/'))
        if not os.path.exists(src):
            print('missing in the repo, skipped:', path); continue
        Image.open(src).convert('RGBA').save(dst, 'WEBP', lossless=True, method=6)
        print('made', os.path.relpath(dst, ROOT))
    manifest[path] = f'flags/{code}.webp'

with open(os.path.join(PAGE, 'img-manifest.js'), 'w', encoding='utf-8') as f:
    f.write('// Made by _tools/make-images.py: flag image on the site -> small copy in img/. A flag that is not\n')
    f.write('// listed here is loaded from the site as it is, so this file never has to be up to date.\n')
    f.write('window.IMG_MANIFEST = ' + json.dumps(manifest, ensure_ascii=False, indent=1) + ';\n')
print('img-manifest.js:', len(manifest), 'flags')
