# timespan — v1 design

Date: 2026-12-24 · Issue: #1 · Status: awaiting approval

## Intent

timespan turns a project schedule into a clean visual to drop into proposals and status reports. The user enters **phases** (optionally containing **tasks**) and **milestones**; the app renders them as a **monthly calendar** and a **Gantt timeline**, and exports either view as **PNG** or **PDF**.

It is primarily a personal tool for its author. A public product later is possible but unlikely: don't design for it, don't rule it out.

References (in `assets/`):
- `reference-calendar.png` — the target calendar look: month cards side by side (dark navy header with month + year, weekday row Seg–Dom, day cells as rounded tiles filled with the phase color, weekends included), and a legend card listing each phase with its date range.
- `reference-gantt.png` — a project-management tool's Gantt. Borrow only the timeline idea: summary bars over nested task bars, month/year axis, a vertical "today/milestone" line, diamond milestones. Ignore its avatars, comments, WBS numbers and toolbar.

## Goals

- Enter a schedule in a **table/form** with a **live preview** of both views.
- **Calendar view**: month grid, days colored by phase, milestones marked, legend.
- **Gantt view**: phases as summary bars with their tasks nested, concurrent work visible at a glance, milestones as diamonds with vertical lines.
- **Export** each view separately to PNG and PDF (A4 landscape), title and legend included.
- **Four languages**: pt-BR, English, Spanish, French — chosen per schedule; affects month/weekday names and date formats in the views and exports. Week starts Monday by default.
- **Persistence without a backend**: autosave to the browser; download/upload a schedule as a JSON file.
- Static site deployed to **GitHub Pages** from repo `Mauricio-Mafra/timespan` at `https://mauricio-mafra.github.io/timespan/` (Vite `base: '/timespan/'`). The repo is private today; the user will make it public before the deploy feature (Pages on a private repo needs a paid plan).

## Non-goals (v1)

- Accounts, sharing, collaboration, any server.
- Assignees, comments, progress %, dependencies, task tracking of any kind.
- Drag-to-edit on the calendar/Gantt (planned for later — see "Later").
- Kanban view.

## Anti-goals

- Becoming a project-management tool (the first reference image is a PM tool; we borrow only its timeline look).
- Exports that look like screenshots of a web app: the export must look like a designed document graphic.
- Data model or rendering that would need a rewrite to add direct manipulation later.

## Data model

```ts
type ISODate = string            // 'YYYY-MM-DD', calendar dates, no time zone
type Locale = 'pt-BR' | 'en' | 'es' | 'fr'

interface Schedule {
  version: 1
  id: string
  title: string
  locale: Locale
  weekStartsOn: 1 | 0            // 1 = Monday (default), 0 = Sunday
  phases: Phase[]                // ordered as the user ordered them
  milestones: Milestone[]
  updatedAt: string              // ISO timestamp
}

interface Phase {
  id: string
  name: string
  start: ISODate
  end: ISODate                   // inclusive
  color: string                  // from preset palette or custom hex
  tasks: Task[]                  // may be empty
}

interface Task { id: string; name: string; start: ISODate; end: ISODate }

interface Milestone { id: string; name: string; date: ISODate }
```

Rules:
- Dates are inclusive and handled as plain calendar dates (no time zones) to avoid off-by-one bugs.
- `end >= start` is required; the form shows an inline error otherwise.
- Tasks may fall outside their phase's dates: show a warning, don't block.
- Phases may overlap each other.
- Milestones stand on their own (not attached to a phase).
- The JSON file format is the `Schedule` object; `version` allows future migrations.

## Views

### Editor (main screen)

Two-pane layout: the **table** on the left, the **preview** on the right with a Calendar | Gantt toggle and the export buttons.

- Schedule settings: title, language, week start.
- Phases table: name, start, end, color; each phase expands to a nested tasks table (name, start, end). Add, delete, reorder.
- Milestones table: name, date.
- Preview updates live as the user types.
- Schedule list: create, rename, duplicate, delete, switch; plus "Download JSON" / "Open JSON".

### Calendar view

