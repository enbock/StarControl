# CIG assets notice

StarControl includes Star Citizen user interface icons taken unmodified from the repository `cig-oss/sc-stardeck-plugin` (commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`). Cloud Imperium Games grants the following permission for these files; the notice is reproduced verbatim from `LICENSES/LicenseRef-CIG-Assets.txt` of that repository:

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
