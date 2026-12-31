Small copies of the country flags for the Talks page. Optional: a flag without a small copy is loaded from the site's own `/img/flags/<CODE>.png`.

To rerun after using a new country code in `lectures.yml`: `python3 assets/pages/talks/_tools/make-images.py` (needs PyYAML and Pillow). It makes the missing copies in `../img/flags/` and rewrites `../img-manifest.js`. Jekyll does not publish this folder.
