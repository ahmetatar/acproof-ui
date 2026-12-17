import { writeFileSync } from 'node:fs';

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

/** The extension (it needs nothing of acproof's sdk). */
export default () => extension;

const extension = {
  name: 'ui',
  summary: 'UI verification: the evaluator starts the app and drives its screens (simulator, browser)',

  notes: {
    setup: `The product has screens a user drives. The ui skill sets up how the evaluator starts and drives them (REFERENCES.md: Start, Drive, Stop, and the tools) and holds the UI stacks' contracts (iOS; React, Angular, Next.js and ASP.NET Core MVC web apps). A design system is the design extension (acproof ext add design).`,
    spec: `Anything a user sees is an e2e AC that drives the screen, with the accessibility identifiers (or data-testid) the Contracts section names.`,
    'spec-reviewer': `Screens: an e2e AC whose test does not drive the real screen, or relies on an element the Contracts section does not name by its accessibility identifier or data-testid.`,
    evaluator: `The product has screens. For an e2e AC, and wherever the test leaves doubt, start the app and drive its screens exactly as REFERENCES.md's Start, Drive and Stop say, with the tools it names (a simulator, a browser), and see the Then on the screen of the running app. Prefer the accessibility tree or the page text over screenshots. Stop every app and simulator session you started.`,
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
