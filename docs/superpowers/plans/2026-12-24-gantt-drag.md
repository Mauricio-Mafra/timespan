# Gantt Drag-to-Edit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resize and move phase and task bars and move milestones by dragging on the Gantt preview; moving a phase (on the Gantt or the calendar) moves its tasks.

**Architecture:** The Gantt layout exposes its date range and ids so the view can map pointer x → day; a pure `ganttDrag.ts` turns a press (target + zone + day) and the current day into a proposal; a hook mirrors the calendar's `useCalendarDrag` (pointer capture, Esc, sticky "moved", one commit on release) and the view draws a ghost bar/line and a date label marked `data-export="omit"`.

**Tech Stack:** React 19 + TypeScript strict, zustand, `src/model/dates.ts` helpers, Vitest + Testing Library, Playwright, Biome.

**Spec:** `docs/superpowers/specs/2026-12-24-gantt-drag-design.md` (plus `2026-12-24-calendar-drag-design.md` for shared behavior).

## Global Constraints

- Dates are `'YYYY-MM-DD'` strings, inclusive; parse only via `parseDay()`; math only via `addDaysISO`, `daysBetween` (returns `b − a`), `eachDay`. Never `new Date('YYYY-MM-DD')`.
- Nothing is written until release; each release that changes something is exactly one store update; unchanged results write nothing.
- A press and release on the same day changes nothing. Touch pointers are ignored (mouse and pen only); only the primary button starts a drag.
- Exports never contain ghosts, labels or the extra month (`data-export="omit"`, already stripped by `prepareSvgForExport`).
- Edits are day offsets from the pressed day: resize-start `start + Δ` clamped to ≤ end; resize-end `end + Δ` clamped to ≥ start; move shifts both by Δ. Δ = `daysBetween(origin, current)`.
- Edge grab zone: 6 viewBox units inside each end of a bar, or a third of the bar's width when the bar is narrower than 18 units.
- Repo workflow: issue #31, branch `feat/31-gantt-drag`, Conventional Commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; the user merges.

## Review Focus

1. **Short bars on long schedules** (a 1–3 day task on a one-year timeline, ~2 units/day) must still be movable and resizable (pinned in Task 2 zone tests).
2. **The timeline rescaling mid-drag**: the extra month must appear only when the pointer is at or past the last timeline day, never in the middle (pinned in Task 3 test).
3. **Moving a phase whose tasks sit partly outside it**: all tasks shift by the same Δ, none clamp (pinned in Task 1 store test).
4. **Pressing a milestone line that crosses a bar**: the milestone wins only on the diamond/line hit area; pressing the bar elsewhere acts on the bar (pinned in Task 3 test via target priority).
5. **Stale target mid-drag** (phase/task/milestone removed in another tab): proposal is null → no ghost, no commit (pinned in Task 2 and Task 3 tests).

---

### Task 1: Layout ids/range, `shiftPhase`, calendar move carries tasks

**Files:**
- Modify: `src/views/gantt/layout.ts`, `src/views/gantt/GanttView.tsx`, `src/store/store.ts`, `src/views/calendar/useCalendarDrag.ts`
- Test: `src/views/gantt/layout.test.ts`, `src/views/gantt/GanttView.test.tsx`, `src/store/store.test.ts`, `src/views/calendar/useCalendarDrag.test.tsx`

**Interfaces:**
- Produces:
  - `GanttRow` gains `phaseId: string` (own id for phases, parent id for tasks). `GanttMilestone` gains `id: string`. `GanttLayout` gains `rangeStart: ISODate` and `totalDays: number` (empty layout: `rangeStart: ''`, `totalDays: 0`).
  - `computeGantt(s, locale, opts)` accepts `opts.extraMonths?: number` (default 0) extending `rangeEnd` by that many whole months (ticks included).
  - In `GanttView`, each bar `<rect>` carries `data-row-id`, `data-row-kind` (`phase`|`task`) and `data-phase-id`; each milestone's `<g>` carries `data-milestone-id`.
  - Store: `shiftPhase(id: string, days: number): void` — shifts the phase's start/end and every task's start/end by `days` in one update; `days === 0` or unknown id → no update.
  - Calendar: a calendar `move` commit calls `shiftPhase(id, Δ)` instead of `updatePhase` (resize unchanged).

