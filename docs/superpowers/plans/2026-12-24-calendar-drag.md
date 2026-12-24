# Calendar Drag-to-Edit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create, resize and move phases and move milestones by dragging on the calendar preview, with a live highlight, Esc to cancel, and clean exports.

**Architecture:** The calendar layout exposes which phase and milestone each day holds; a pure `drag.ts` module turns a press target plus the day under the pointer into a mode and a proposed result; `CalendarView` gets an `interactive` prop that wires pointer events, draws the highlight (marked `data-export="omit"`, stripped on export) and one extra month while dragging, and commits one store update on release.

**Tech Stack:** React 19 + TypeScript strict, zustand, date-fns-backed helpers in `src/model/dates.ts`, Vitest + Testing Library, Playwright, Biome.

**Spec:** `docs/superpowers/specs/2026-12-24-calendar-drag-design.md` (and the v1 design `docs/superpowers/specs/2026-12-24-timespan-design.md`).

## Global Constraints

- Dates are `'YYYY-MM-DD'` strings, inclusive; parse only via `parseDay()`; date math only via `addDaysISO`, `daysBetween`, `eachDay` (`src/model/dates.ts`). Never `new Date('YYYY-MM-DD')`.
- Nothing is written to the store until the pointer is released; each release that changes something is exactly one store update.
- No highlight, cursor or extra month may appear in PNG/PDF exports.
- A press and release on the same day without moving to another day changes nothing.
- Drag responds to mouse and pen pointers only (`pointerType !== 'touch'`), so touch scrolling over the calendar keeps working (spec non-goal: no touch gestures; anti-goal: accidental edits from scrolling).
- Tables remain the keyboard/accessible editing path; drag adds no keyboard handling except Esc to cancel.
- Repo workflow: issue #29, branch `feat/29-calendar-drag`, Conventional Commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; the user merges the PR.

## Review Focus

1. **A plain click on a day or phase** must not create a one-day phase or move anything (pinned in Task 2 `isClick` tests and Task 3 e2e "click does nothing").
2. **Dragging over padding cells, gaps or outside the calendar** keeps the last valid day; releasing outside any day on a *create* drag cancels (pinned in Task 3 unit test).
3. **Esc mid-drag** leaves the store untouched and clears the highlight (pinned in Task 3 unit test).
4. **Pressing a striped (overlapping) day** acts on the phase of the stripe under the pointer, not the first phase (pinned in Task 2 and Task 3 tests).
5. **Text selection / native drag ghosting** during a drag would make the interaction feel broken: `pointerdown` calls `preventDefault()` and the SVG gets `user-select: none` while interactive (pinned in Task 3 e2e by asserting `window.getSelection()?.toString()` is empty after a drag).

---

### Task 1: Layout ids, extra months, export stripping

**Files:**
- Modify: `src/views/calendar/layout.ts`, `src/views/calendar/CalendarView.tsx`, `src/export/export.ts`
- Test: `src/views/calendar/layout.test.ts`, `src/views/calendar/CalendarView.test.tsx`, `src/export/export.test.ts`

**Interfaces:**
- Produces:
  - `CalendarDay` gains `phaseIds: string[]` (parallel to `phaseColors`, same phase order) and `milestoneIds: string[]` (parallel to `milestones`).
  - `computeCalendar(s: Schedule, locale: Locale, opts?: { extraMonths?: number }): CalendarLayout` — `extraMonths` (default 0) appends that many full months (all days, no fills) after the last month.
  - In `CalendarView`, each stripe `<rect>` carries `data-phase-id={phaseId}`; each day's milestone `<Diamond>` is wrapped in (or carries) `data-milestone-id={firstMilestoneId}`. Day groups keep `data-date`.
  - `prepareSvgForExport` removes every element matching `[data-export="omit"]` from the clone for both targets.

- [ ] **Step 1: Write failing tests**
  - `layout.test.ts` › `exposes phase ids per day in phase order`: two overlapping phases `a` (2026-09-01→09-10) and `b` (09-05→09-15); day `2026-09-07` has `phaseIds` `['a','b']`, day `2026-09-02` has `['a']`.
  - `layout.test.ts` › `exposes milestone ids per day`: milestone `m1` on 2026-09-03 → that day's `milestoneIds` is `['m1']`.
  - `layout.test.ts` › `extraMonths appends empty months`: a phase 2026-09-01→09-10 with `{ extraMonths: 1 }` yields months Sep and Oct 2026; every October day has `phaseIds: []`.
  - `CalendarView.test.tsx` › `stripes and diamonds carry ids`: rendered stripe for day 2026-09-07 has `data-phase-id="b"` on its second stripe; the milestone day has an element with `data-milestone-id="m1"`.
  - `export.test.ts` › `strips data-export=omit elements`: an SVG containing `<rect data-export="omit"/>` → `prepareSvgForExport(svg,{target:'png'})` clone has none; same for `'pdf'`; the original still has it.
