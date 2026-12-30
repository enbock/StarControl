# Task-60 — Request button icon assets and provenance

Contract version: v2

## Objective

Add the two Star Citizen glyph SVGs for the landing-request and docking-request buttons to `src/Application/Deck/View/Icons/`, record their provenance in the icon notice and name them in the README asset paragraph. The files are byte-identical copies of the upstream blobs at the pinned commit, stored as `hud_message_bubble_atc.svg` (the upstream basename lower-cased, because the plugin registry accepts only `[a-z0-9_]+\.svg`) and `icon_common_mode_scm_doc.svg` (the upstream basename). No source code, no CSS and no test change in this task; Task 61 consumes the files.

## Dependencies

- No prerequisite task is open; Tasks 57-59 are delivered and commit `0b7c589` carries the updated Story 10 acceptance criteria.
- Task 60 must be delivered before Task 61: Task 61's CSS `mask-image` urls, its picker icons and its functional specs resolve these files through `dist/site/icons/`.

## Size

S — two byte-identical SVG copies, two provenance rows and one README sentence; no code and no test.

## Progress

- [x] Done (2026-12-30)

## Implementation Instructions

### Files to create / change (target ownership)

- create `src/Application/Deck/View/Icons/hud_message_bubble_atc.svg`
- create `src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg`
- modify `src/Application/Deck/View/Icons/LICENSE.md` (two rows appended to the provenance table)
- modify `README.md` (the `## Assets` sentence at line 90)

Nothing else: no `webpack.config.js` change (the CopyPlugin entry `{ context: path.resolve(viewDirectory, 'Icons'), from: '*.svg', to: 'icons/[name][ext]' }` copies every SVG into `dist/site/icons/`), no `.gitattributes` change (the existing `src/Application/Deck/View/Icons/*.svg -text` rule covers both files), no `ButtonPluginRegistry` change, no test change.

### Source assets (upstream pinned commit)

Repository `cig-oss/sc-stardeck-plugin`, commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`, directory `tools/sc-icons/`:

| Local file | Upstream source path | Git blob SHA | Size | ViewBox | Facts |
| --- | --- | --- | --- | --- | --- |
| `hud_message_bubble_atc.svg` | `tools/sc-icons/6-flight/v_atc_request__H_HUD_MessageBubble_Icon_ATC.svg` | `f3e9c7c2c8a789f555ef69f3369ac3217abb57e6` | 887 bytes | `0 0 32 32` | ATC message-bubble HUD icon (ring with three chevrons); XML declaration and Illustrator 28.5.0 comment; 10 CRLF line endings; white `#FFFFFF` paths, no opaque background rect; `overflow="visible"` |
| `icon_common_mode_scm_doc.svg` | `tools/sc-icons/3-ship/v_toggle_docking_request__icon_common_mode_scm_doc.svg` | `94540c9c858a4f2d01444578d62bef6a83353173` | 1181 bytes | `0 0 40 40` | docking mode HUD icon; XML declaration and Illustrator 26.2.0 comment; 21 CRLF line endings; white `#FFFFFF` paths; `width="40px" height="40px"`; a `Black_BG` group with `display="none"` (same hidden group as the operator icons, contributes no mask alpha) |

Raw URL pattern: `https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/<path after tools/sc-icons/>`.

Both SVGs are white-fill masks without an opaque background (checked: the docking `Black_BG` rect is `display="none"`, the ATC file has only the two white paths), so a CSS `mask-image` reads their shape alpha; the rendered glyph is the expected ring / chevrons / docking-mode shape.

### Copy procedure (byte-identical)

- Download the raw bytes straight into the target path; do not route them through an editor, a temp copy that is re-encoded, `Set-Content`, `Out-File`, `Get-Content | Set-Content` or any decode/re-encode. Use for example `Invoke-WebRequest -UseBasicParsing -Uri <raw url> -OutFile src/Application/Deck/View/Icons/<local file>` or `curl.exe -fsSL -o src/Application/Deck/View/Icons/<local file> <raw url>`.
- Keep the CRLF line endings, the XML declaration and the Illustrator comment exactly; do not reformat, minify or strip anything. The stored file stays the unmodified upstream blob under the local name.
- Verify the raw content before committing: `git hash-object --no-filters src/Application/Deck/View/Icons/<local file>` prints the upstream blob SHA (`f3e9c7c2...` / `94540c9c...`); `git hash-object src/Application/Deck/View/Icons/<local file>` prints the same SHA.

