import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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
    spec: `Anything a user sees is an e2e AC that drives the screen, with the accessibility identifiers (or data-testid) the Contracts section names. A screen with a Figma or Penpot design: Contracts has a line per frame, **Design:** then the snapshot's path and the test ids checked against it, each in backticks (\`e2e/acceptance/<feature>/design/<frame>.json\`: \`login-card\`, \`login-button\`), and the AC's test calls ui-verify's expectLayout and expectNoLayoutDefects with that snapshot. The frame's render, <frame>.png, lies beside it. Every text, image and icon the snapshot lists as uncovered gets a test id, or a line **Not checked:** with the snapshot's path, the layer (its name, or its node id when several share it) and why, each in backticks but the reason; the human approves those reasons with the spec. A state the design draws (hover, error, dark, another viewport) is a frame of its own; ask the human about one the ACs need and the design lacks. acproof lint fails a snapshot that does not exist, lies outside the test roots, lacks a test id the line checks, or has an element or uncovered layer no line accounts for.`,
    'spec-reviewer': `Screens: an e2e AC whose test does not drive the real screen, or relies on an element the Contracts section does not name by its accessibility identifier or data-testid. Design: an AC that says a screen matches the design while Contracts names no snapshot for it, or an element its test checks against the design that the Design line does not list, or one it lists that the test leaves out (only, skip, checks) without the spec saying so. A Not checked reason that does not hold: a layer the ACs are about, or "decoration" for a text a user reads. A state or viewport an AC names (an error, dark mode, mobile) with no frame, unless the spec says there is no design for it.`,
    implement: `A screen with a design snapshot (the Design line in Contracts): once it is built, and before acproof verify, with the app started as REFERENCES.md says, write its review image: \`npx ui-verify review --url <the screen's URL> --snapshot <design/frame.json> --design <design/frame.png> --out <features-dir>/<id>/review/<frame>.png\` (web-e2e.md, The review image, for a screen behind other steps). Commit it with its .json; again whenever the screen changes (unchanged, it is left alone). acproof check fails a built feature without it. Show the images in the PR's description: the human's look at them there is what says the screen looks right, never yours.`,
    evaluator: `The product has screens. For an e2e AC, and wherever the test leaves doubt, start the app and drive its screens exactly as REFERENCES.md's Start, Drive and Stop say, with the tools it names (a simulator, a browser), and see the Then on the screen of the running app. Prefer the accessibility tree or the page text over screenshots. Stop every app and simulator session you started. A screen with a design snapshot (the Design line in Contracts), where the test leaves doubt: \`npx ui-verify compare --url <the screen's URL> --snapshot <file>\` against the running app. Exit 1 lists measured differences; exit 3 (inconclusive) is not a pass. To look at the design beside the running page: \`npx ui-verify figma image --file <key> --node <frame id> --out <png>\` (needs FIGMA_TOKEN); it is advice, never a pass or fail. The same for the review images in the feature's review/ folder: name what looks different from the design (another icon, a picture, something added) in your notes for the human, and give no verdict on it.`,
  },

  specProblems(project, spec, text) {
    const roots = testRoots(project);
    const problems = [];
    const { refs, excluded } = designRefs(text);
    /** The snapshots that could be read, each with the ids its Design lines check. */
    const read = new Map();
    for (const ref of refs) {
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
      if (!read.has(ref.path)) read.set(ref.path, { at, snapshot: JSON.parse(json), ids: new Set() });
      for (const id of ref.ids) {
        read.get(ref.path).ids.add(id.name);
        if (!Object.hasOwn(elements, id.name)) {
          problems.push(`${id.line}:${id.column} checks \`${id.name}\` against \`${ref.path}\`, which does not have it (its layer in the design needs the marker #${id.name}, then a new snapshot)`);
        }
      }
    }
    for (const [path, { at, snapshot, ids }] of read) problems.push(...coverageProblems(project, path, at, snapshot, ids, excluded.filter((e) => e.path === path)));
    for (const e of excluded) {
      if (!refs.some((r) => r.path === e.path)) problems.push(`${e.line}:${e.column} says what is not checked of \`${e.path}\`, which no Design line names`);
    }
    return problems;
  },

  /** Every built feature's screens have the review image a human approves in the pull request, of the design as it is. */
  check(project) {
    const problems = [];
    for (const id of project.featureIds()) {
      const feature = project.feature(id);
      if (!project.exists(feature.report)) continue; // not verified yet: nothing to look at
      for (const path of new Set(designRefs(project.read(feature.spec)).refs.map((r) => r.path))) {
        const problem = reviewProblem(project, path, `${feature.dir}/review/${posix.basename(path, '.json')}`);
        if (problem) problems.push(`${id}: ${problem}`);
      }
    }
    return { problems, notes: [] };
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

/** The snapshot format that says what it leaves out (ui-verify 0.8.0). */
const COVERAGE_VERSION = 3;

/**
 * What of a design nothing accounts for: an element of the snapshot no Design line checks, or a layer it lists as
 * uncovered that no Not checked line gives a reason for.
 * @param {any} project @param {string} path the snapshot's @param {string} at where the spec first names it
 * @param {any} snapshot @param {Set<string>} ids checked against it
 * @param {Excluded[]} excluded its Not checked lines
 * @returns {string[]}
 */
function coverageProblems(project, path, at, snapshot, ids, excluded) {
  if (!(snapshot.version >= COVERAGE_VERSION) || !Array.isArray(snapshot.uncovered)) {
    return [`${at} names the design snapshot \`${path}\`, which does not say what of the design it leaves out (format version ${snapshot.version ?? 'unknown'}): take it again with @acproof/ui-verify 0.8.0 or later`];
  }
  const problems = [];
  const image = path.replace(/\.json$/, '.png');
  if (!project.exists(image)) problems.push(`${at} names the design snapshot \`${path}\` without the frame's render beside it, \`${image}\` (ui-verify figma image writes it; from Penpot, export the board as a PNG)`);
  const unchecked = Object.keys(snapshot.elements).filter((id) => !ids.has(id));
  if (unchecked.length) problems.push(`${at} leaves out elements \`${path}\` has: ${unchecked.map((id) => `\`${id}\``).join(', ')} (check them, or take the snapshot without them)`);

  const reasoned = new Set();
  for (const e of excluded) {
    if (!e.layers.length) problems.push(`${e.line}:${e.column} names no layer of \`${path}\` that is not checked`);
    if (!e.reason) problems.push(`${e.line}:${e.column} gives no reason why the layers of \`${path}\` are not checked`);
    for (const layer of e.layers) {
      const byId = snapshot.uncovered.filter((u) => u.nodeId === layer.name);
      const found = byId.length ? byId : snapshot.uncovered.filter((u) => u.name.trim() === layer.name);
      const where = `${layer.line}:${layer.column} says \`${layer.name}\` of \`${path}\` is not checked`;
      if (!found.length) problems.push(`${where}, which the snapshot does not list as uncovered`);
      else if (found.length > 1) problems.push(`${where}, and ${found.length} layers have that name: use their node ids (${found.map((u) => `\`${u.nodeId}\``).join(', ')})`);
      for (const u of found) reasoned.add(u.nodeId); // several: the line above already says so
    }
  }
  const open = snapshot.uncovered.filter((u) => !reasoned.has(u.nodeId));
  if (open.length) {
    problems.push(`${at} names the design snapshot \`${path}\`, which shows what nothing checks: ${open.map((u) => `${u.kind} \`${u.name}\` (${u.nodeId})`).join(', ')}. Name each layer with #<test id> and take the snapshot again, or add a line: **Not checked:** \`${path}\`: \`<layer>\`: <why>`);
  }
  return problems;
}

