# Task-63 — Project licence (MIT) and CIG assets notice

Contract version: n/a (repository housekeeping; no application contract changes)

## Objective

Give the repository a project licence and a root notice for the CIG icon assets:

1. `LICENSE` at the repository root: the standard MIT licence with `Copyright (c) 2026 Ende Bock <dev@itbock.de>` and a scope note that the MIT licence covers StarControl's own source code and documentation only and does not cover the third-party materials (the Star Citizen icons, the vendored telemetry proto files, the Saira Condensed fonts, the Material Design glyphs), each with a pointer.
2. `LICENSE-CIG-ASSETS.md` at the repository root: the CIG Assets permission notice reproduced verbatim, the covered files, the provenance pointer to `src/Application/Deck/View/Icons/LICENSE.md`, the use note, the trademark/unofficial statement and the pointers to the other notices.
3. README: a short `## Licence` section pointing to `LICENSE` and the carve-outs / `LICENSE-CIG-ASSETS.md`.
4. `package.json`: `"license": "MIT"`.

No code, test, build or server change; the root files are repository-only (not copied into `dist/site`).

## Dependencies

- No open dependency. Implement after MobileDeck Task 62 is committed: Task 62 edits `README.md` (the `## Assets` sentence) in the same working tree; this task inserts a new `## Licence` section before `## Assets` and leaves the existing `## Assets` paragraphs untouched.
- Existing files this task refers to (unchanged): `src/Application/Deck/View/Icons/LICENSE.md` (verbatim notice block + provenance table, shipped as `/icons/LICENSE.md`), `proto/README.md` (proto licence note), `src/Application/Deck/View/Fonts/OFL.txt` (SIL OFL 1.1), `LICENSES/Apache-2.0.txt` (Material glyphs), `README.md` (`## Assets`, line 100 unofficial sentence).
- Files this task must not touch: `src/Application/Deck/View/Icons/**` (including `Icons/LICENSE.md`), `proto/**`, `LICENSES/**`, `src/**`, `test/**`, `webpack.config.js`, `.gitattributes`.

## Size

S — two new root Markdown files, one README section and one `package.json` field; no code or test change.

## Implementation Instructions

### Files to create / change (target ownership)

- create `LICENSE`
- create `LICENSE-CIG-ASSETS.md`
- modify `README.md` (insert a new `## Licence` section immediately before `## Assets`)
- modify `package.json` (add `"license": "MIT"`)

### `LICENSE` (exact content)

```text
MIT License

Copyright (c) 2026 Ende Bock <dev@itbock.de>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Scope: this licence covers StarControl's own source code and documentation only.
It does not cover the third-party materials included in this repository (the Star
Citizen icons, the vendored telemetry proto files, the Saira Condensed fonts and
the Material Design glyphs); those keep their own terms, see LICENSE-CIG-ASSETS.md
and the Licence section of README.md.
```

The MIT grant and disclaimer text is the standard wording unchanged; the `Scope:` paragraph is one short note (not a bullet list, so automated licence detection still recognises the MIT text; the itemised carve-outs live in the README `## Licence` section and in `LICENSE-CIG-ASSETS.md`). LF line endings, one trailing newline.

### `LICENSE-CIG-ASSETS.md` (exact content)

Structure and wording (Markdown, LF, one trailing newline). The quoted notice between the ` ```text ` fences is copied verbatim from the block in `src/Application/Deck/View/Icons/LICENSE.md` (the same text as `LICENSES/LicenseRef-CIG-Assets.txt` of `cig-oss/sc-stardeck-plugin` @ `a78d89f3fde474a4255421a9e4e1cbbc2064b661`) — byte-identical, do not retype or reflow it:

````markdown
# CIG assets notice

StarControl includes Star Citizen user interface icons taken unmodified from the repository `cig-oss/sc-stardeck-plugin` (commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`). Cloud Imperium Games grants the following permission for these files; the notice is reproduced verbatim from `LICENSES/LicenseRef-CIG-Assets.txt` of that repository:

```text
<the verbatim notice block from src/Application/Deck/View/Icons/LICENSE.md, unchanged>
```

## What the notice covers