- [ ] **Step 2: Run** `npx vitest run src/views/calendar src/export` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the interface above (keep `computeCalendar` pure; extra months reuse the existing month-building code).
- [ ] **Step 4: Run** `npx vitest run src/views/calendar src/export` — Expected: PASS; then `npm run typecheck` clean.
- [ ] **Step 5: Commit** `feat(calendar): expose phase/milestone ids per day, extra months, omit-on-export`.

---

### Task 2: Pure drag logic

**Files:**
- Create: `src/views/calendar/drag.ts`
- Test: `src/views/calendar/drag.test.ts`

**Interfaces:**
- Consumes: `Schedule`, `ISODate` (`src/model/types.ts`); `addDaysISO`, `daysBetween` (`src/model/dates.ts` — check the sign of `daysBetween(a, b)` and use it so a later `current` gives a positive offset).
- Produces:
  ```ts
  export interface DragTarget { date: ISODate; phaseId?: string; milestoneId?: string }
  export type DragMode = 'create' | 'resize-start' | 'resize-end' | 'resize-single' | 'move' | 'milestone'
  export interface DragState {
    mode: DragMode
    origin: ISODate
    current: ISODate
    phaseId?: string
    milestoneId?: string
  }
  export type Proposal =
    | { kind: 'range'; start: ISODate; end: ISODate }
    | { kind: 'milestone'; date: ISODate }
  export function beginDrag(s: Schedule, target: DragTarget): DragState
  export function propose(s: Schedule, d: DragState): Proposal
  export function isClick(d: DragState): boolean // current === origin
  ```
- Rules (from the spec):
  - `beginDrag` priority: `milestoneId` → `'milestone'`; else `phaseId` → if the phase is one day (`start === end`) `'resize-single'`, else `date === start` → `'resize-start'`, `date === end` → `'resize-end'`, otherwise `'move'`; else `'create'`. `current` starts equal to `origin`.
  - `propose`: `create` → range of `origin`/`current` sorted; `resize-start` → `start = min(current, end)`, `end` unchanged; `resize-end` → `end = max(current, start)`, `start` unchanged; `resize-single` → range of the phase's day and `current` sorted; `move` → both ends shifted by the day offset from `origin` to `current`; `milestone` → `{ kind: 'milestone', date: current }`.

- [ ] **Step 1: Write failing tests** in `drag.test.ts`, with a schedule holding phase `p` 2026-09-10→2026-09-20, one-day phase `q` 2026-10-05→2026-10-05, overlapping phase `r` 2026-09-15→2026-09-25, milestone `m` 2026-09-12:
  - `beginDrag` modes: `{date:'2026-09-10',phaseId:'p'}` → `resize-start`; `{date:'2026-09-20',phaseId:'p'}` → `resize-end`; `{date:'2026-09-14',phaseId:'p'}` → `move`; `{date:'2026-10-05',phaseId:'q'}` → `resize-single`; `{date:'2026-09-12',phaseId:'p',milestoneId:'m'}` → `milestone`; `{date:'2026-11-02'}` → `create`.
  - striped press: `{date:'2026-09-17',phaseId:'r'}` → `move` with `phaseId: 'r'`.
  - `propose` create backwards: origin 09-28, current 09-26 → `{kind:'range',start:'2026-09-26',end:'2026-09-28'}`.
  - resize-start past end clamps: p, current 09-25 → `{start:'2026-09-20',end:'2026-09-20'}`.
  - resize-end before start clamps: p, current 09-01 → `{start:'2026-09-10',end:'2026-09-10'}`.
  - resize-single left: q, current 10-02 → `{start:'2026-10-02',end:'2026-10-05'}`; right: current 10-08 → `{start:'2026-10-05',end:'2026-10-08'}`.
  - move keeps length across a month boundary: p from origin 09-14 to current 10-01 → `{start:'2026-09-27',end:'2026-10-07'}`.
  - milestone: current 09-30 → `{kind:'milestone',date:'2026-09-30'}`.
  - `isClick`: true when `current === origin`, false otherwise.
