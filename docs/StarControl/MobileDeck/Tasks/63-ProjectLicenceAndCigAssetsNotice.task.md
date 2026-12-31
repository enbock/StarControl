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

## Progress

- [x] Done (2026-12-31)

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

- [x] `LICENSE` holds the standard MIT text with `Copyright (c) 2026 Ende Bock <dev@itbock.de>` and the short scope note naming the Star Citizen icons, the vendored telemetry proto files, the Saira Condensed fonts and the Material Design glyphs and pointing to `LICENSE-CIG-ASSETS.md` and the README `## Licence` section.
- [x] `LICENSE-CIG-ASSETS.md` holds the verbatim CIG Assets permission notice (byte-identical to the block in `src/Application/Deck/View/Icons/LICENSE.md`), the covered-files list (the icons listed in `Icons/LICENSE.md`) and provenance pointer, the use note, the trademark/unofficial statement and the other-notice pointers.
- [x] README has a `## Licence` section directly before `## Assets` (with the itemised third-party carve-out pointers); `package.json` carries `"license": "MIT"`.
- [x] No other file changed; LF line endings; `git diff --check` clean; `npm test` and `npm run typecheck` pass; the shipped licence routes are unchanged.

## Implementation Notes

Implemented 2026-12-31 in the working tree on `fbd792c` (Task 62 committed), not committed by the developer. Four files changed by this task: new `LICENSE` (1448 B, 27 lines) and new `LICENSE-CIG-ASSETS.md` (4367 B, 56 lines), modified `README.md` (+4 lines, `## Licence` inserted at line 88 directly above `## Assets` at line 92) and modified `package.json` (`"license": "MIT",` directly after `"private": true,`). The wording is the Task document's verbatim; no file from the must-not-touch list (`src/**`, `test/**`, `proto/**`, `LICENSES/**`, `webpack.config.js`, `.gitattributes`) was edited.

### Verification (measured on the working tree)