- The Star Citizen icons listed in `src/Application/Deck/View/Icons/LICENSE.md` (today the landing-gear, operator-mode, fuel, missile, quantum-travel, landing-request, docking-request and unlock-all-ports icons under `src/Application/Deck/View/Icons/`). Each of them is an unmodified copy of the upstream file at the commit above; that file lists the source path and the Git blob SHA of every one. The server ships these icons as `/icons/*.svg` and the same notice with the provenance table as `/icons/LICENSE.md`.
- The quoted notice comes from the upstream repository: its "this directory" is the upstream icon directory (here `src/Application/Deck/View/Icons/`), and its "LICENSE" is the licence of `cig-oss/sc-stardeck-plugin`, not a licence of StarControl.

The permission covers only the icon files listed in `src/Application/Deck/View/Icons/LICENSE.md`. The rest of StarControl is not covered by it: the project's own code and documentation are under the MIT License (`LICENSE`), and the other third-party materials keep their own terms (see Other notices).

## Use in this project

StarControl is a non-commercial fan project: a phone-sized control deck that displays telemetry data from Star Citizen and sends ship input to the game. The icons are included only as part of this software; they are not distributed on their own, as an asset pack, or as merchandise, and no feature is charged or behind a paywall. Use of the icons follows the Star Citizen Terms of Service and the CIG Fan Content Policy.

## Trademarks

The permission covers copyright only and grants no rights to Cloud Imperium Games trademarks. Star Citizen, Roberts Space Industries, Cloud Imperium and related names and logos are trademarks of Cloud Imperium Games. StarControl is an unofficial fan project; it is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

## Other notices

- Material Design icons (`settings`, `fullscreen`, `fullscreen_exit`): Apache License 2.0, `LICENSES/Apache-2.0.txt`.
- Saira Condensed (Light 300, Bold 700): SIL Open Font License 1.1, `src/Application/Deck/View/Fonts/OFL.txt` (shipped as `/fonts/OFL.txt`).
- Vendored telemetry protocol files in `proto/`: property of Cloud Imperium Games, used under the Star Citizen developer terms for a non-commercial player tool, see `proto/README.md`.
- The contour background `src/Application/Deck/View/Assets/contour.svg`, the app icons in `src/Application/Deck/View/AppIcons/` and the rest of StarControl's own code and documentation: MIT, `LICENSE`.
````

### `README.md`

Insert the following section immediately before `## Assets` (leave the `## Assets` paragraphs, including the current icon list and the line 100 unofficial sentence, untouched):

```markdown
## Licence

StarControl's own source code and documentation are released under the MIT License (`LICENSE`). The third-party materials included in the repository are not covered by it and stay under their own terms: the Star Citizen icons under `src/Application/Deck/View/Icons/` (CIG Assets permission, notice and provenance in `LICENSE-CIG-ASSETS.md`), the vendored telemetry proto files under `proto/` (see `proto/README.md`), the Saira Condensed fonts (`src/Application/Deck/View/Fonts/OFL.txt`) and the Material Design glyphs (`LICENSES/Apache-2.0.txt`).
```

### `package.json`

Add `"license": "MIT",` directly after `"private": true,` in the top-level metadata. No other field (no `author`, `repository`, `contributors`).

### Why MIT and these carve-outs (decision record)

