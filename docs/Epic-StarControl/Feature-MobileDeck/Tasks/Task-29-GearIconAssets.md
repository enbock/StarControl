# Task 29 — Gear state art assets, licence notices and site copy

## Dependencies

Task 28

## Size

S

## Progress

- [ ] Not started

## Goal

Bring the two CIG landing-gear glyphs into the repository byte-identical with their licence notice and provenance, add the Apache-2.0 text and attribution for the settings button's Material glyph, and copy the icons and notice into the served site.

## Files to create / change

- `src/Application/Deck/View/Icons/icon_common_landing_gear.svg` (new, byte-identical copy)
- `src/Application/Deck/View/Icons/icon_common_landing_gear_down.svg` (new, byte-identical copy)
- `src/Application/Deck/View/Icons/LICENSE.md` (new)
- `LICENSES/Apache-2.0.txt` (new)
- `.gitattributes` (new)
- `webpack.config.js` (two more `site` CopyPlugin patterns)
- `README.md` (`## Assets` section)

## Implementation instructions

### The two icons

Copy from `cig-oss/sc-stardeck-plugin` at commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661` (raw URL `https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/6-flight/<file>`):

| source path (under `tools/sc-icons/6-flight/`) | destination | size | git blob SHA |
| --- | --- | --- | --- |
| `v_toggle_landing_system__icon_common_landing_gear.svg` | `src/Application/Deck/View/Icons/icon_common_landing_gear.svg` | 772 B | `2169de15fdfd9b4dd515e7a1ed9765030aba94c7` |
| `v_deploy_landing_system__icon_common_landing_gear_down.svg` | `src/Application/Deck/View/Icons/icon_common_landing_gear_down.svg` | 722 B | `febb67a115017e35587744a6f0ebba836d9fc8dd` |

- Byte-identical: keep the CRLF line ends, the XML declaration and the Adobe Illustrator comment; do not reformat, minify or re-export the files. Both are 64 x 64 with white fills.
- These are the only landing-gear glyphs in the set (223 icons), which is why the four states are composed in CSS in Task 31.

### `.gitattributes`

- New file with `src/Application/Deck/View/Icons/*.svg -text` (one rule; nothing else changes). The repository runs `core.autocrlf=true`; without the rule a commit would store the files with LF and the blobs would no longer equal the upstream blobs.
- Verify with `git check-attr text src/Application/Deck/View/Icons/icon_common_landing_gear.svg` -> `text: unset`, and after `git add` with `git hash-object --no-filters` -> the two blob SHAs above. (The developer stages the files; the no-filters hash is the check.)

### `src/Application/Deck/View/Icons/LICENSE.md`

A markdown notice with three parts:

1. **Star Citizen icons** - the CIG Assets permission text verbatim from the reference repository's `LICENSES/LicenseRef-CIG-Assets.txt` ("Copyright (c) Cloud Imperium Games. All rights reserved. ... free, non-exclusive, worldwide, revocable permission ... 1. You keep this notice with the files. 2. You do not distribute the files on their own, as an asset pack, or as part of merchandise or physical products. ... 6. You do not sell, rent, or charge for access ... contact legal@cloudimperiumgames.com ...").
2. **Provenance** - a table naming, per file, the repository `cig-oss/sc-stardeck-plugin`, the commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`, the source path, the blob SHA and "unmodified copy".
3. **Settings gear glyph** - the settings button's glyph in `src/Application/Deck/View/SettingsButtonView.ts` (`GEAR_PATH`) is the Material Design "settings" icon, Copyright Google LLC, Apache License 2.0 (`LICENSES/Apache-2.0.txt`). This closes the open attribution item (Task 5 Minor 2) without touching the settings button.

### `LICENSES/Apache-2.0.txt`

- The full Apache License, Version 2.0 text (`http://www.apache.org/licenses/LICENSE-2.0.txt`), repository root `LICENSES/` directory.

### `webpack.config.js`

- In the `site` configuration's CopyPlugin patterns add (keeping the two existing patterns):
  - `{ from: path.resolve(viewDirectory, 'Icons/*.svg'), to: 'icons/[name][ext]' }`
  - `{ from: path.resolve(viewDirectory, 'Icons/LICENSE.md'), to: 'icons/LICENSE.md' }`
- The copied files land in `dist/site/icons/`; the CSS in Task 31 references them at `/icons/<file>.svg`.

### `README.md`

- Add a short `## Assets` section (before `## Test`): the landing-gear icons under `src/Application/Deck/View/Icons/` come from `cig-oss/sc-stardeck-plugin` under the CIG Assets permission (non-commercial Star Citizen use; notice in `src/Application/Deck/View/Icons/LICENSE.md`, shipped as `/icons/LICENSE.md`); the settings button glyph is Material Design's "settings" icon (Apache-2.0, `LICENSES/Apache-2.0.txt`); StarControl is an unofficial fan project, not affiliated with or endorsed by Cloud Imperium Games.

## Constraints

- No change under `src/` beyond the two asset files and `LICENSE.md`; no CSS, plugin, test or server change.
- No new dependency; no image pipeline (no sharp, no svgo, no asset modules).
- Do not reformat the SVGs.

## Verification

- `npm run build` green; `dist/site/icons/icon_common_landing_gear.svg` (772 B), `dist/site/icons/icon_common_landing_gear_down.svg` (722 B) and `dist/site/icons/LICENSE.md` exist.
- Byte identity: the built copies and the sources equal the upstream blobs (`git hash-object --no-filters` -> `2169de15...` and `febb67a1...`); `git check-attr text` says `unset` for both SVGs.
- `npm test` and `npm run test:functional` unchanged (the existing suites do not reference the icons).
- Manual probe: with the demo server running, `GET http://127.0.0.1:8429/icons/icon_common_landing_gear.svg` answers 200 with `Content-Type: image/svg+xml`.
