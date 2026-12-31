# Apps page tools

The Apps page reads `_data/index/apps.yml` in the browser; adding an app there is all it needs.

`make-images.py` is an optional extra step after adding pictures. From the root of the site run
`python3 -I assets/pages/apps/_tools/make-images.py` (Python 3 with PyYAML and Pillow): it makes the small WebP
copies in `../img/` and rewrites `../img-manifest.js`. Add `--force` to remake copies that already exist.
Jekyll does not publish this folder (its name starts with an underscore).
