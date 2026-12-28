# The e2e layer of the Node web stacks

`react-web.md`, `angular-web.md` and `next-web.md` share this. Each one gives its own `<port>` and `<serve>`, the command
that serves the app in development (`npm run dev -- --port <port>` and so on). Every AC is `e2e`, and Playwright Test
runs it in Chromium. An AC about an endpoint uses Playwright's `request` fixture in the same kind of test.

## Layout

```
e2e/
  playwright.config.ts      the AC tests' runner config (below); every Run names it
  strict-reporter.ts        fails a run that skipped a test or ran none (below)
  helpers/                  helpers and fixtures the AC tests share
  acceptance/<feature>/<name>.spec.ts   one AC test each; only acproof runs them
```

`test-results/` (Playwright's output, kept out of `e2e/`) goes in `.gitignore`. The app's own tsconfig, linter and
unit test runner never include `e2e/`. An AC test drives the page by `data-testid` and imports nothing from the app.

`e2e/playwright.config.ts`, with the stack's `<port>` and `<serve>`:

```ts
import { defineConfig, devices } from '@playwright/test';

// The AC tests' runner config: every Run passes it (-c e2e/playwright.config.ts), so no config outside e2e/ is read.
// The tests start their own app on this port, apart from the one Start in REFERENCES.md runs.
const port = <port>;

export default defineConfig({
  testDir: './acceptance',
  outputDir: '../test-results',
  reporter: [['list'], ['./strict-reporter.ts']],
  forbidOnly: true,
  retries: 0,
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `<serve>`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
```

`e2e/strict-reporter.ts`:

```ts
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

/**
 * Fails the run unless a test ran and every test passed. Playwright passes a run whose tests were skipped
 * (test.skip, test.fixme); acproof needs the exit code to say the AC's tests ran and passed.
 */
export default class StrictReporter implements Reporter {
  private passed = 0;
  private notPassed = 0;

  onTestEnd(_test: TestCase, result: TestResult) {
    if (result.status === 'passed') this.passed++;
    else this.notPassed++;
  }

  onEnd(result: FullResult) {
    if (result.status === 'passed' && (this.passed === 0 || this.notPassed > 0)) {
      console.error(`strict-reporter: ${this.passed} passed, ${this.notPassed} skipped or not run: the run fails`);
      return { status: 'failed' as const };
    }
  }
}
```

## Gates and AC tests

`@playwright/test` is a devDependency at an exact version. `testRoots`: `["e2e"]`. `runTarget`: `"{path}"`.
`watchPaths`: `[]`. `regression`: `[]` (CI runs the done features' AC tests). `retest`: `[]` (CI runs every AC type).

An AC's Run is `node_modules/.bin/playwright test -c e2e/playwright.config.ts e2e/acceptance/<feature>/<name>.spec.ts`.
It calls the binary, not `npx` or an npm script, so no `package.json` script or `.npmrc` stands in for it. A
`playwright.config.ts` at the root is never read. Its exit code: 0 when the tests passed; 1 for a failing assertion,
a test that does not load, a missing file, a file with no test, a skipped or `fixme` test (the reporter; Playwright
alone exits 0 there), and a test that ends its worker process.

No gate builds, type-checks or runs `e2e/`: an approved feature's AC tests fail until it is built, and a gate that ran
them would fail every other feature too (`acproof approve` refuses such a gate). A linter that only reads them may cover
them.

## Design snapshots

When the product has a Figma or Penpot design, the AC tests check its screens against it with
[ui-verify](https://github.com/ahmetatar/ui-verify): `@acproof/ui-verify` 0.8.0 or later is a devDependency at an exact
version (`npm install --save-dev --save-exact @acproof/ui-verify`). Snapshots are format version 3; it
refuses earlier ones.

- One frame (Figma) or board (Penpot) per viewport. Each element an AC checks has the marker `#<test id>` in its layer
  name (`Primary CTA #login-button`): the same id as its `data-testid` and the spec's Contracts.
- The snapshot is `e2e/acceptance/<feature>/design/<frame>.json`, made on a machine with the design tool's token:
  - Figma: `FIGMA_TOKEN=… npx ui-verify figma snapshot --file <key> --node <frame id> --ids <test ids> --out <that path>`.
    When the project keeps a W3C tokens file, add `--tokens <tokens.json>` so a failing color names its token; a file
    that gives colors per mode (`"$value": { "light": …, "dark": … }`) also needs `--mode <the mode the frame is drawn in>`.
  - Penpot: `PENPOT_TOKEN=… npx ui-verify penpot snapshot --link '<the board's "Copy link">' --ids <test ids> --out <that path>`
    (`PENPOT_URL` for a self-hosted instance when ids are given without `--link`). Colors carry the Penpot tokens
    applied to them; `--tokens` is Figma's only.

  The frame's render lies beside it, `design/<frame>.png`: `FIGMA_TOKEN=… npx ui-verify figma image --file <key>
  --node <frame id> --out <that path>`; from Penpot, the board exported as a PNG by hand (its API renders none for a
  token).

  Both are inside the test root, so `acproof approve` locks them with the tests. The token is only on that machine; never
  in the repository, and CI has none (the tests read the snapshot, never the design tool).
- Contracts names it with the ids checked against it, one line per frame:
  ``- **Design:** `e2e/acceptance/login/design/desktop.json`: `login-card`, `login-button` ``. `acproof lint` fails
  one that does not exist, is outside the test roots, lacks one of those ids, or has an element no Design line names.
- The snapshot lists as `uncovered` the texts, images and icons of the frame that no named layer stands for (the command
  prints them; a named card does not stand for an unnamed title in it). `acproof lint` fails until each has a marker, or
  a line in Contracts says why it is not checked, with its layer name, or its node id when several share the name:
  ``- **Not checked:** `e2e/acceptance/login/design/desktop.json`: `Forgot`, `12:42`: links of the next feature``. Of a
  list's repeated component only one row is read.
- A state the design draws (hover, error, dark, mobile) is a frame and a snapshot of its own; the test brings the page
  into that state first.
- The AC's test sets the frame's viewport and checks the snapshot:

```ts
import { test } from '@playwright/test';
import { expectLayout, expectNoLayoutDefects } from '@acproof/ui-verify';

test('the login screen matches the design', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); // the frame's size (the snapshot's "frame")
  await page.goto('/login');
  await expectLayout(page, 'e2e/acceptance/login/design/desktop.json', { only: ['login-card', 'login-button'] });
  await expectNoLayoutDefects(page);
});
```

The path is from the project folder, where the Run starts Playwright. A failure is a measured difference
(`login-button box.width: 180, expected 160 ±3 (20 off)`); what ui-verify cannot read fails as inconclusive, so the
test narrows it with `skip` (an image fill) rather than leaving it out; an overlap the design means goes in
`expectNoLayoutDefects`'s `allowOverlap`, and an element it covers with something unnamed in `allowCovered`. The design changed: a new snapshot is a change
to the approved tests, as any test change is.

### The review image

No check says whether a screen looks right, or shows the right icon or picture: the human does, in the pull request. Once
the screen is built and before `acproof verify`, with the app running:

`npx ui-verify review --url <the screen's URL> --snapshot <design/frame.json> --design <design/frame.png> --out
docs/features/<feature>/review/<frame>.png` (the project's features folder)

writes the design and the page side by side, and a record beside it. Commit both. While neither side changes it leaves
them alone, so the human is asked again only for a screen that changed; `acproof check` fails a built feature whose image
is missing or shows an earlier design. The page must look the same on every run: fixed seed data, no clock. A screen
behind a login or other steps: a script that opens it at the frame's size and calls `writeReview(page, { snapshot, design,
out })` from `@acproof/ui-verify`.

## REFERENCES.md

- Build: `npm ci && npx playwright install chromium`, then the stack's build.
- Start: the stack's serve command on its own port (not the tests' one), ready when `curl -fsS localhost:<port>/`
  answers 200.
- Drive: base URL, seed data and test accounts. Playwright from the project folder:
  `node --input-type=module -e "import { chromium } from '@playwright/test'; …"`. Find elements by `data-testid` and
  read their text or `page.locator('body').ariaSnapshot()` (the accessibility tree) rather than screenshots. An e2e
  AC's own test: its Run.
- Stop: SIGTERM to the process Start ran (Ctrl-C).

## CI

In `ci.acproof.yml`: `actions/setup-node` with `node-version-file: package.json` (it reads `engines.node`), then
`npm ci && npx playwright install --with-deps chromium`. One job until the e2e tests outgrow it (acproof's
`docs/reference.md`, "Parallel CI parts").
