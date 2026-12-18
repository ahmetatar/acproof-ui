---
name: ui
description: 'Set up UI verification for a product with screens (iOS, Android, web): the stack contract, how the evaluator builds, starts, drives and stops the app in REFERENCES.md, and checking web screens against a Figma design. Use when setup reaches a product with screens, after acproof ext add ui, or when the evaluator cannot drive a screen. Triggers: "UI project", "iOS app", "web app", "Figma design", "simulator", "Playwright", "REFERENCES.md Start Drive Stop".'
---

# UI verification

The ui extension (`acproof ext add ui`) is for a product with screens a user drives. Its e2e ACs drive the real screen, and the evaluator checks what each Then says is on screen in the running app, as `REFERENCES.md` tells it (`acproof notes evaluator`).

1. With the setup skill, right after the human says what the product is: a stack contract in `stacks/` (next to this file) that fits is binding: its tools, layout, gates and `REFERENCES.md` entries are settled; ask only its Ask list. Contracts: `ios.md` (iOS app), `react-web.md`, `angular-web.md`, `next-web.md` (Node web apps; their e2e layer: `web-e2e.md`), `dotnet-mvc.md` (ASP.NET Core MVC). No contract fits: the setup skill's way (official template, choices asked one at a time).
2. `acproof ext add ui` put `## Start`, `## Drive` and `## Stop` into `REFERENCES.md`. Fill them: how to start the app and tell it is ready, how to reach each screen (simulator or browser, base URL, test accounts, seed data), how to stop it, as native commands or the evaluator's tool calls (a tool call is a valid Start). Name the tools the evaluator drives the screens with (`xcodebuild` and `simctl`, Playwright); one that is an MCP server goes in the project's `.mcp.json`, only when the stack contract or the human asks for it. Never invent a command.
3. Every element an AC checks gets an accessibility identifier (or `data-testid`), named in the spec's Contracts: the tests and the evaluator find it by that, not by its text or position.
4. A web app with a Figma design: the AC tests check its screens with ui-verify (`web-e2e.md`, Design snapshots). One frame per viewport; each element an AC checks has `#<test id>` in its layer name; `ui-verify figma snapshot` writes the snapshot into the feature's `design/` folder, with a `FIGMA_TOKEN` only the machine that makes it has (none set: ask the human to set it or to make the snapshot); the spec's Contracts names the snapshot with those ids; the AC's test calls `expectLayout` and `expectNoLayoutDefects`.
5. Run Start, Drive and Stop from a clean checkout until they work, then go on with the setup skill. A design system for these screens is the design extension: `acproof ext add design`, then the design skill.
