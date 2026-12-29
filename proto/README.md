# Vendored telemetry proto files

These files are the telemetry protocol definition of the Star Citizen game client.

- Source repository: `cig-oss/starcitizen-sdk`
- Tag: `sc-5.0.5`
- Game version: Star Citizen Alpha 5.0.0
- Schema package: `sc.game.telemetry.v1`

## Files

The two files are unmodified copies of the game source shipped in the SDK at that tag, kept in the same directory layout so the import inside `api.proto` (`sc/game/telemetry/v1/types.proto`) resolves:

- `sc/game/telemetry/v1/api.proto` — from `crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/api.proto`
- `sc/game/telemetry/v1/types.proto` — from `crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/types.proto`

## License note

The files are the property of Cloud Imperium Games and are used under the Star Citizen developer terms for a non-commercial player tool. StarControl is unofficial and not affiliated with Cloud Imperium Games.

## Updating

1. Take the new SDK tag of `cig-oss/starcitizen-sdk`.
2. Replace both files with the copies from `crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/` at that tag.
3. Diff the two files against the previous version and adjust `TelemetryFrameMapper` (`src/Infrastructure/Telemetry/TelemetryFrameMapper/`) if fields, enum names or presence rules changed.
4. Run `npm test`; the gRPC client tests load the vendored files and fail if the package, service or fields moved.