- [ ] **Step 1: Write failing tests**
  - `layout.test.ts` › `exposes range start, total days and ids`: phase `a` 2026-09-10→09-20 with task `t` → `rangeStart` `'2026-09-01'`, `totalDays` 30, the task row has `phaseId: 'a'`, milestone `m` row has `id: 'm'`.
  - `layout.test.ts` › `extraMonths extends the range`: same schedule with `{ extraMonths: 1 }` → `totalDays` 61 and a major tick labeled for October 2026.
  - `GanttView.test.tsx` › `bars and milestones carry ids`: the task bar has `data-row-kind="task"` and `data-phase-id="a"`; the milestone group has `data-milestone-id="m"`.
  - `store.test.ts` › `shiftPhase moves the phase and all its tasks`: phase 2026-09-10→09-20 with tasks 09-08→09-12 (partly outside) and 09-15→09-25 → `shiftPhase(id, 3)` gives phase 09-13→09-23, tasks 09-11→09-15 and 09-18→09-28; exactly one store change (subscribe counter = 1); `shiftPhase(id, 0)` → no change.
  - `useCalendarDrag.test.tsx` › `moving a phase on the calendar moves its tasks`: drag a middle day of a phase with one task +2 days → the task's dates shift by 2.
- [ ] **Step 2: Run** `npx vitest run src/views/gantt src/store src/views/calendar` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** the same command, then `npm run typecheck` — Expected: PASS / clean.
- [ ] **Step 5: Commit** `feat(gantt): expose range and ids; shiftPhase moves tasks with their phase`.

---

### Task 2: Pure Gantt drag logic

**Files:**
- Create: `src/views/gantt/ganttDrag.ts`
- Test: `src/views/gantt/ganttDrag.test.ts`

**Interfaces:**
- Consumes: `Schedule`, `ISODate`; `addDaysISO`, `daysBetween`.
- Produces:
  ```ts
  export type GanttTarget =
    | { kind: 'phase'; id: string }
    | { kind: 'task'; phaseId: string; id: string }
    | { kind: 'milestone'; id: string }
  export type GanttMode = 'resize-start' | 'resize-end' | 'move'
  export interface GanttDragState { target: GanttTarget; mode: GanttMode; origin: ISODate; current: ISODate }
  export type GanttProposal = { kind: 'range'; start: ISODate; end: ISODate } | { kind: 'milestone'; date: ISODate }
  /** Zone of a press at x on a bar spanning [barX, barX + barW] (viewBox units). */
  export function zoneAt(x: number, barX: number, barW: number): GanttMode
  /** x (chart units) → day; clamps to [rangeStart, rangeStart + totalDays − 1]. */
  export function dayAtX(x: number, labelWidth: number, dayWidth: number, rangeStart: ISODate, totalDays: number): ISODate
  export function proposeGantt(s: Schedule, d: GanttDragState): GanttProposal | null // null = stale target
  export function isGanttClick(d: GanttDragState): boolean // current === origin
  ```
- Rules: `zoneAt` edge size = `barW < 18 ? barW / 3 : 6`; `x < barX + edge` → `resize-start`, `x > barX + barW − edge` → `resize-end`, else `move`. Milestones always propose `{ kind: 'milestone', date: m.date + Δ }`. Ranges per Global Constraints (offset + clamp).

- [ ] **Step 1: Write failing tests** with phase `p` 2026-09-10→09-20 holding task `t` 2026-09-12→09-14, milestone `m` 2026-09-15:
  - `zoneAt`: bar x=100,w=60 → x=103 `resize-start`, x=157 `resize-end`, x=130 `move`; short bar x=100,w=6 → x=101 `resize-start`, x=103 `move`, x=105.5 `resize-end`.
  - `dayAtX`: labelWidth 260, dayWidth 10, rangeStart 2026-09-01, totalDays 30 → x=260 → `2026-09-01`, x=275 → `2026-09-02`, x=100 → `2026-09-01` (clamp), x=900 → `2026-09-30` (clamp).
  - phase resize-start +3: origin 09-10 current 09-13 → `{start:'2026-09-13',end:'2026-09-20'}`; past end clamps: current 09-30 → `{start:'2026-09-20',end:'2026-09-20'}`.
  - phase resize-end −15 clamps: origin 09-20 current 09-05 → `{start:'2026-09-10',end:'2026-09-10'}`.
  - task move across a month: origin 09-13 current 10-02 → `{start:'2026-10-01',end:'2026-10-03'}`.
  - milestone: origin 09-15 current 09-12 → `{kind:'milestone',date:'2026-09-12'}`.
  - stale: unknown phase, unknown task (or task under the wrong phase), unknown milestone → `null`.
  - `isGanttClick` true iff `current === origin`.
- [ ] **Step 2: Run** `npx vitest run src/views/gantt/ganttDrag.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/views/gantt/ganttDrag.ts`.
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** `feat(gantt): pure drag zones and proposals`.