- Months from the earliest to the latest date across phases, tasks and milestones, laid out as cards in a wrapping grid (4 per row at A4 landscape).
- Each month card: header "Month YYYY" in the schedule's language, weekday header row, day cells.
- Days are colored **by phase only** (tasks don't appear in the calendar). Weekends are colored like any other day, as in the reference.
- Days outside every phase stay neutral (white tile, dark number), as in the reference.
- **Overlapping phases on the same day**: the cell is split into equal horizontal stripes, one per phase, in phase order.
- Milestones: a ◆ marker in the day cell; listed in the legend.
- Legend below the months: each phase as a color swatch + name + date range, then milestones as ◆ + name + date.
- Title at the top.

### Gantt view

- Time axis on top: months as major ticks, weeks as minor ticks; the scale is computed to fit the export width.
- Rows: each phase as a summary bar in its color, with its tasks as bars beneath it (indented, lighter tint of the phase color). A phase with no tasks is a single bar.
- Concurrency is visible because every task/phase sits on its own row against a shared time axis.
- Milestones: ◆ on the axis with a vertical dashed line across the chart, labeled.
- Labels: names in a left column; dates optional on hover in the app, not in exports.

## Rendering & export

- Both views render as **SVG** built by our own React components (no Gantt/calendar library): full control of the look, and the same SVG feeds the export.
- PNG: rasterize the SVG to a canvas at 2× scale.
- PDF: svg2pdf.js + jsPDF, A4 landscape, vector output. A view that doesn't fit on one page is scaled down to fit (multi-page is out of scope for v1).
- Fonts are bundled (not system fonts) so exports look the same on every machine.
- Export filename: `<title>-<calendar|gantt>.<png|pdf>`, slugified.

## Persistence

- All schedules autosave to `localStorage` (debounced) under a versioned key.
- Download/upload JSON for backup, reuse and moving between machines; upload validates the file and shows a clear error if it's invalid.

## Internationalization

- date-fns locales for month and weekday names (pt-BR, en-US, es, fr).
- UI strings in a small message file per language. The app's UI language follows the selected schedule language (one setting, not two).

## Stack

- **React + TypeScript + Vite**, static build.
- **date-fns** for date math and locale names.
- **svg2pdf.js + jsPDF** for PDF; canvas for PNG.
- Styling: CSS Modules or plain CSS with CSS variables (left to the builder; no UI framework needed).
- **Vitest** for unit tests (date logic: month ranges, overlaps, week starts, inclusive ranges, year boundaries; JSON validation).
- **Playwright** for functional end-to-end tests in CI (editor → preview → export produces a file). *Builder's call:* no pixel-snapshot baselines in v1 (Windows dev vs Linux CI would make them flaky); visual quality is judged by the `visual-qa` agent against the reference images.
- **GitHub Actions**: test on every PR; build and deploy to GitHub Pages on merge to `main`.

## Workflow

- **Issue-based GitHub Flow**, **one issue per feature** (~9: scaffold + CI, data model + store + persistence, editor table, calendar view, Gantt view, export, i18n, JSON import/export, Pages deploy). Each issue gets one branch named `<type>/<issue#>-<slug>` (e.g. `feat/6-gantt-view`) and one PR that says `Closes #N`; the plan's small tasks are commits inside it.
- Agents create issues, branches and PRs with `gh`. CI must pass and the reviewer agent must approve; **the user reviews and merges every PR**. `main` deploys.
- CI (tests on PR) is set up in the first feature so every later PR is checked.
- Conventional Commits for messages.
- Process: this design → implementation plan (superpowers:writing-plans) → **subagent-driven development** (a fresh builder agent per task, test-first, followed by a reviewer agent), coordinated by the main session, which reports between tasks.
- Agent activity is visible in the `agent-monitor` Claude Code panel (built separately).

## Agents

- Built-in superpowers builder/reviewer flow, plus the ultrapowers-dev and ux-ui skills.
- **One custom agent, `visual-qa`** (`.claude/agents/visual-qa.md`): launches the app, loads a set of sample schedules (overlapping phases, nested tasks, milestones, schedules crossing a year boundary, each of the four languages), screenshots both views and both export formats, and reports anything broken or ugly with the screenshots attached. Run after each view or export task and before each release.

## Later (designed for, not built)

- Drag on the calendar to create a phase, drag Gantt bar edges to resize. The table and views share one store, so this is interface work, not a model change.
- Possibly a public product.

## Left to the builder

- Component and file structure, state management approach (a single store is expected), styling method, color palette (use the ux-ui skill), exact typography.
- Gantt detail styling (bar height, rounding, label placement, density): follow the calendar reference's visual language (navy headers, rounded fills, generous spacing) so both views read as one product.
