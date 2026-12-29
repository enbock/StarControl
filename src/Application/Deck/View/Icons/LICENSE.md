# Icon notices

## Star Citizen icons

The two landing-gear icons in this directory are Star Citizen user interface icons, taken unmodified from the repository `cig-oss/sc-stardeck-plugin`. Cloud Imperium Games grants the following permission for these files; the notice is reproduced verbatim from `LICENSES/LicenseRef-CIG-Assets.txt` of that repository:

```text
Copyright (c) Cloud Imperium Games. All rights reserved.

The files in this directory are not covered by the Star Citizen Developer Terms and Licence
in LICENSE, which applies to the rest of this repository.

Cloud Imperium Games grants you a free, non-exclusive, worldwide,
revocable permission to use, copy, modify and redistribute these files,
only as part of software that interoperates with, displays data from,
or controls Star Citizen or Squadron 42, provided that:

1. You keep this notice with the files.
2. You do not distribute the files on their own, as an asset pack,
   or as part of merchandise or physical products.
3. You do not use the files in any other game, product or service
   unrelated to Star Citizen or Squadron 42.
4. Your use follows the Star Citizen Terms of Service and the
   CIG Fan Content Policy.
5. You do not use the files to suggest that your project is made,
   endorsed or supported by Cloud Imperium Games.
6. You do not sell, rent, or charge for access to any software or
   service that includes these files, or place features using them
   behind a paywall. Accepting voluntary donations or tips for a
   project that is otherwise free to use is allowed.

This permission covers copyright only. It does not grant any rights
to CIG trademarks, including logos in this directory. See TRADEMARKS.md.

For commercial use, contact legal@cloudimperiumgames.com about a separate license.
```

## Provenance

| File | Repository | Commit | Source path | Git blob SHA | Change |
| --- | --- | --- | --- | --- | --- |
| `icon_common_landing_gear.svg` | `cig-oss/sc-stardeck-plugin` | `a78d89f3fde474a4255421a9e4e1cbbc2064b661` | `tools/sc-icons/6-flight/v_toggle_landing_system__icon_common_landing_gear.svg` | `2169de15fdfd9b4dd515e7a1ed9765030aba94c7` | unmodified copy |
| `icon_common_landing_gear_down.svg` | `cig-oss/sc-stardeck-plugin` | `a78d89f3fde474a4255421a9e4e1cbbc2064b661` | `tools/sc-icons/6-flight/v_deploy_landing_system__icon_common_landing_gear_down.svg` | `febb67a115017e35587744a6f0ebba836d9fc8dd` | unmodified copy |

Both files keep their upstream CRLF line endings and their XML declaration and Illustrator comment. The `.gitattributes` rule `src/Application/Deck/View/Icons/*.svg -text` at the repository root keeps git from converting the line endings on commit, so the stored blobs stay identical to the upstream blobs.

## Settings gear glyph

The settings button's glyph in `src/Application/Deck/View/SettingsButtonView.ts` (`GEAR_PATH`) is the Material Design "settings" icon, Copyright Google LLC, licensed under the Apache License, Version 2.0. The licence text is in `LICENSES/Apache-2.0.txt` at the repository root.
