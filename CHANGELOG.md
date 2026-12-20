# Changelog

All notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Versions before 2.0.0, released as
the fw-ui plugin, are in the git history.

## [Unreleased]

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
