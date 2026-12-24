Small copies of the company logos for the Experience page. Optional: a logo without a small copy is loaded from its own path in `careers.yml`.

To rerun after adding a logo: `python3 assets/pages/experience/_tools/make-images.py` (needs PyYAML and Pillow). It makes the missing copies in `../img/` and rewrites `../img-manifest.js`. Jekyll does not publish this folder.
