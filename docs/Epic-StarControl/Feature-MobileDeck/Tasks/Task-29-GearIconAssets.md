# Task 29 — Gear state art assets, licence notices and site copy

## Dependencies

Task 28

## Size

S

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed). No change under `src/` beyond the two icon files and `LICENSE.md`; no CSS, plugin, test, server or dependency change.

### Files

- `src/Application/Deck/View/Icons/icon_common_landing_gear.svg` (new, 772 B, CRLF, 9 lines) - byte-identical copy of `tools/sc-icons/6-flight/v_toggle_landing_system__icon_common_landing_gear.svg` at commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`; `git hash-object --no-filters` -> `2169de15fdfd9b4dd515e7a1ed9765030aba94c7`. XML declaration, Illustrator comment and the 64 x 64 `#FFFFFF` fills untouched.
- `src/Application/Deck/View/Icons/icon_common_landing_gear_down.svg` (new, 722 B, CRLF, 9 lines) - byte-identical copy of `tools/sc-icons/6-flight/v_deploy_landing_system__icon_common_landing_gear_down.svg`; blob `febb67a115017e35587744a6f0ebba836d9fc8dd`.
- `src/Application/Deck/View/Icons/LICENSE.md` (new, 3050 B) with the three parts:
  1. the CIG Assets notice reproduced verbatim from `LICENSES/LicenseRef-CIG-Assets.txt` of `cig-oss/sc-stardeck-plugin` at the pinned commit, in a fenced `text` block (the extracted block equals the upstream file byte for byte, 1425 B, LF) under a lead-in that names the source file;
  2. the provenance table: file, repository, commit, source path, git blob SHA and `unmodified copy` per file, plus the `.gitattributes` note;
  3. the settings gear glyph attribution: `GEAR_PATH` in `src/Application/Deck/View/SettingsButtonView.ts` is the Material Design "settings" icon, Copyright Google LLC, Apache License 2.0, `LICENSES/Apache-2.0.txt`.
