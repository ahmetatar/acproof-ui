import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { makeRepo, specText } from './acproof.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

describe('the ui extension', () => {
  let repo;
  beforeEach(() => {
    repo = makeRepo();
  });
  afterEach(() => repo.cleanup());

  it('adds Start, Drive and Stop to REFERENCES.md, once', () => {
    const r = repo.acproof(['ext', 'add', 'ui']);
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, new RegExp(`^Turned on the ui extension ${version.replaceAll('.', '\\.')}[\\s\\S]*Added Start, Drive and Stop to docs/features/REFERENCES\\.md`));
    const refs = repo.read('docs/features/REFERENCES.md');
    assert.match(refs, /## Exercise[\s\S]*## Start[\s\S]*## Drive[\s\S]*## Stop[\s\S]*## Limits/);
    repo.acproof(['ext', 'remove', 'ui']);
    const again = repo.acproof(['ext', 'add', 'ui']);
    assert.match(again.out, /has its Drive section already: fill it with the ui skill/);
    assert.equal(repo.read('docs/features/REFERENCES.md'), refs);
  });

  it('adds its notes for the skills and the evaluator', () => {
    repo.acproof(['ext', 'add', 'ui']);
    assert.match(repo.acproof(['notes', 'evaluator']).out, /^## The ui extension\n\nThe product has screens\./);
    for (const name of ['setup', 'spec', 'spec-reviewer']) assert.match(repo.acproof(['notes', name]).out, /^## The ui extension\n\n/, name);
    assert.equal(repo.acproof(['notes', 'implement']).out, 'No extension this project uses adds to implement.\n');
  });

  it('tells spec, spec-reviewer and the evaluator about design snapshots', () => {
    repo.acproof(['ext', 'add', 'ui']);
    assert.match(repo.acproof(['notes', 'spec']).out, /\*\*Design:\*\* then the snapshot's path and the test ids[\s\S]*expectLayout and expectNoLayoutDefects/);
    assert.match(repo.acproof(['notes', 'spec-reviewer']).out, /matches the design while Contracts names no snapshot/);
    assert.match(repo.acproof(['notes', 'evaluator']).out, /npx ui-verify compare --url <the screen's URL> --snapshot <file>.*exit 3 \(inconclusive\) is not a pass.*ui-verify figma image .*advice, never a pass or fail/);
  });
});

describe('design snapshots in a spec', () => {
  // A snapshot ui-verify wrote from a real Figma file (ui-verify's test/fixtures/snapshots/login-desktop.recorded.json).
  const SNAPSHOT = readFileSync(new URL('./fixtures/login-desktop.json', import.meta.url), 'utf8');
  const PATH = 'tests/login/design/desktop.json';
  let repo;
  beforeEach(() => {
    repo = makeRepo();
    repo.acproof(['ext', 'add', 'ui']);
    repo.write(PATH, SNAPSHOT);
  });
  afterEach(() => repo.cleanup());

  /** acproof lint of a feature whose Contracts section is `contracts` (line 14 on). */
  const lint = (contracts, extra = {}) => {
    repo.write('docs/features/login/spec.md', specText('login', { contracts, ...extra }));
    return repo.acproof(['lint', 'login']);
  };

  it('a snapshot that has the ids the line checks is clean, and acproof approve takes it', () => {
    const r = lint(`- **Design:** \`${PATH}\`: \`login-card\`, \`login-button\`\n- The file feature.txt.`);
    assert.equal(r.code, 0, r.out + r.err);
    repo.write('tests/login.sh', 'grep -q on feature.txt\n'); // fails until built, as approve wants
    const a = repo.acproof(['approve', 'login']);
    assert.equal(a.code, 0, a.out + a.err);
  });

  it('fails an id the snapshot does not have, at its position', () => {
    const r = lint(`- **Design:** \`${PATH}\`: \`login-card\`, \`signup-button\``);
    assert.equal(r.code, 1);
    assert.match(r.out + r.err, new RegExp(`14:64 checks \`signup-button\` against \`${PATH}\`, which does not have it \\(its layer in the design needs the marker #signup-button, then a new snapshot\\)`));
    assert.doesNotMatch(r.out + r.err, /`login-card` against/);
  });

  it('fails a snapshot that does not exist, and acproof approve refuses the spec', () => {
    repo.rm(PATH);
    const r = lint(`**Design:** \`${PATH}\`: \`login-card\``);
    assert.equal(r.code, 1);
    assert.match(r.out + r.err, new RegExp(`14:13 names the design snapshot \`${PATH}\`, which does not exist \\(ui-verify figma snapshot or penpot snapshot writes it\\)`));
    repo.write('tests/login.sh', 'grep -q on feature.txt\n'); // fails until built, as approve wants
    const a = repo.acproof(['approve', 'login']);
    assert.notEqual(a.code, 0);
    assert.match(a.out + a.err, /which does not exist/);
  });

  it('fails a snapshot outside the test roots, which approve would not lock', () => {
    repo.write('design/desktop.json', SNAPSHOT);
    const r = lint('**Design:** `design/desktop.json`: `login-card`');
    assert.equal(r.code, 1);
    assert.match(r.out + r.err, /14:13 names the design snapshot `design\/desktop\.json` outside the test roots \(testRoots in config\.json\): acproof approve would not lock it with the tests/);
  });

  it('a folder that only starts with a root\'s name is outside it', () => {
    repo.write('tests-old/design/desktop.json', SNAPSHOT);
    assert.match(lint('**Design:** `tests-old/design/desktop.json`: `login-card`').err, /`tests-old\/design\/desktop\.json` outside the test roots/);
  });

  it('reads a path in a table cell with the ids in that cell', () => {
    const r = lint(`| Frame | Ids |\n| --- | --- |\n| Desktop | \`${PATH}\`: \`signup-button\` |`);
    assert.equal(r.code, 1);
    assert.match(r.err, /16:48 checks `signup-button` against/);
  });

  it('reads a path through .. as where it leads', () => {
    repo.write('design/desktop.json', SNAPSHOT);
    const r = lint('**Design:** `tests/../design/desktop.json`: `login-card`');
    assert.equal(r.code, 1);
    assert.match(r.out + r.err, /names the design snapshot `design\/desktop\.json` outside the test roots/);
  });

  it('fails a file that is not JSON, or not a snapshot', () => {
    repo.write(PATH, '{ "elements": ');
    assert.match(lint(`**Design:** \`${PATH}\`: \`login-card\``).err, new RegExp(`\`${PATH}\`, which is not valid JSON \\(`));
    for (const json of ['{ "version": 1 }', '{ "elements": [] }', '{ "elements": null }', '[]']) {
      repo.write(PATH, json);
      const r = lint(`**Design:** \`${PATH}\`: \`login-card\``);
      assert.equal(r.code, 1, json);
      assert.match(r.err, /which is not a ui-verify snapshot \(no "elements"\)/, json);
    }
  });

  it('fails a snapshot named with no test id after it', () => {
    const r = lint(`**Design:** \`${PATH}\` holds the login screen.`);
    assert.equal(r.code, 1);
    assert.match(r.err, /14:13 names the design snapshot `tests\/login\/design\/desktop\.json` without the test ids checked against it/);
  });

  it('takes as ids only plain names after the path, on its line, in Contracts', () => {
    const contracts = [
      `**Design:** \`${PATH}\`: \`login-card\` in \`color.accent.default\`, \`GET /login\``, // a token, a route: not ids
      '',
      '`signup-button` is checked elsewhere.', // another paragraph: not checked against it
      '',
      `| Frame | Ids |\n| --- | --- |\n| \`${PATH}\` \`email-field\` | \`signup-title\` |`, // one cell: email-field only
    ].join('\n');
    const r = lint(contracts);
    assert.equal(r.code, 0, r.out + r.err);
    repo.write('docs/features/login/spec.md', specText('login', { contracts }).replace('Something useful.', `\`${PATH}\`: \`signup-button\``));
    assert.equal(repo.acproof(['lint', 'login']).code, 0); // Goal is not Contracts
  });

  it('checks every snapshot the section names, each against its own ids', () => {
    repo.write('tests/login/design/mobile.json', JSON.stringify({ elements: { 'login-card': {} } }));
    const r = lint(`- \`${PATH}\`: \`login-button\`\n- \`tests/login/design/mobile.json\`: \`login-card\`, \`login-button\``);
    assert.equal(r.code, 1);
    assert.match(r.err, /15:51 checks `login-button` against `tests\/login\/design\/mobile\.json`/);
    assert.doesNotMatch(r.err, /desktop\.json/);
  });

  it('takes a version 2 snapshot from Penpot as it takes a Figma one', () => {
    // ui-verify's test/fixtures/snapshots/penpot-login-desktop.recorded.json, read from a real Penpot board.
    repo.write(PATH, readFileSync(new URL('./fixtures/penpot-login-desktop.json', import.meta.url), 'utf8'));
    assert.equal(lint(`**Design:** \`${PATH}\`: \`login-card\`, \`login-button\``).code, 0);
    const r = lint(`**Design:** \`${PATH}\`: \`signup-button\``);
    assert.equal(r.code, 1);
    assert.match(r.err, /checks `signup-button` against `tests\/login\/design\/desktop\.json`, which does not have it/);
  });

  it('leaves a project without the ui extension alone', () => {
    repo.acproof(['ext', 'remove', 'ui']);
    repo.rm(PATH);
    assert.equal(lint(`**Design:** \`${PATH}\`: \`login-card\``).code, 0);
  });
});
