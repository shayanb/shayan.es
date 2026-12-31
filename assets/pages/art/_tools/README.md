# Art page tools

Not published by Jekyll (the folder name starts with an underscore).

`make-images.py` makes the small WebP copies of the pictures named in `_data/index/art.yml` and rewrites
`../img-manifest.js`. Run it from the site's root after adding pictures (optional: the page shows a new
picture from its YAML path until then):

    python3 assets/pages/art/_tools/make-images.py

It needs PyYAML and Pillow (`pip install pyyaml pillow`). `--force` makes every copy again.