---

### Task 3: Interactive Gantt, ghost and label, e2e

**Files:**
- Create: `src/views/gantt/useGanttDrag.ts`, `e2e/gantt-drag.spec.ts`
- Modify: `src/views/gantt/GanttView.tsx`, `src/preview/PreviewPane.tsx`, `src/styles/app.css`
- Test: `src/views/gantt/useGanttDrag.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`phaseId`, milestone `id`, `rangeStart`, `totalDays`, `extraMonths`, data attributes, `shiftPhase`); Task 2 (all exports); `formatRange`/`formatDay` from `src/i18n/i18n.ts` for the label; `selectLocale`.
- Produces: `GanttView` prop `interactive?: boolean`; PreviewPane passes it on the Gantt tab only.
- Behavior:
  - Pointer → chart coordinates via `svg.getScreenCTM()?.inverse()` then subtract the chart group's translate (`MARGIN`, `top`).
  - `pointerdown` (mouse/pen, button 0): target priority milestone (`closest('[data-milestone-id]')`) → bar (`closest('[data-row-id]')`, with kind/phase id from attributes) → nothing. Bars use `zoneAt`; milestones use mode `move`. `preventDefault()`, pointer capture.
  - `pointermove`: `dayAtX` with the current layout; update only when the day changes (no re-render on same-day moves); sticky `moved` once current ≠ origin; cancel on `buttons === 0`, `lostpointercapture`, `pointercancel`, Esc.
  - Extra month: render with `extraMonths: 1` once the drag has moved **and** the current day equals the last timeline day (sticky for the rest of the drag).
  - Hover (not dragging, interactive only): cursor `ew-resize` on bar edges, `grab` on bar middles and milestones; `grabbing` while moving, `ew-resize` while resizing.
  - Ghost while moved and proposal non-null: for ranges, a dashed navy 2px `rect` at the proposed x/width on the target's row; for milestones, a dashed navy line at the proposed x; plus a label (`formatRange` for ranges, `formatDay` for milestones, app locale) above the ghost. All ghost elements carry `data-export="omit"` and `pointer-events="none"`.
  - Release: click → nothing; null proposal → nothing; phase `move` → `shiftPhase(id, Δ)`; phase resize → `updatePhase`; task → `updateTask(phaseId, id, {start,end})`; milestone → `updateMilestone`. Skip unchanged.

- [ ] **Step 1: Write failing tests**
  - `useGanttDrag.test.tsx` (Testing Library, `fireEvent.pointer*` with `pointerType: 'mouse'`; stub `getScreenCTM` to identity-with-translate or compute via a helper so client x maps to chart x; spy `elementFromPoint` only if the implementation needs it):
    - `dragging a phase middle moves it and its tasks` (Δ +3).
    - `dragging a phase right edge resizes only the phase` (tasks unchanged).
    - `dragging a task moves only that task`.
    - `dragging a task left edge resizes the task`.
    - `dragging a milestone changes its date`.
    - `click without moving changes nothing` (deep-equal store).
    - `Esc cancels` and `touch is ignored` and `right button is ignored`.
    - `ghost and label are marked omit and show the proposed range` (label text equals `formatRange` of the proposal in the app locale).
    - `extra month appears only at the last timeline day` (major tick count unchanged mid-chart, +1 after moving to the last day).
    - `a stale target shows no ghost and commits nothing`.
    - `same-day moves do not re-render` (Profiler commit count).
  - `e2e/gantt-drag.spec.ts` (sample schedule, en, Gantt tab; drag using bar bounding boxes and `page.mouse`): phase move (Development middle +N days → its Start/End and its tasks' dates shift by N in the tables), phase end resize, task move, task start resize, milestone move (MVP date changes), and after a drag the PNG export downloads and the live SVG has no `[data-export="omit"]`. Read dates via `inputValue()`; compute N from the measured day width rather than hard-coding pixels.
- [ ] **Step 2: Run** `npx vitest run src/views/gantt` and `npm run e2e -- gantt-drag` — Expected: FAIL.
- [ ] **Step 3: Implement** the hook, view changes, PreviewPane wiring, and `user-select: none` / `touch-action: pan-y pinch-zoom` on the interactive Gantt SVG.
- [ ] **Step 4: Run** `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`, `npx playwright test --config e2e/visual/playwright.visual.config.ts` — Expected: all pass; Gantt screenshots unchanged when not dragging.
- [ ] **Step 5: Commit** `feat(gantt): drag to resize and move phases, tasks and milestones`.