### Provenance in `src/Application/Deck/View/Icons/LICENSE.md`

Append two rows at the end of the provenance table (after the `icon_common_mode_scm_sal.svg` row), in the existing backticked cell style under the header `| File | Repository | Commit | Source path | Git blob SHA | Change |`:

- ``| `hud_message_bubble_atc.svg` | `cig-oss/sc-stardeck-plugin` | `a78d89f3fde474a4255421a9e4e1cbbc2064b661` | `tools/sc-icons/6-flight/v_atc_request__H_HUD_MessageBubble_Icon_ATC.svg` | `f3e9c7c2c8a789f555ef69f3369ac3217abb57e6` | unmodified copy; local file name is the upstream basename lower-cased (the plugin registry accepts only `[a-z0-9_]+.svg`) |``
- ``| `icon_common_mode_scm_doc.svg` | `cig-oss/sc-stardeck-plugin` | `a78d89f3fde474a4255421a9e4e1cbbc2064b661` | `tools/sc-icons/3-ship/v_toggle_docking_request__icon_common_mode_scm_doc.svg` | `94540c9c858a4f2d01444578d62bef6a83353173` | unmodified copy |``

Keep the existing eleven rows, the verbatim CIG permission notice, the closing paragraph ("All files keep their upstream CRLF line endings ...") and the settings-gear section unchanged. The ATC row names the local-name deviation; the blob SHA stays the upstream blob SHA (the bytes are unmodified).

### README `## Assets` (line 90)

Extend the parenthetical list of the icons taken from `cig-oss/sc-stardeck-plugin` from `(the landing-gear icons and the operator-mode icons)` to `(the landing-gear icons, the operator-mode icons and the landing and docking request icons)`. Leave the rest of the paragraph (source repository, CIG Assets permission, the `LICENSE.md` notice shipped as `/icons/LICENSE.md`) unchanged.

### Constraints

- No comments in source code (this task adds assets and documentation only).
- No new dependency, no build-script change, no `.gitattributes` change.

## Verification

Run from the repository root; expected result after the arrow:

1. `git hash-object --no-filters src/Application/Deck/View/Icons/hud_message_bubble_atc.svg` -> `f3e9c7c2c8a789f555ef69f3369ac3217abb57e6`
2. `git hash-object --no-filters src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg` -> `94540c9c858a4f2d01444578d62bef6a83353173`
3. `git hash-object src/Application/Deck/View/Icons/hud_message_bubble_atc.svg` and `git hash-object src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg` (with filters) -> the same two SHAs
4. `(Get-Item src/Application/Deck/View/Icons/hud_message_bubble_atc.svg).Length` -> `887`; `(Get-Item src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg).Length` -> `1181`
5. `git add src/Application/Deck/View/Icons/hud_message_bubble_atc.svg src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg`, then `git ls-files --eol src/Application/Deck/View/Icons/hud_message_bubble_atc.svg src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg` -> both lines read `i/crlf  w/crlf  attr/-text` like the existing icon files
6. `npm run build:site` -> succeeds; `Get-ChildItem dist/site/icons | Select-Object Name, Length` lists `hud_message_bubble_atc.svg` (887), `icon_common_mode_scm_doc.svg` (1181) and `LICENSE.md`; `Select-String -Path dist/site/icons/LICENSE.md -Pattern 'hud_message_bubble_atc'` -> one matching provenance row
7. `Select-String -Path README.md -Pattern 'landing and docking request icons'` -> the updated `## Assets` sentence
8. `npm test` -> the existing unit suite stays green (this task changes no code)

## Definition of Done

