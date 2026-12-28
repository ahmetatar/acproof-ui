# Changelog

All notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Versions before 2.0.0, released as
the fw-ui plugin, are in the git history.

## [Unreleased]

## [2.4.0] - 2026-12-28

### Added

- The stack contracts give `retest` (acproof 2.3 or later): `[]` where CI runs every AC type; for iOS, setup asks whether
  CI has a macOS runner.

## [2.3.0] - 2026-12-28

### Changed

- `web-e2e.md` asks for `@acproof/ui-verify` 0.8.0 or later, whose snapshots (format version 3) say what of the design
  they leave out. `acproof lint` fails a snapshot of an earlier format, so a spec that names one needs a new snapshot
  before it is approved or verified again; `acproof check` leaves features already done alone.
- `acproof lint` fails a text, image or icon the snapshot lists as uncovered until it has a test id or a
  **Not checked:** line in Contracts says why, an element of the snapshot no Design line names, and a snapshot without
  the frame's render (`design/<frame>.png`) beside it.

### Added

- Review images: the design and the built screen side by side (`ui-verify review`), committed in the feature's `review/`
  folder for the human to approve in the pull request. `acproof check` fails a built feature whose image is missing, is
  not the one recorded or shows an earlier design. The new implement note asks for them.
- The spec and spec-reviewer notes ask for a frame per state and viewport the ACs name.

## [2.2.0] - 2026-12-20

### Added

- Design snapshots from Penpot: `web-e2e.md`, the ui skill and the notes take a Penpot board as they take a Figma
  frame (`ui-verify penpot snapshot`, `PENPOT_TOKEN`). `acproof lint` checks a Penpot snapshot as it checks a Figma one.
- A Figma snapshot takes the project's W3C tokens file with `--tokens` (and `--mode` for a file with colors per mode,
  as acproof-design writes it), so a failing color names its token.
- The evaluator note names `ui-verify figma image`, to look at the design beside the running page; advice, never a
  pass or fail.

### Changed

- `web-e2e.md` asks for `@acproof/ui-verify` 0.7.0 or later: its snapshots are format version 2, which earlier
  versions refuse.
- `acproof lint`'s messages for a missing snapshot or id no longer name Figma alone.

## [2.1.0] - 2026-12-19

### Added

- Design snapshots: a web app with a Figma design checks its screens against it with
  [ui-verify](https://github.com/ahmetatar/ui-verify) (`web-e2e.md`, Design snapshots; the ui skill). The spec's
  Contracts names each frame's snapshot with the test ids checked against it, and `acproof lint` fails a snapshot that
  does not exist, is not one, lies outside the test roots (approve would not lock it), or lacks one of those ids. The
  notes tell spec, spec-reviewer and the evaluator (`ui-verify compare`; its exit 3 is not a pass).

## [2.0.0] - 2026-12-17

### Changed

- Renamed with the core to acproof: the plugin `acproof-ui`, the npm package `@acproof/ui`, and acproof in place of
  fw everywhere. Needs acproof 1.0.0.