/** @param {string} abs @returns {string} sha256 of a file */
const sha256 = (abs) => createHash('sha256').update(readFileSync(abs)).digest('hex');

/**
 * Why a built screen's review image is not one a human can approve, or null. That it shows the page as it is now only
 * making it again can tell.
 * @param {any} project @param {string} path the snapshot's @param {string} review the image's path, without its ending
 */
function reviewProblem(project, path, review) {
  const design = path.replace(/\.json$/, '.png');
  let version;
  try {
    ({ version } = JSON.parse(project.read(path) ?? ''));
  } catch {
    return null; // acproof lint and the lock report a snapshot that is gone or broken
  }
  if (!(version >= COVERAGE_VERSION)) return null; // approved before there were review images
  if (!existsSync(project.abs(design))) return `the design's render \`${design}\` is gone, which the review image shows`;
  const make = `ui-verify review --snapshot ${path} --design ${design} --out ${review}.png --url <the screen's URL>, then commit it and verify again`;
  if (!project.exists(`${review}.png`) || !project.exists(`${review}.json`)) return `no review image of \`${path}\` for the human to approve (${review}.png and .json): ${make}`;
  let record;
  try {
    record = JSON.parse(project.read(`${review}.json`));
  } catch {
    return `${review}.json is not valid JSON: ${make}`;
  }
  if (record?.image !== sha256(project.abs(`${review}.png`))) return `${review}.png is not the image ${review}.json records: ${make}`;
  if (record.snapshot !== sha256(project.abs(path)) || record.design !== sha256(project.abs(design))) return `${review}.png shows an earlier design than \`${path}\`: ${make}`;
  return null;
}

/**
 * @typedef {{ name: string, line: number, column: number }} Named
 * @typedef {{ path: string, line: number, column: number, ids: Named[] }} DesignRef
 * @typedef {{ path: string, line: number, column: number, layers: Named[], reason: boolean }} Excluded
 */

/** What starts a line that says which layers of a design are not checked. */
const NOT_CHECKED = /^Not checked:/i;

/**
 * The design snapshots the spec's Contracts section names, each with the test ids after it in the same paragraph,
 * list item line or table cell: `e2e/acceptance/login/design/desktop.json`: `login-card`, `login-button`. A line that
 * starts with "Not checked:" names layers instead, then why: `<snapshot>`: `Divider`, `12:41`: decoration.
 * @param {string} text spec.md
 * @returns {{ refs: DesignRef[], excluded: Excluded[] }}
 */
function designRefs(text) {
  const refs = [];
  const excluded = [];
  const inline = (node) => {
    const leftOut = NOT_CHECKED.test(plain(node));
    let current = null;
    let words = ''; // since the last code span
    const walk = (n) => {
      if (n.type === 'inlineCode') {
        const { line, column } = n.position.start;
        const name = n.value.trim();
        const path = posix.normalize(name);
        words = '';
        if (SNAPSHOT.test(path)) {
          current = leftOut ? { path, line, column, layers: [], reason: false } : { path, line, column, ids: [] };
          (leftOut ? excluded : refs).push(current);
        } else if (current && leftOut) current.layers.push({ name, line, column });
        else if (current && TEST_ID.test(name)) current.ids.push({ name, line, column });
      } else if (n.type === 'text') {
        words += n.value;
        if (current && leftOut && /\p{L}{2,}/u.test(words) && current.layers.length) current.reason = true;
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
  return { refs, excluded };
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
