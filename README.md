# jingrongguan.github.io

Source of my personal website, https://jingrongguan.github.io.

- `src/build.py` writes every page into `site/` (Python 3.13 with Pillow, used to read photo sizes).
- `site/assets/` holds the hand-made parts: styles, scripts (including the animation on the paper page), fonts and photos.
- `inputs/` holds the portrait, icons, doodles and CV that the build copies into the site.
- `review/check.cjs` checks the built site in Chrome; `review/sim/` holds the simulations behind the plots on the paper page.

On every push to `main`, the workflow in `.github/workflows/pages.yml` builds the site and publishes it with GitHub Pages.

To preview locally: `python3 src/build.py`, then open `site/index.html`.