- [x] Both SVGs exist in `src/Application/Deck/View/Icons/` with the exact upstream blob SHAs and sizes above, byte-identical (CRLF, XML declaration and Illustrator comment kept).
- [x] Local names are `hud_message_bubble_atc.svg` and `icon_common_mode_scm_doc.svg`, both matching `/^[a-z0-9_]+\.svg$/`.
- [x] `LICENSE.md` carries the two provenance rows with the pinned commit, the upstream source paths and the blob SHAs; the ATC row notes the lower-cased local name.
- [x] README `## Assets` names the landing and docking request icons next to the gear and operator-mode icons.
- [x] `npm run build:site` copies both files to `dist/site/icons/`; `npm test` stays green.
- [x] No other file changed.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `31b2be8`, not committed. Only the four listed files are touched: two new SVGs (`src/Application/Deck/View/Icons/hud_message_bubble_atc.svg`, `src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg`) and two modified documents (`src/Application/Deck/View/Icons/LICENSE.md` +2 lines, `README.md` line 90). No `webpack.config.js`, `.gitattributes`, source, CSS or test change; no comment, no new dependency.

### Files

- `src/Application/Deck/View/Icons/hud_message_bubble_atc.svg` (new): downloaded straight with `curl.exe -fsSL -o` from `https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/6-flight/v_atc_request__H_HUD_MessageBubble_Icon_ATC.svg`, no editor or re-encode in between. 887 B, `git hash-object --no-filters` = `f3e9c7c2c8a789f555ef69f3369ac3217abb57e6`; 10 CRLF line endings (10 `\n`, 10 `\r\n`), XML declaration `<?xml version="1.0" encoding="utf-8"?>`, `<!-- Generator: Adobe Illustrator 28.5.0, ... -->`, `viewBox="0 0 32 32" overflow="visible"`.
- `src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg` (new): same download from `.../a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/3-ship/v_toggle_docking_request__icon_common_mode_scm_doc.svg`. 1181 B, `git hash-object --no-filters` = `94540c9c858a4f2d01444578d62bef6a83353173`; 21 CRLF line endings, XML declaration, `<!-- Generator: Adobe Illustrator 26.2.0, ... -->`, `width="40px" height="40px" viewBox="0 0 40 40" overflow="visible"`.
- `src/Application/Deck/View/Icons/LICENSE.md`: the two provenance rows appended after the `icon_common_mode_scm_sal.svg` row in the existing backticked cell style (ATC row with the lower-cased-local-name change note, docking row `unmodified copy`, both pinned to commit `a78d89f3...` with the upstream source path and blob SHA); the eleven existing rows, the verbatim CIG permission notice, the CRLF paragraph and the settings-gear section untouched. File stays LF (`git ls-files --eol`: `i/lf w/lf`).
- `README.md` line 90: `(the landing-gear icons and the operator-mode icons)` -> `(the landing-gear icons, the operator-mode icons and the landing and docking request icons)`; paragraph and file LF endings unchanged (`git ls-files --eol`: `i/lf w/lf`).

### Deviations

- Verification step 5 (`git add` the two SVGs, then `git ls-files --eol`) was not run: the Project Owner commits, so the working tree stays unstaged. The same evidence was gathered without staging: `git check-attr text -- <both files>` -> `text: unset` for both (the `src/Application/Deck/View/Icons/*.svg -text` rule covers them, as the existing `quantum_travel.svg` shows `i/crlf w/crlf attr/-text`), and `git hash-object` (with filters) equals `git hash-object --no-filters` for both files (`f3e9c7c2...` / `94540c9c...`), so no clean-filter conversion can alter the bytes on commit.
- Note: `git hash-object dist/site/icons/<file>` without `--no-filters` differs (`e6f6a31c...` / `b2a55499...`) only because `dist/` is outside the `-text` rule and git's clean filter would normalise CRLF to LF when hashing; the copied files themselves are the untouched raw bytes (`git hash-object --no-filters` on both dist files = the upstream SHAs, sizes 887 / 1181 B).

### Verification (measured on the working tree)

