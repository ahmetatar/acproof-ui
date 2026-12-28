# The ui extension

An extension of [acproof](https://github.com/ahmetatar/acproof) for a product with screens a user
drives (an iOS or Android app, a web app). Its e2e ACs drive the real screen, and the evaluator starts the app and
drives it (a simulator, a browser) to see what each Then says, as `REFERENCES.md`'s Start, Drive and Stop tell it.

```
/plugin install acproof-ui@acproof
acproof ext add ui
```

The plugin brings the code and the ui skill (with the UI stack contracts: `skills/ui/stacks/`). `acproof ext add ui`
writes `"ui": { "version": "<installed>" }` into `.acproof/config.json` and adds Start, Drive and Stop to
`REFERENCES.md`; `acproof notes <skill or agent>` prints what it adds to the setup and spec skills, the spec reviewer
and the evaluator. CI installs the same version next to acproof (`acproof ext packages`).

A web app with a Figma or Penpot design checks its screens against it with
[ui-verify](https://github.com/ahmetatar/ui-verify): the spec's Contracts names the frame's snapshot and the test ids
checked against it (``- **Design:** `e2e/acceptance/login/design/desktop.json`: `login-card`, `login-button` ``),
and `acproof lint` fails a snapshot that does not exist, lies outside the test roots or lacks one of those ids, and a text,
image or icon of the design that neither has a test id nor a **Not checked:** line with a reason. Once built, each screen
has a review image, the design and the page side by side, for the human to approve in the pull request; `acproof check`
fails a built feature without it (`skills/ui/stacks/web-e2e.md`, Design snapshots).

Tests: `npm test`, against a checkout of acproof in `../acproof` or `ACPROOF_ROOT`. Changes go under "Unreleased" in
`CHANGELOG.md`. A release is `gh workflow run bump.yml`: it takes the version from that section, runs the tests, pushes
the tag `v<version>`, publishes `@acproof/ui` to npm and creates the GitHub release.
