# AGENTS.md

## Purpose

This file is the contributor guide for `virtual-magnetic-poetry`. It is written for both human contributors and coding agents working in this repository.

Use this document for workflow, guardrails, and code organization. Keep product overview and basic setup in `README.md`.

## Project Overview

- Stack: React + Vite
- Current app entry points:
  - `src/main.jsx` boots the React app
  - `src/App.jsx` contains the main UI shell and interaction logic
  - `src/styles.css` contains the shared app styling
- The app is currently a client-side prototype with local browser persistence

## Local Workflow

- Install dependencies with `npm install`
- Start the app with `npm run dev`
- Create a production build with `npm run build`
- Use `npm run preview` only when a production build needs a quick local smoke test

## Shell And Dev Server Guidance

- Contributors may use either PowerShell or Bash. The repository does not depend on one shell.
- `npm` and `git` commands work the same in either shell, but file operations and environment variable syntax differ.
- For normal collaboration, the human should usually keep the dev server running in their own terminal.
- Coding agents should avoid repeatedly starting long-running local servers when the human already has one open.
- If a command needs a long-running watch process or background process, prefer having the human run it locally.

## Safe Collaboration Rules

- Prefer small, behavior-focused changes.
- Do not refactor unrelated code while implementing a requested change.
- Keep current UI behavior stable unless the task explicitly asks for a behavior change.
- Do not commit generated output such as `dist/` unless the project intentionally adopts that workflow.
- Do not delete or rewrite user changes without clear instruction.
- If a task affects drag/drop behavior or persistence, call out the expected manual browser checks.

## Code Organization

- Keep the current structure while the app remains small:
  - `src/App.jsx` for the main composition and app-specific interaction logic
  - `src/main.jsx` for bootstrap only
  - `src/styles.css` for shared styling
- Extract code when file size or duplication starts making changes harder to reason about:
  - move reusable UI pieces into `src/components`
  - move shared helpers into `src/lib` or `src/utils`
  - move shared constants or future types into dedicated modules
- Avoid premature abstraction. Only extract once a pattern is clearly reused or the current file becomes hard to maintain.

## Quality Baseline

- Before merging meaningful changes, run `npm run build`
- After UI changes, manually verify the app in the browser
- After drag/drop changes, manually verify:
  - pool import still works
  - dragging from pool to workspace creates a copy
  - dragging within workspace repositions blocks correctly
  - dragging from workspace back to the pool removes the block
  - refresh still restores the saved state when expected
- Heavy tooling such as CI, linting, formatting enforcement, or broad automated tests can be added later when the app grows or quality risk increases

## Documentation Expectations

- Keep `README.md` concise and project-facing
- Keep `AGENTS.md` operational and contributor-facing
- Put future feature planning in `ROADMAP.md` or GitHub Issues instead of expanding `AGENTS.md` into a backlog
- Update this file when workflow expectations or repo structure meaningfully change