- `git hash-object --no-filters src/Application/Deck/View/Icons/hud_message_bubble_atc.svg` -> `f3e9c7c2c8a789f555ef69f3369ac3217abb57e6`; `... icon_common_mode_scm_doc.svg` -> `94540c9c858a4f2d01444578d62bef6a83353173`.
- `git hash-object` (with filters) on both files -> the same two SHAs.
- `(Get-Item ...).Length` -> 887 and 1181 B.
- `git check-attr text` -> `text: unset` for both; `git diff --check` clean; `git status --short` lists only `M README.md`, `M src/Application/Deck/View/Icons/LICENSE.md` and the two new `??` SVGs.
- `npm run build:site` -> compiled successfully; `dist/site/icons/` lists `hud_message_bubble_atc.svg` 887 B, `icon_common_mode_scm_doc.svg` 1181 B and `LICENSE.md` 5840 B; `git hash-object --no-filters` on the two dist copies = the upstream SHAs; `Select-String -Path dist/site/icons/LICENSE.md -Pattern 'hud_message_bubble_atc'` -> the single provenance row; `Select-String -Path README.md -Pattern 'landing and docking request icons'` -> the updated `## Assets` sentence.
- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> 527 tests, 527 pass, 0 fail, 0 skipped.
- `npm run build` + `npm run build:harness` -> exit 0; `dist/site/deck.css` 22660 B, `dist/site/deck.js` 35621 B, `build/harness/deck-view-harness.js` 35218 B, `build/harness/live-state-harness.js` 9002 B - byte sizes unchanged from the baseline (no code change).
- `npm run test:functional` -> 521 passed / 0 skipped / 0 failed (3.6 min).

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: working tree on `31b2be8`: new `src/Application/Deck/View/Icons/hud_message_bubble_atc.svg` and `src/Application/Deck/View/Icons/icon_common_mode_scm_doc.svg`, `src/Application/Deck/View/Icons/LICENSE.md` (+2 rows), `README.md` (line 90), the Task 60 doc, the Task 60 checkbox in `MobileDeck.feature.md`, `.agent/MEMORY.md`. No `src/**/*.ts`, CSS, test, `webpack.config.js`, `.gitattributes`, `package.json` or lockfile change (`git status --porcelain` lists only the five tracked edits and the two untracked SVGs).
- Verification:
  - `git hash-object --no-filters` and `git hash-object` (with filters) on both SVGs -> `f3e9c7c2c8a789f555ef69f3369ac3217abb57e6` and `94540c9c858a4f2d01444578d62bef6a83353173`, identical with and without filters; sizes 887 B and 1181 B; 10 and 21 CRLF, 0 lone CR; `<?xml version="1.0" encoding="utf-8"?>` and the Illustrator 28.5.0 / 26.2.0 comments present; viewBox `0 0 32 32` / `0 0 40 40` with `overflow="visible"`.
  - Independent upstream fetch (`curl.exe -fsSL` of the two raw paths at commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661` into `%TEMP%\opencode\icon-verify`, nothing written to the repo): 887 B / 1181 B, blobs `f3e9c7c2...` / `94540c9c...`, SHA-256 equal to the local files (byte-identical).
  - `git check-attr text -- <both>` -> `text: unset` for both (`.gitattributes` `src/Application/Deck/View/Icons/*.svg -text`); `core.autocrlf=true`, and the existing tracked `quantum_travel.svg`, `icon_common_landing_gear.svg` and `missile_bomb.svg` hash to their recorded LICENSE blob SHAs, confirming the `-text` rule keeps CRLF in the object database. The filtered `hash-object` already equals the upstream blob, so the committed blob is the upstream blob without staging.
  - `git diff --check` exit 0 clean; the five edited documents are LF only (README 0 CR / 128 LF, LICENSE.md 0 / 60, feature doc 0 / 192, Task doc 0 / 118, MEMORY 0 / 375).
  - `npm run typecheck` exit 0; `npm test` 527 pass / 0 fail / 0 skipped; `npm run build` + `npm run build:harness` exit 0 with `dist/site/deck.css` 22660 B, `dist/site/deck.js` 35621 B, `build/harness/deck-view-harness.js` 35218 B, `build/harness/live-state-harness.js` 9002 B (unchanged, no code change); `dist/site/icons/` contains both SVGs (887 / 1181 B, `--no-filters` blob = upstream SHAs) and `LICENSE.md` 5840 B equal to the source; one `hud_message_bubble_atc` match in `dist/site/icons/LICENSE.md`; `Select-String README.md 'landing and docking request icons'` -> 1 match.
  - `npm run test:functional` 521 passed / 0 skipped / 0 failed (3.8 min). No test enumerates `dist/site/icons` or the LICENSE rows (grep over `test/`; the harness icon route fulfils per requested file from `dist/site/icons`), so no functional pin is affected by the two extra files.
  - Residue: after the runs `build/playwright-layouts` does not exist; the root `starcontrol-layout.json` is gitignored, 379 B, mtime 30.12.2026 22:30:52 (before this review's runs), untouched by them and not part of this change set.

### Architecture
- Compliant. Asset-only change: the two SVGs sit in `src/Application/Deck/View/Icons/` beside the eleven existing upstream glyphs with the exact local names, upstream paths, commit and blob SHAs of the contract v2 assets section; no layer, dependency direction, interface/implementation, composition-root, UseCase/Service or `Task` rule is touched because no code is added or changed. Local names match the registry pattern `OFFLINE_GLYPH_ICON_PATTERN = /^[a-z0-9_]+\.svg$/` (`src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts:4`); the lower-cased ATC name is recorded in both the `LICENSE.md` `Change` cell and the Task notes while the blob SHA stays the upstream blob SHA. Provenance: two rows appended after `icon_common_mode_scm_sal.svg` in the existing backticked six-column style with the pinned commit, upstream source path and blob SHA; the CIG permission notice, the eleven previous rows, the CRLF closing paragraph and the settings-gear section are unchanged. README `## Assets` names `the landing-gear icons, the operator-mode icons and the landing and docking request icons` exactly as instructed, rest of the paragraph unchanged. The existing CopyPlugin entry `{ context: path.resolve(viewDirectory, 'Icons'), from: '*.svg', to: 'icons/[name][ext]' }` (`webpack.config.js:45`) ships both files with no config change. Mask suitability verified from the XML: the ATC file holds only two `fill="#FFFFFF"` paths and no rect/background; the docking file's only rect sits inside `<g id="Black_BG" display="none">` (not rendered, contributes no alpha) with two white polygons and two empty groups, so a CSS mask reads the ring/chevrons and docking-mode shape with no opaque background. Docs cross-check: `MobileDeck.feature.md` marks Task 60 `[x]` and leaves Task 61 `[ ]` (Task 61 doc exists); the Implementation Notes and MEMORY entry match the measured results (527 unit tests, 521 functional, bundle sizes).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Documentation | `docs/StarControl/MobileDeck/Tasks/60-RequestButtonIconAssets.task.md:78` | Verification step 5 asks for `git add` then `git ls-files --eol`, which conflicts with the no-staging rule for developers; the developer recorded the deviation and supplied equivalent evidence (`check-attr text: unset`, filtered `hash-object` == upstream blob), which this review confirmed | In future asset tasks state the step as `git check-attr text` + `git hash-object` with and without `--no-filters`; no code or docs action needed now |

### Risks
- The mask alpha is inferred from the SVG XML, not from rendered pixels: low likelihood of a problem (only white shapes, hidden background group, verified byte-identical to the curated upstream glyphs), low impact. Task 61's AC 2 tests assert the mask path, size and colour; a visual glance at the rendered tiles stays a manual check.
- The gitignored root `starcontrol-layout.json` sits from an earlier manual session; it must not be staged with the commit. Low likelihood if the commit stages only the listed files.
- No technical risk from the change itself: no code, config, dependency or test changed.

### Recommended actions
- Commit the change set (the two SVGs, `src/Application/Deck/View/Icons/LICENSE.md`, `README.md`, the Task 60 doc, the Task 60 checkbox in `MobileDeck.feature.md`, `.agent/MEMORY.md`); do not stage `starcontrol-layout.json`, `dist/` or `build/`.
- Proceed with Task 61 (catalog `icon`, `RequestPlugin` glyph, CSS mask rules, pins and Story 10 specs), which consumes these files from `dist/site/icons/`.
- Finding 1 is a wording nit for future task documents; no action before commit.

### Open questions
- None blocking. The staged `git ls-files --eol` output was not produced (staging is not permitted in a developer working tree, and a review does not edit the index); the unstaged evidence is conclusive because `text: unset` and the filtered/unfiltered hash equality prove the clean filter cannot alter the bytes on commit.