- The Star Citizen Developer Terms state "You own your additions and may keep their source private": they forbid sublicensing RSI materials or imposing conflicting restrictions on them, not licensing our own additions. Comparable Star Citizen telemetry tools are MIT licensed (`voidput/sc-telemetry`, `bradqui/starglance`).
- MIT is compatible with the Apache-2.0 (Material glyphs) and SIL OFL 1.1 (Saira Condensed) parts; those keep their own notices and files.
- CIG's non-commercial / free-use terms stay attached to the CIG files themselves (icons under the CIG Assets permission, protos under the developer terms); no CIG material is relicensed under MIT and the scope note says so.
- Rejected: no licence at all (keeps the code all-rights-reserved and ambiguous), Apache-2.0 for the project (heavier, adds a patent clause the project does not need, no benefit here), a public-domain / CC0 dedication (no patent or attribution clarity), a licence text that tries to restrict the CIG files (would conflict with their own permission).
- `src/Application/Deck/View/AppIcons/LICENSE.md` stays unchanged: its own-work statement ("own work of this project ... used under no third-party licence") stays true and the MIT licence in `LICENSE` covers that own work; `src/Application/Deck/View/Icons/LICENSE.md` and its verbatim notice block stay unchanged (the root file is an additional notice, not a replacement).
- Gemini release review (2026-12-31, same session `https://gemini.google.com/app/e37ac042a8008ed7`): "Yes - build it this way" (MIT for own code and documentation with explicit carve-outs; repo-only root files, `/icons/LICENSE.md` and `dist/site` untouched; Task 63 sequenced after Task 62 so `## Licence` lands above Task 62's updated `## Assets`). Catches taken in: the `LICENSE` scope note is one short paragraph naming the four categories instead of a bulleted list (a long itemised scope paragraph can push GitHub/SPDX licence detection below the MIT badge; the itemised breakdown lives in the README `## Licence` section and in `LICENSE-CIG-ASSETS.md`); `LICENSE-CIG-ASSETS.md` names the covered files as the icons listed in `src/Application/Deck/View/Icons/LICENSE.md` (not everything under the folder) so a future non-CIG icon cannot be misattributed; the notice block in `Icons/LICENSE.md` is LF (verified: 0 CRLF, 61 lines), so the byte-identical extraction needs no normalisation; `node -p` equality check instead of assignment; snapshot `dist/site` before and after `npm run build:site`; AppIcons licence checked and left unchanged; follow-up noted: if StarControl is ever distributed under changed or commercial terms, re-check the then-current CIG Fan Content Policy and Developer Terms.

## Verification

Run from the repository root after MobileDeck Task 62 is committed:

1. `git status --short` -> only `LICENSE` and `LICENSE-CIG-ASSETS.md` added, `README.md` and `package.json` modified (plus whatever unrelated uncommitted files already exist).
2. `git diff --check` -> no whitespace errors; `(Get-Content LICENSE -Raw).Contains("`r")` -> `False` and `(Get-Content LICENSE-CIG-ASSETS.md -Raw).Contains("`r")` -> `False` (LF, trailing newline; the quoted notice's line breaks are LF like `src/Application/Deck/View/Icons/LICENSE.md`).
3. The verbatim notice in `LICENSE-CIG-ASSETS.md` equals the block in `src/Application/Deck/View/Icons/LICENSE.md`: a quick script extracts the text between the ` ```text ` and closing ` ``` ` fences in both files and compares them (`python` or `node -e` one-liner) -> identical.
4. `node -p "JSON.parse(require('node:fs').readFileSync('package.json','utf8')).license === 'MIT'"` -> `true`; `npm run typecheck` clean; `npm test` green (no code change).
5. `Select-String -Path README.md -Pattern '^## Licence'` -> one match directly above `## Assets`; every path named in `LICENSE`, `LICENSE-CIG-ASSETS.md` and the README section exists (`LICENSE`, `LICENSE-CIG-ASSETS.md`, `proto/README.md`, `LICENSES/Apache-2.0.txt`, `src/Application/Deck/View/Fonts/OFL.txt`, `src/Application/Deck/View/Icons/LICENSE.md`).
6. Snapshot `dist/site` before and after `npm run build:site` (for example `Get-ChildItem dist/site -Recurse -File | Sort-Object FullName | ForEach-Object { $_.FullName + ' ' + (Get-FileHash $_.FullName -Algorithm SHA256).Hash }` saved to a temp file twice and compared) -> identical; no `LICENSE` / `LICENSE-CIG-ASSETS.md` copied (the CopyPlugin globs only cover `Icons/*.svg`, `Icons/LICENSE.md`, `AppIcons/*`, `Fonts/*`, `Assets/*`); `/icons/LICENSE.md` still ships from the Icons folder.
7. `npx playwright test test/functional/deck-look-acceptance.spec.ts test/functional/pwa-acceptance.spec.ts` -> green (the shipped `/icons/LICENSE.md`, `/fonts/OFL.txt` and `/app-icons/LICENSE.md` routes are untouched).

## Definition of Done

- [ ] `LICENSE` holds the standard MIT text with `Copyright (c) 2026 Ende Bock <dev@itbock.de>` and the short scope note naming the Star Citizen icons, the vendored telemetry proto files, the Saira Condensed fonts and the Material Design glyphs and pointing to `LICENSE-CIG-ASSETS.md` and the README `## Licence` section.
- [ ] `LICENSE-CIG-ASSETS.md` holds the verbatim CIG Assets permission notice (byte-identical to the block in `src/Application/Deck/View/Icons/LICENSE.md`), the covered-files list (the icons listed in `Icons/LICENSE.md`) and provenance pointer, the use note, the trademark/unofficial statement and the other-notice pointers.
- [ ] README has a `## Licence` section directly before `## Assets` (with the itemised third-party carve-out pointers); `package.json` carries `"license": "MIT"`.
- [ ] No other file changed; LF line endings; `git diff --check` clean; `npm test` and `npm run typecheck` pass; the shipped licence routes are unchanged.
