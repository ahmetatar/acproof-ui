import { writeFileSync } from 'node:fs';
import { posix } from 'node:path';

/**
 * The ui extension: the product has screens a user drives (an iOS or Android app, a web app). The evaluator builds,
 * starts and drives the running app (a simulator, a browser) to check what each AC says is on screen, as REFERENCES.md
 * tells it. Its ui skill sets that up and holds the contracts of the UI stacks.
 */

/** What acproof ext add ui puts into REFERENCES.md (before ## Limits) when it has no ## Drive section yet. */
const SECTIONS = `
## Start

\`\`\`sh
<native command or evaluator tool call that starts the app, and how to tell it is ready (URL answers, screen element appears)>
\`\`\`

## Drive

<How to reach a screen: base URL, simulator or device, test accounts, seed data. Name the tools: XcodeBuildMCP,
Playwright, simctl, adb. Prefer reading the accessibility tree or page text over screenshots.>

## Stop

\`\`\`sh
<command>
\`\`\`
`;

/** The acproof extension API it is written for. */
export const api = 1;

/** acproof's typed-markdown (its sdk): the spec's Markdown tree. */
let tmd;

/** The extension, given acproof's sdk. */
export default (sdk) => {
  ({ tmd } = sdk);
  return extension;
};

const extension = {
  name: 'ui',
  summary: 'UI verification: the evaluator starts the app and drives its screens (simulator, browser)',

  notes: {
    setup: `The product has screens a user drives. The ui skill sets up how the evaluator starts and drives them (REFERENCES.md: Start, Drive, Stop, and the tools) and holds the UI stacks' contracts (iOS; React, Angular, Next.js and ASP.NET Core MVC web apps). A design system is the design extension (acproof ext add design). A web app with a Figma or Penpot design checks its screens against it with ui-verify (the ui skill; web-e2e.md, Design snapshots).`,
    spec: `Anything a user sees is an e2e AC that drives the screen, with the accessibility identifiers (or data-testid) the Contracts section names. A screen with a Figma or Penpot design: Contracts has a line per frame, **Design:** then the snapshot's path and the test ids checked against it, each in backticks (\`e2e/acceptance/<feature>/design/<frame>.json\`: \`login-card\`, \`login-button\`), and the AC's test calls ui-verify's expectLayout and expectNoLayoutDefects with that snapshot. acproof lint fails a snapshot that does not exist, lies outside the test roots, or lacks a test id the line checks.`,
    'spec-reviewer': `Screens: an e2e AC whose test does not drive the real screen, or relies on an element the Contracts section does not name by its accessibility identifier or data-testid. Design: an AC that says a screen matches the design while Contracts names no snapshot for it, or an element its test checks against the design that the Design line does not list.`,
    evaluator: `The product has screens. For an e2e AC, and wherever the test leaves doubt, start the app and drive its screens exactly as REFERENCES.md's Start, Drive and Stop say, with the tools it names (a simulator, a browser), and see the Then on the screen of the running app. Prefer the accessibility tree or the page text over screenshots. Stop every app and simulator session you started. A screen with a design snapshot (the Design line in Contracts), where the test leaves doubt: \`npx ui-verify compare --url <the screen's URL> --snapshot <file>\` against the running app. Exit 1 lists measured differences; exit 3 (inconclusive) is not a pass. To look at the design beside the running page: \`npx ui-verify figma image --file <key> --node <frame id> --out <png>\` (needs FIGMA_TOKEN); it is advice, never a pass or fail.`,
  },

  specProblems(project, spec, text) {
    const roots = testRoots(project);
    const problems = [];
    for (const ref of designRefs(text)) {
      const at = `${ref.line}:${ref.column}`;
      if (!roots.some((r) => ref.path === r || ref.path.startsWith(`${r}/`))) {
        problems.push(`${at} names the design snapshot \`${ref.path}\` outside the test roots (testRoots in config.json): acproof approve would not lock it with the tests`);
        continue;
      }
      if (!ref.ids.length) problems.push(`${at} names the design snapshot \`${ref.path}\` without the test ids checked against it (\`${ref.path}\`: \`<test id>\`, ...)`);
      const json = project.read(ref.path);
      if (json == null) {
        problems.push(`${at} names the design snapshot \`${ref.path}\`, which does not exist (ui-verify figma snapshot or penpot snapshot writes it)`);
        continue;
      }
      let elements;
      try {
        elements = JSON.parse(json).elements;
      } catch (e) {
        problems.push(`${at} names the design snapshot \`${ref.path}\`, which is not valid JSON (${e.message})`);
        continue;
      }
      if (elements === null || typeof elements !== 'object' || Array.isArray(elements)) {
        problems.push(`${at} names the design snapshot \`${ref.path}\`, which is not a ui-verify snapshot (no "elements")`);
        continue;
      }
      for (const id of ref.ids) {
        if (!Object.hasOwn(elements, id.name)) {
          problems.push(`${id.line}:${id.column} checks \`${id.name}\` against \`${ref.path}\`, which does not have it (its layer in the design needs the marker #${id.name}, then a new snapshot)`);
        }
      }
    }
    return problems;
  },

  onAdd(project) {
    const rel = project.referencesPath;
    const text = project.read(rel);
    if (text == null) return [`No ${rel}: acproof init writes it; then add its Start, Drive and Stop (ui skill).`];
    if (/^## Drive\s*$/m.test(text)) return [`${rel} has its Drive section already: fill it with the ui skill.`];
    const limits = text.search(/^## Limits\s*$/m);
    const next = limits === -1 ? `${text.trimEnd()}\n${SECTIONS}` : `${text.slice(0, limits)}${SECTIONS.trimStart()}\n${text.slice(limits)}`;
    writeFileSync(project.abs(rel), next);
    return [`Added Start, Drive and Stop to ${rel}: fill them with the ui skill.`];
  },
};

/** A design snapshot in a spec: a JSON file in a design/ folder (web-e2e.md: e2e/acceptance/<feature>/design/<frame>.json). */
const SNAPSHOT = /(?:^|\/)design\/[^/\s]+\.json$/;

/** A test id checked against it: a data-testid or accessibility identifier (no dots, so a token name is not one). */
const TEST_ID = /^[A-Za-z0-9_-]+$/;

/**
 * The design snapshots the spec's Contracts section names, each with the test ids after it in the same paragraph,
 * list item line or table cell: `e2e/acceptance/login/design/desktop.json`: `login-card`, `login-button`.
 * @param {string} text spec.md
 * @returns {Array<{ path: string, line: number, column: number, ids: Array<{ name: string, line: number, column: number }> }>}
 */
function designRefs(text) {
  const refs = [];
  const inline = (node) => {
    let current = null;
    const walk = (n) => {
      if (n.type === 'inlineCode') {
        const { line, column } = n.position.start;
        const value = posix.normalize(n.value.trim());
        if (SNAPSHOT.test(value)) refs.push((current = { path: value, line, column, ids: [] }));
        else if (current && TEST_ID.test(value)) current.ids.push({ name: value, line, column });
      }
      for (const child of n.children ?? []) walk(child);
    };
    walk(node);
  };
  const block = (node) => {
    if (node.type === 'paragraph' || node.type === 'tableCell' || node.type === 'heading') inline(node);
    else for (const child of node.children ?? []) block(child);
  };
  let contracts = false;
  for (const node of tmd.parse(text).children) {
    if (node.type === 'heading' && node.depth <= 2) contracts = node.depth === 2 && plain(node) === 'Contracts';
    else if (contracts) block(node);
  }
  return refs;
}

/** A node's text, without its formatting. */
function plain(node) {
  return node.type === 'text' || node.type === 'inlineCode' ? node.value : (node.children ?? []).map(plain).join('').trim();
}

/** testRoots in config.json, as acproof reads them (no `./`, no trailing `/`). */
function testRoots(project) {
  const roots = project.config.testRoots;
  if (!Array.isArray(roots)) return [];
  return roots.map((r) => String(r).trim().replace(/^\.\//, '').replace(/\/+$/, '')).filter(Boolean);
}
