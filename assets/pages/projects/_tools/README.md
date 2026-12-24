Optional step after adding project logos or screenshots: `python3 -I assets/pages/projects/_tools/make-images.py`
makes the small WebP copies in `../img/` and rewrites `../img-manifest.js` (needs PyYAML and Pillow). Without it the
Projects page still shows a new picture, loaded from its path in `_data/index/projects.yml`.