- `LICENSES/Apache-2.0.txt` (new, 11358 B, 202 lines, LF) - the full Apache License 2.0 text from `https://www.apache.org/licenses/LICENSE-2.0.txt` (SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`).
- `.gitattributes` (new) - the single rule `src/Application/Deck/View/Icons/*.svg -text`.
- `webpack.config.js` - the `site` CopyPlugin patterns gain the two icon patterns after the two existing ones.
- `README.md` - `## Assets` section between `## Game telemetry` and `## Test`: the landing-gear icons under `src/Application/Deck/View/Icons/` from `cig-oss/sc-stardeck-plugin` under the CIG Assets permission for non-commercial Star Citizen use (notice in `src/Application/Deck/View/Icons/LICENSE.md`, shipped as `/icons/LICENSE.md`); the settings button glyph is Material Design's "settings" icon (Apache-2.0, `LICENSES/Apache-2.0.txt`); StarControl is an unofficial fan project, not affiliated with or endorsed by Cloud Imperium Games.

### Deviations and decisions

- **SVG CopyPlugin pattern**: the literal `{ from: path.resolve(viewDirectory, 'Icons/*.svg'), to: 'icons/[name][ext]' }` fails on Windows because `path.resolve` produces backslashes and copy-webpack-plugin's glob lookup does not accept them: `ERROR in unable to locate 'C:\Users\endre\Projects\StarControl\src\Application\Deck\View\Icons\*.svg' glob`. The pattern is therefore `{ context: path.resolve(viewDirectory, 'Icons'), from: '*.svg', to: 'icons/[name][ext]' }`; the destination `icons/[name][ext]` and the `Icons/LICENSE.md` -> `icons/LICENSE.md` pattern are as specified. Both SVGs land in `dist/site/icons/` byte-identical.
- **Verbatim notice**: the fenced block is the complete `LicenseRef-CIG-Assets.txt`, including its sentence about that repository's own `LICENSE` (StarControl has no `LICENSE` file); the lead-in names the source file and commit so the quotation stays exact and diffable rather than silently shortened.
- **No git staging**: `git add` was not run (the Project Owner commits). The byte identity is verified on the working tree with `git check-attr`, `git hash-object --no-filters` and `git hash-object` (filters on) - the `.gitattributes` rule is already effective for the working tree.

### Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, webpack 5.114.5, copy-webpack-plugin 14.0.0)

- `git check-attr text src/Application/Deck/View/Icons/icon_common_landing_gear.svg` -> `text: unset`; `..._down.svg` -> `text: unset`; `Icons/LICENSE.md` -> `text: unspecified`.
- `git hash-object --no-filters` -> `2169de15fdfd9b4dd515e7a1ed9765030aba94c7` and `febb67a115017e35587744a6f0ebba836d9fc8dd`; the same two SHAs with filters on (before `.gitattributes`: `3b20ec5f...` and `b5620afa...`, so the rule is what keeps the blobs).
- `npm run build` green. `dist/site/`: `icons/icon_common_landing_gear.svg` 772 B, `icons/icon_common_landing_gear_down.svg` 722 B, `icons/LICENSE.md` 3050 B; `git hash-object --no-filters` of the two built SVGs -> the upstream blob SHAs; SHA-256 of the built copies equals the sources; `deck.css` 4447 B and `deck.js` 17277 B unchanged.
- `npm run typecheck` exit 0; `npm test` 324/324; `npm run test:functional` (includes `build` and `build:harness`) 141 passed / 4 skipped, 33.8 s.
- Manual probe with the demo server (`STARCONTROL_DEMO=1`, `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8437`, stopped afterwards): `GET /icons/icon_common_landing_gear.svg` -> 200, `Content-Type: image/svg+xml`, 772 B; `GET /icons/icon_common_landing_gear_down.svg` -> 200, `image/svg+xml`, 722 B; `GET /icons/LICENSE.md` -> 200, 3050 B (`application/octet-stream`, the existing `FileWebAssets` map has no `.md` entry); `GET /icons/missing.svg` -> 404.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `5516d43` — modified `webpack.config.js` (+2 CopyPlugin patterns), `README.md` (`## Assets`), `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 29 checkbox), `docs/.../Tasks/Task-29-GearIconAssets.md` (Progress + Implementation Notes), `.agent/MEMORY.md` (log); new `.gitattributes`, `LICENSES/Apache-2.0.txt`, `src/Application/Deck/View/Icons/{icon_common_landing_gear.svg,icon_common_landing_gear_down.svg,LICENSE.md}`. No other file touched; `package.json`, `src/` code, CSS, tests and server unchanged.
- Verification (re-run independently, 2026-12-29, Node v24.15.0):
  - `npm run typecheck` exit 0; `npm test` 324 pass / 0 fail; `npm run build` green (`dist/site/icons/`: 772 B, 722 B, 3050 B; `deck.css` 4447 B, `deck.js` 17277 B unchanged); `npm run test:functional` 141 passed / 4 skipped (33.3 s); `npm audit` 0 vulnerabilities.
  - Byte identity against the upstream pinned commit (fetched `raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3...`): both SVGs equal the downloaded upstream files byte for byte (SHA-256 `78b8266a...` / `bc7df3b8...`, 9 CRLF lines each); `git hash-object --no-filters` and `git hash-object` (filters on) both give `2169de15fdfd9b4dd515e7a1ed9765030aba94c7` and `febb67a115017e35587744a6f0ebba836d9fc8dd`; `git check-attr text` -> `text: unset` for both; the built copies in `dist/site/icons/` equal the sources (SHA-256) and hash to the same upstream blobs.
  - `.gitattributes`: 44 B, LF-terminated, the single rule `src/Application/Deck/View/Icons/*.svg -text`. Reproduced in a throw-away repo with `core.autocrlf=true`: filtered hash without `-text` = `3b20ec5f...`, with `-text` = `2169de15...` (confirms the rule is what preserves the blob).
  - `LICENSE.md`: the fenced block equals upstream `LICENSES/LicenseRef-CIG-Assets.txt` byte for byte (1425 B, LF, SHA-256 `23143a8d...`); provenance table names repo, commit, source path, blob SHA and "unmodified copy" per file; settings-glyph section names `GEAR_PATH` in `SettingsButtonView.ts` (verified it is the Material "settings" path, 24 x 24 viewBox), Copyright Google LLC, Apache-2.0, `LICENSES/Apache-2.0.txt`.
  - `LICENSES/Apache-2.0.txt`: 11358 B, 202 LF lines, SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30` = `https://www.apache.org/licenses/LICENSE-2.0.txt` downloaded now.
  - Demo-server probe (`STARCONTROL_DEMO=1`, `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8437`, stopped afterwards): `/icons/icon_common_landing_gear.svg` -> 200 `image/svg+xml` 772 B; `..._down.svg` -> 200 `image/svg+xml` 722 B; `/icons/LICENSE.md` -> 200 `application/octet-stream` 3050 B; `/icons/missing.svg` -> 404.
  - Gemini consultation: none needed — no architecture question and no unclear severity arose in this task.

### Architecture
- Compliant. The change adds static view assets under `src/Application/Deck/View/Icons/` (View layer owns its assets; no layer, dependency-direction or Core-interface rule touched), project-level legal text in `LICENSES/`, one root `.gitattributes` rule and two CopyPlugin entries in the existing composition/build configuration. No `Task`-class, UseCase/Service contract, Core import or server behaviour involved; `package.json` and `node_modules` unchanged. The documented CopyPlugin deviation (`{ context: path.resolve(viewDirectory, 'Icons'), from: '*.svg', to: 'icons/[name][ext]' }` instead of the task snippet's `{ from: path.resolve(viewDirectory, 'Icons/*.svg'), ... }`) is justified (Windows backslash glob; copy-webpack-plugin `unable to locate ... glob`), keeps the destination and output byte-identical, and matches the Feature's Technical Design wording ("copies `Icons/*.svg` to `icons/[name][ext]`"). No Technical Design flaw to escalate to the technical-architect.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Best practices / licence notice delivery | `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts:7-16, 80-82`; probe of `/icons/LICENSE.md` | `CONTENT_TYPES` has no `.md` entry, so the shipped notice `/icons/LICENSE.md` is served as `application/octet-stream`; browsers download it instead of rendering it. Out of Task 29's change surface ("no server change") and recorded in the Implementation Notes. | Follow-up (Task 33 hygiene or the next server-touching task): map `.md` to `text/markdown; charset=utf-8` in `FileWebAssets` with a unit test, or serve the notice as `.txt`. |
| 2 | Nit | Documentation clarity | `src/Application/Deck/View/Icons/LICENSE.md:5-12, 33` | The verbatim upstream notice talks about "this directory", a `LICENSE` file and `TRADEMARKS.md` of the reference repository; StarControl has none of those, so a reader may look for them here. The developer's decision to keep the quote exact and name the source in the lead-in is recorded. | Optionally add one unquoted clarifying sentence after the fenced block ("the `LICENSE` and `TRADEMARKS.md` references belong to `cig-oss/sc-stardeck-plugin`"). |
| 3 | Nit | Documentation consistency | `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-29-GearIconAssets.md:63` | The instruction snippet still shows the literal `path.resolve(viewDirectory, 'Icons/*.svg')` pattern that fails on Windows; the working form is only described under Implementation Notes -> Deviations. | When the docs are next touched, update the snippet to the `context`/`from: '*.svg'` form so the instruction and the code agree. |

### Risks
- The blobs stay upstream-identical only as long as the `.gitattributes` rule is committed together with the SVGs; if a future change rewrites `.gitattributes` or forces `core.autocrlf=input`, the stored blobs change. Likelihood low (rule is in the same commit set); impact low (SVGs still work, provenance SHA no longer matches). Reduce by keeping the provenance blob SHAs pinned in `LICENSE.md` and re-checking them in Task 34/Story 6 if assets are ever touched.
- Legal exposure stays bounded by the CIG permission: the icons are shipped only with the notice and in a non-commercial Star Citizen companion, both stated in README and `LICENSE.md`. No code-level risk found.

### Recommended actions
- No action required before commit; release the working tree as is (including `.gitattributes` and the new files in the same commit as the `webpack.config.js`/README changes).
- Track Minor 1 (`.md` content type for `/icons/LICENSE.md`) as a follow-up for the next server-touching task.
- The two Nits are optional clean-ups.

### Open questions
- None blocking the verdict.
