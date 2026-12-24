# Podcasts page tools

To give new episode pictures a small copy and refresh `img-manifest.js`, run from the root of the site repo:
`python3 assets/pages/podcasts/_tools/make-thumbnails.py` (needs PyYAML and Pillow; add `--force` to remake every copy).

This is optional. A new episode in `_data/index/podcasts.yml` shows on the page at once; until this is run its
picture loads from the path given in the YAML.
