# App icon licence

The app icons in this directory are own work of this project, created for StarControl. They contain no third-party assets and are used under no third-party licence.

| File | Role |
| --- | --- |
| `icon.svg` | master of the `any` icon: rounded backdrop with transparent corners, 2 x 2 tile cluster |
| `icon-maskable.svg` | master of the `maskable` icon: full-bleed background, cluster inside the central 80 % safe circle |
| `icon-192.png` | `icon.svg` rasterised at 192 x 192 px |
| `icon-512.png` | `icon.svg` rasterised at 512 x 512 px |
| `icon-maskable-512.png` | `icon-maskable.svg` rasterised at 512 x 512 px |

Palette: `#1a232d` page, `#26313d` contour lines, `#0e141b` tile, `#4db8ff` cyan accent, `#00e6b0` nominal green, `#fac848` caution amber.

Regenerate the PNG files from the SVG masters with `node scripts/generate-app-icons.mjs` from the repository root, after the one-time `npx playwright install chromium` described in the README. The PNGs are committed; the build does not rasterise them.
