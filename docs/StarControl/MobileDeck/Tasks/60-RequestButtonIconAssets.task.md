# Task-60 — Request button icon assets and provenance

Contract version: v2

## Objective

Add the two Star Citizen glyph SVGs for the landing-request and docking-request buttons to `src/Application/Deck/View/Icons/`, record their provenance in the icon notice and name them in the README asset paragraph. The files are byte-identical copies of the upstream blobs at the pinned commit, stored as `hud_message_bubble_atc.svg` (the upstream basename lower-cased, because the plugin registry accepts only `[a-z0-9_]+\.svg`) and `icon_common_mode_scm_doc.svg` (the upstream basename). No source code, no CSS and no test change in this task; Task 61 consumes the files.

## Dependencies

- No prerequisite task is open; Tasks 57-59 are delivered and commit `0b7c589` carries the updated Story 10 acceptance criteria.
- Task 60 must be delivered before Task 61: Task 61's CSS `mask-image` urls, its picker icons and its functional specs resolve these files through `dist/site/icons/`.

## Size

S — two byte-identical SVG copies, two provenance rows and one README sentence; no code and no test.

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

- [ ] Both SVGs exist in `src/Application/Deck/View/Icons/` with the exact upstream blob SHAs and sizes above, byte-identical (CRLF, XML declaration and Illustrator comment kept).
- [ ] Local names are `hud_message_bubble_atc.svg` and `icon_common_mode_scm_doc.svg`, both matching `/^[a-z0-9_]+\.svg$/`.
- [ ] `LICENSE.md` carries the two provenance rows with the pinned commit, the upstream source paths and the blob SHAs; the ATC row notes the lower-cased local name.
- [ ] README `## Assets` names the landing and docking request icons next to the gear and operator-mode icons.
- [ ] `npm run build:site` copies both files to `dist/site/icons/`; `npm test` stays green.
- [ ] No other file changed.
