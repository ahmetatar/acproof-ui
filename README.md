# The ui extension

An extension of [feature-workflow](https://github.com/ahmetatar/feature-workflow) for a product with screens a user
drives (an iOS or Android app, a web app). Its e2e ACs drive the real screen, and the evaluator starts the app and
drives it (a simulator, a browser) to see what each Then says, as `REFERENCES.md`'s Start, Drive and Stop tell it.

```
/plugin install fw-ui@feature-workflow
fw ext add ui
```

The plugin brings the code and the ui skill (with the UI stack contracts: `skills/ui/stacks/`). `fw ext add ui` writes
`"ui": { "version": "<installed>" }` into `.feature-workflow/config.json` and adds Start, Drive and Stop to
`REFERENCES.md`; `fw notes <skill or agent>` prints what it adds to the setup and spec skills, the spec reviewer and
the evaluator. CI installs the same version next to fw (`fw ext packages`).

Tests: `npm test`, against a checkout of fw in `../feature-workflow` or `FW_ROOT`. A release is a tag `v<version>`
matching `package.json` and `.claude-plugin/plugin.json`.