- `git status --short`: `?? LICENSE`, `?? LICENSE-CIG-ASSETS.md`, `M README.md`, `M package.json` (plus the DeckLook Task 13 files of the parallel developer: `deck.css`, `test/functional/support/deckLook.ts`, `support/deckViewPage.ts`, `deck-look-acceptance.spec.ts`, `deck-look-offline.spec.ts`, `deck-look-variants.spec.ts`, `story-3-acceptance.spec.ts`). `git diff --stat` for this task: `README.md 4 ++++`, `package.json 1 +`; `git diff --check` exit 0 (only the repository's LF/CRLF `core.autocrlf` informational warnings, no whitespace error).
- Line endings: `readFileSync` CR count 0 for `LICENSE`, `LICENSE-CIG-ASSETS.md`, `README.md` and `package.json`; each ends with exactly one trailing newline (`endsWith('\n') && !endsWith('\n\n')` -> true).
- Verbatim notice: a script extracts the single ` ```text ` block of `src/Application/Deck/View/Icons/LICENSE.md` and the single one of `LICENSE-CIG-ASSETS.md` and compares them -> `identical: true` (1 block each, 28 lines each, byte-identical, no normalisation needed).
- `node -p "JSON.parse(require('node:fs').readFileSync('package.json','utf8')).license === 'MIT'"` -> `true`.
- `npm run typecheck` exit 0; `npm test` 530 tests / 530 pass / 0 fail / 0 skipped (no code change, same count as at `fbd792c`).
- `Select-String -Path README.md -Pattern '^## '`: `88: ## Licence`, next heading `92: ## Assets`; the `## Assets` paragraphs and the unofficial sentence (line 100 before the insertion) are unchanged and now sit at line 104.
- Every path named in the three files exists: `LICENSE`, `LICENSE-CIG-ASSETS.md`, `proto/README.md`, `LICENSES/Apache-2.0.txt`, `src/Application/Deck/View/Fonts/OFL.txt`, `src/Application/Deck/View/Icons/LICENSE.md`, `src/Application/Deck/View/Assets/contour.svg`, `src/Application/Deck/View/AppIcons/LICENSE.md` -> all `Test-Path` true.
- `dist/site` snapshot (29 files, `Get-FileHash -Algorithm SHA256` per file) before and after `npm run build:site`, twice: the only differing entry is `dist/site/deck.css`, and its hash equals the current `src/Application/Deck/View/deck.css` of the parallel DeckLook Task 13 change (`5C3148D2...`, 24571 B, `deck.css` +17 lines) - the rebuild took their in-tree CSS, not a change of this task; a second `npm run build:site` produced an identical snapshot. Still 29 files: no `LICENSE` / `LICENSE-CIG-ASSETS.md` in `dist/site`; the only licence files there are the shipped `dist/site/icons/LICENSE.md` and `dist/site/app-icons/LICENSE.md`.
- Server route probe (built `ServerMain` on a free loopback port, `dist/site`, demo): `/icons/LICENSE.md` 200 `text/markdown; charset=utf-8` 6091 bytes, `/fonts/OFL.txt` 200 `text/plain; charset=utf-8` 4403 bytes, `/app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` 1033 bytes, `/icons/quantum_travel.svg` 200 `image/svg+xml`; the new root files are not served: `/LICENSE` 404, `/LICENSE-CIG-ASSETS.md` 404.
- `npx playwright test test/functional/deck-look-acceptance.spec.ts test/functional/pwa-acceptance.spec.ts` -> 63 passed, exit 0. Earlier attempts in the same run failed with `ENOENT build/harness/deck-view-harness.js` because the parallel task's build wiped `build/` mid-run (the known shared-tree collision): `npm run build` + `npm run build:harness` and a rerun gave 63 passed.

### Notes

- The single verbatim block of `LICENSE-CIG-ASSETS.md` starts at the notice's first line and ends at the `For commercial use, ...` line; it does not include the fences of `Icons/LICENSE.md`. Its line breaks are LF like the source block (0 CR in the new file).
- No deviation from the Task document. Nothing in `Icons/LICENSE.md` or `AppIcons/LICENSE.md` changed; the root files are additional repository-only notices.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: Task 63 deliverables only, verified against `fbd792c` and the working tree: new `LICENSE`, new `LICENSE-CIG-ASSETS.md`, `README.md` (`## Licence` section), `package.json` (`"license": "MIT"`), this Task document's `## Progress` / `## Implementation Notes`, the Task 63 checkbox in `docs/StarControl/MobileDeck/MobileDeck.feature.md`, the Task 63 lines in `.agent/MEMORY.md`. Excluded as out of scope: the parallel DeckLook Task 13 changes (`src/Application/Deck/View/deck.css`, `test/functional/support/deckLook.ts`, `test/functional/support/deckViewPage.ts`, `deck-look-acceptance.spec.ts`, `deck-look-offline.spec.ts`, `deck-look-variants.spec.ts`, `story-3-acceptance.spec.ts`).
- Verification (run by the reviewer on the working tree):
  - `git status --short` / `git diff --numstat`: Task 63 footprint = `?? LICENSE`, `?? LICENSE-CIG-ASSETS.md`, `README.md` +4/-0, `package.json` +1/-0, `MobileDeck.feature.md` 1/1 (checkbox only), this task doc notes, `.agent/MEMORY.md` (+3/-1). No change under `proto/`, `LICENSES/`, `webpack.config.js`, `.gitattributes`; `src/Application/Deck/View/Icons/` and `AppIcons/` show no diff (`git diff --stat` empty), so `Icons/LICENSE.md` (6091 B) and `AppIcons/LICENSE.md` (1033 B) are byte-unchanged.
  - Script comparison (`node` one-off): `LICENSE` is byte-equal to the ` ```text ` block of this Task document (1448 B, 27 lines). `LICENSE-CIG-ASSETS.md` is byte-equal to this Task document's ` ````markdown ` template with the placeholder replaced by the notice block (4367 B, 56 lines). The ` ```text ` block of `LICENSE-CIG-ASSETS.md` equals the ` ```text ` block of `src/Application/Deck/View/Icons/LICENSE.md`: 28 lines each, `JSON.stringify` equal (byte-identical, all six conditions plus the copyright-only/trademarks paragraph and the commercial-use line present). The README `## Licence` section is byte-equal to the Task document's block and sits at line 88 with `## Assets` at line 92; `## Assets` and the unofficial line (now line 104) are untouched (`git diff` shows only the insertion).
  - `git diff --check` exit 0 (only the repository's informational `LF will be replaced by CRLF` warnings); CR count 0 and exactly one trailing LF for `LICENSE`, `LICENSE-CIG-ASSETS.md`, `README.md`, `package.json`.
  - `node -p "JSON.parse(...).license"` -> `MIT`; `package.json` contains exactly one `"license"` field, no other top-level change.
  - `npm run typecheck` exit 0 (Core-import gate + 5 tsconfigs); `npm test` 530 tests / 530 pass / 0 fail / 0 skipped; `npm audit --audit-level=high` -> 0 vulnerabilities.
  - `npm run build:site` -> `dist/site` has 29 files, none of them `LICENSE` or `LICENSE-CIG-ASSETS.md`; the only licence files are `icons/LICENSE.md` (6091 B) and `app-icons/LICENSE.md` (1033 B), plus `fonts/OFL.txt` (4403 B). `webpack.config.js` CopyPlugin globs cover only `Icons/*.svg`, `Icons/LICENSE.md`, `Fonts/*.ttf`, `Fonts/OFL.txt`, `Assets/*.svg`, `AppIcons/*.png`, `AppIcons/LICENSE.md`, `manifest.webmanifest`, `sw.js` - no root Markdown.
  - `npm run build:harness` + `npx playwright test test/functional/pwa-acceptance.spec.ts` -> 20 passed (the shipped `/icons/LICENSE.md`, `/fonts/OFL.txt` and `/app-icons/LICENSE.md` routes unaffected).
  - Every path named in `LICENSE`, `LICENSE-CIG-ASSETS.md` and README `## Licence` exists (`Test-Path` true for all 8).
- Gemini consultation: none needed. The design was already released by Gemini on 2026-12-31 (recorded in this Task document and `.agent/MEMORY.md`), no architecture question and no unclear severity arose in the review.

### Architecture
- Compliant, and the task is deliberately outside the application layers: it adds two repository-root notice files, one README section and one `package.json` field, and touches no file under `src/`, `test/`, `proto/` or `LICENSES/`. No dependency direction, interface placement, UseCase contract, Task-class ownership or composition-root wiring is affected. The root notices are repository-only and are not copied into `dist/site`; the runtime-served notices stay `/icons/LICENSE.md`, `/fonts/OFL.txt` and `/app-icons/LICENSE.md`. No architecture violation.
- Factual accuracy: no file claims that CIG material is relicensed under MIT - `LICENSE` states the Scope carve-out explicitly, `LICENSE-CIG-ASSETS.md` says the permission covers only the listed icons and that the upstream "LICENSE" is the plugin repository's licence, not StarControl's. The icon categories named in `LICENSE-CIG-ASSETS.md` cover all 14 SVGs actually present in `src/Application/Deck/View/Icons/` (2 landing gear, 6 operator mode, 1 fuel/refuel, 1 missile, 1 quantum travel, 2 request, 1 unlock), the Material glyph list matches README (`settings`, `fullscreen`, `fullscreen_exit`), and the proto note matches `proto/README.md`. All wording beyond the fixed data is the Task document's verbatim text.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Documentation accuracy | `LICENSE-CIG-ASSETS.md` line 38 | "Each of them is an unmodified copy of the upstream file" is true for the file content but not for the local file name: `hud_message_bubble_atc.svg` is the upstream basename lower-cased (as its own provenance row in `Icons/LICENSE.md` records). The sentence is the Task document's verbatim wording, so this is not a deviation. | If the file is touched later, say "an unmodified copy of the upstream file content"; no action needed now. |
| 2 | Nit | Consistency | `README.md` line 94 (`## Assets`) | The pre-existing `## Assets` sentence lists the icons as "landing-gear icons, the operator-mode icons and the landing, docking and unlock-all-ports request icons" and omits the fuel, missile and quantum-travel icons that the directory holds and that `LICENSE-CIG-ASSETS.md` names. Pre-existing and explicitly out of this task's scope (`## Assets` had to stay untouched). | Align the README sentence in a later housekeeping pass, or leave as is; the root notice is complete and correct. |

No `Blocker`, `Major` or `Minor` findings.

### Risks
- Automated licence detection on GitHub/GitLab may show "other" / "View license" instead of "MIT license" because the root `LICENSE` carries the extra `Scope:` paragraph after the MIT disclaimer (likelihood medium, impact low: the MIT text is intact and SPDX tools that scan the opening text usually still classify it; the file name and the `package.json` field are correct). Mitigation already recorded in `.agent/MEMORY.md` follow-ups: check the GitHub badge after the first push and, if it is not recognised, shorten the `Scope:` note to a single pointer line.
- Legal/terms drift (likelihood low, impact medium): the CIG permission is revocable and the Fan Content Policy / Developer Terms can change; the notices correctly state the current terms. Mitigation: the recorded follow-up to re-check the then-current CIG terms if StarControl's distribution terms ever change.
- Concurrent working tree (operational, not a Task 63 defect): the sibling DeckLook Task 13 edits (`deck.css`, six Playwright files) sit beside this change and `build/` is shared; a commit for Task 63 must stage only its own files, and build/test runs can collide with the sibling's rebuilds.

### Recommended actions
1. Stage and commit exactly the Task 63 deliverables: `LICENSE`, `LICENSE-CIG-ASSETS.md`, `README.md`, `package.json`, `docs/StarControl/MobileDeck/Tasks/63-ProjectLicenceAndCigAssetsNotice.task.md`, the Task 63 checkbox in `docs/StarControl/MobileDeck/MobileDeck.feature.md`, and the Task 63 lines in `.agent/MEMORY.md`. Do not stage `src/Application/Deck/View/deck.css` or the six DeckLook Task 13 test files, and do not stage the gitignored `starcontrol-layout.json` residue. Remember the two new root files are still untracked (`??`).
2. After the first push, check the GitHub repository licence badge; if it shows "other", apply the recorded MEMORY follow-up (shorten the `Scope:` paragraph to a single pointer line).
3. Optional, deferred: Findings 1 and 2 (wording nits) can ride along with the next documentation touch.
4. Nothing else is needed before commit.

### Open questions
- None blocking. One nuance the reviewer could not reproduce independently: the Developer's note that the pre-change `dist/site` snapshot was identical except `deck.css`; the sibling's DeckLook Task 13 commits edit `deck.css`/`deck.js` concurrently, so only the decisive facts were checked here (29 files, identical set, no root licence file, shipped notice sizes unchanged).
