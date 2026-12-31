# About page pictures

The About page takes one photograph apart into printed plates. The photograph is the `portrait:` path in
`_data/index/about.yml`. Its small copy (`img/portrait.webp`) and the four plates cut from it
(`img/plate-*.webp`) are listed in `img-manifest.js`.

A new photograph works at once: change `portrait:` and the page shows that file, uncut. To cut its plates,
run this from the site folder (needs numpy and Pillow), then commit `img/` and `img-manifest.js`:

    python3 -I assets/pages/about/_tools/make-images.py --images

Without `--images` the script only rewrites `img-manifest.js` from what is in `img/`.