- [ ] **Step 2: Run** `npx vitest run src/views/calendar/drag.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/views/calendar/drag.ts` per the interface and rules.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(calendar): pure drag mode and proposal logic`.

---

### Task 3: Interactive calendar, store commit, e2e

**Files:**
- Modify: `src/views/calendar/CalendarView.tsx`, `src/preview/PreviewPane.tsx`, `src/store/store.ts`, `src/editor/PhaseTable.tsx`, `src/styles/app.css`
- Create (if it keeps `CalendarView` readable): `src/views/calendar/useCalendarDrag.ts`
- Test: `src/views/calendar/CalendarView.test.tsx` (or `useCalendarDrag.test.tsx`), `src/store/store.test.ts`, `e2e/calendar-drag.spec.ts`

**Interfaces:**
- Consumes: Task 1 (`phaseIds`, `milestoneIds`, `extraMonths`, `data-phase-id`, `data-milestone-id`, `data-export="omit"` stripping); Task 2 (`beginDrag`, `propose`, `isClick`, types).
- Produces:
  - Store: `addPhase(range?: { start: ISODate; end: ISODate }): string` — with a range, the new phase uses it instead of the default dates; otherwise unchanged behavior. One store update.
  - `CalendarView` prop `interactive?: boolean` (default false). PreviewPane passes `interactive` for the calendar tab only.
  - `PhaseTable` rows carry `data-phase-row={p.id}` so the new phase's name input can be focused (`[data-phase-row="<id>"] input[type="text"]`).
- Behavior (from the spec): on `pointerdown` (mouse/pen only, primary button) resolve the target from `e.target.closest('[data-date]')`, `closest('[data-phase-id]')`, `closest('[data-milestone-id]')`; `preventDefault()`; `setPointerCapture`. On `pointermove` resolve the day via `document.elementFromPoint(clientX, clientY)?.closest('[data-date]')`; no day → keep the last valid `current` and remember "outside". While dragging: highlight every day of the proposal (range days, or the milestone day) with a navy 2px outline `rect` marked `data-export="omit"`, set the SVG cursor (`copy` create, `ew-resize` resize modes, `grabbing` move/milestone), and render with `extraMonths: 1`. Esc (window `keydown`) cancels. On `pointerup`: if `isClick` → nothing; if create and released outside → nothing; else commit — create: `addPhase({start,end})` then focus its name input on the next frame; resize/move: `updatePhase(id, {start,end})`; milestone: `updateMilestone(id, {date})`. Skip the update if the proposal equals the current values.

- [ ] **Step 1: Write failing tests**
  - `store.test.ts` › `addPhase with a range uses it`: `addPhase({start:'2026-09-01',end:'2026-09-03'})` → that phase has those dates, the next palette color, the default localized name.
  - Component tests (Testing Library + `fireEvent.pointerDown/Move/Up` with `pointerType: 'mouse'`; stub `document.elementFromPoint` to return the tile element for a given date):
    - `drag across empty days creates a phase` → store gains a phase 2026-11-02→2026-11-04 (use a schedule whose calendar shows November).
    - `click without moving changes nothing` → store unchanged (deep equal) after down/up on the same day.
    - `dragging a phase end resizes it` → `updatePhase` result end moved.
    - `dragging a stripe on an overlapping day moves that stripe's phase` → only phase `r` changes.
    - `Esc cancels` → down, move, `keydown Escape`, up → store unchanged and no `[data-export="omit"]` elements remain.
    - `release outside on create cancels` → elementFromPoint returns null at up → no phase added.
    - `highlight is marked omit and extra month appears while dragging` → during the drag, `[data-export="omit"]` count equals the proposal's day count and one more month card is rendered than before the drag.
    - `touch pointers are ignored` → `pointerType: 'touch'` down/move/up → store unchanged.
  - `e2e/calendar-drag.spec.ts` (Playwright mouse on the sample schedule, en):
    - drag from an empty December day to two days later → a new phase row appears with those dates in the Phases table and its name input is focused.
    - drag the last day of "Discovery" two days later → its End input shows the new date.
    - click once on a phase day → Phases table values unchanged; `window.getSelection()?.toString()` is `''` after the drag tests.
    - after a drag, clicking PNG downloads a file and the live SVG contains no `[data-export="omit"]`.
- [ ] **Step 2: Run** `npx vitest run src/views/calendar src/store` and `npm run e2e -- calendar-drag` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the interface and behavior above (`user-select: none` on the interactive SVG in `app.css`).
- [ ] **Step 4: Run** `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`, and the visual suite `npx playwright test --config e2e/visual/playwright.visual.config.ts` — Expected: all pass (2 pre-existing CSS lint warnings allowed); visual screenshots unchanged when not dragging.
- [ ] **Step 5: Commit** `feat(calendar): drag to create, resize and move phases and milestones`.
