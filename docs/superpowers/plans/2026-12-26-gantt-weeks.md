# Gantt Weeks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Gantt shows weeks as its unit: a week row under the months, each month made of 4 or 5 whole Sun–Sat weeks, alternating week stripes, and a per-schedule setting for week labels (W1–W5 per month, or a project-wide count).

**Architecture:** `computeGantt` replaces its `ticks` with `months` and `weeks`, and its range snaps to whole weeks assigned to months by their Wednesday. `GanttView` draws a two-row header and week stripes from those. A new `Schedule.gantt` settings object follows the `calendar` pattern (types → sanitize → store → Settings card).

**Tech Stack:** React 19, TypeScript strict, zustand, date-fns, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-gantt-weeks-design.md`

## Global Constraints

- Weeks run Sunday–Saturday. A week belongs to the month of its Wednesday (Sunday + 3 days).
- Every shown month has exactly 4 or 5 weeks; weeks are contiguous and 7 days each.
- Bars, milestones and drag stay exact to the day; the calendar view is unchanged.
- `Schedule.gantt = { weekLabels: 'month' | 'project' }`, default `'month'`, sanitized per field (invalid or missing → default), never rejects a schedule.
- i18n: every new key exists in all 4 locales (en, pt-BR, es, fr) with the exact text given in Task 1.
- Lint: only the 2 existing CSS warnings are acceptable. Format with `npx biome check --write`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never `--no-verify`.

## Review Focus

1. A project whose first date falls on the 1st–3rd of a month that starts Thursday–Saturday: that date belongs to the previous month's last week, so the previous month is shown (Task 2 test).
2. Year boundary: weeks crossing Dec→Jan get their month and year from the Wednesday (Task 2 test).
3. Every month has 4 or 5 weeks over several years, including February in leap and non-leap years (Task 2 test).
4. Long projects: week labels are skipped when they don't fit their cell, never overlapping (Task 3 test).
5. Stored data without `gantt`, or with an invalid value, opens with `'month'` (Task 1 test).

---

### Task 1: Gantt settings model, store and Settings card

**Files:**
- Modify: `src/model/types.ts`, `src/model/validate.ts`, `src/model/samples.ts`, `src/store/store.ts`, `src/editor/ScheduleSettings.tsx`, `src/i18n/messages/{en,pt-BR,es,fr}.ts`
- Modify (fixtures that build a `Schedule` literal with `calendar:`): `src/editor/JsonIO.test.tsx`, `src/export/export.test.ts`, `src/model/validate.test.ts`, `src/views/calendar/*.test.ts(x)`, `src/views/gantt/ganttDrag.test.ts`
- Test: `src/model/validate.test.ts`, `src/store/store.test.ts`, `src/editor/editor.test.tsx`

**Interfaces:**
- Produces:
  - `types.ts`: `export type WeekLabels = 'month' | 'project'`; `export interface GanttSettings { weekLabels: WeekLabels }`; `Schedule.gantt: GanttSettings` (required, after `calendar`).
  - `validate.ts`: `export const DEFAULT_GANTT: GanttSettings = { weekLabels: 'month' }`; `export function sanitizeGantt(v: unknown): GanttSettings`; `sanitizeSchedule` sets `gantt: sanitizeGantt(...)`. `isSchedule` does not check `gantt`.
  - `store.ts`: action `updateGantt(patch: Partial<GanttSettings>): void` (same shape as `updateCalendar`); `createSchedule` sets `gantt: { ...DEFAULT_GANTT }`.
  - i18n keys (exact text):

    | key | en | pt-BR | es | fr |
    |---|---|---|---|---|
    | `settings.gantt` | Gantt | Gantt | Gantt | Gantt |
    | `settings.weekLabels` | Week labels | Rótulos das semanas | Etiquetas de semana | Libellés des semaines |
    | `settings.weekOfMonth` | Week of month (W1–W5) | Semana do mês (S1–S5) | Semana del mes (S1–S5) | Semaine du mois (S1–S5) |
    | `settings.projectWeek` | Project week (1, 2, 3…) | Semana do projeto (1, 2, 3…) | Semana del proyecto (1, 2, 3…) | Semaine du projet (1, 2, 3…) |
    | `gantt.weekPrefix` | W | S | S | S |
    | `gantt.week` | Week | Semana | Semana | Semaine |

- [ ] **Step 1: Write failing tests**
  - `validate.test.ts`: `sanitizeGantt(undefined)`, `sanitizeGantt({ weekLabels: 'bogus' })` and `sanitizeGantt(42)` all equal `{ weekLabels: 'month' }`; `sanitizeGantt({ weekLabels: 'project' })` equals `{ weekLabels: 'project' }`; `sanitizeSchedule` of a schedule lacking `gantt` yields `gantt: { weekLabels: 'month' }`.
  - `store.test.ts`: `updateGantt({ weekLabels: 'project' })` sets the active schedule's `gantt.weekLabels` to `'project'`; a created schedule has `gantt` equal to `{ weekLabels: 'month' }`.
  - `editor.test.tsx`: the Settings card has a select labelled `Week labels` with value `month`; changing it to `project` sets the active schedule's `gantt.weekLabels` to `'project'`.
- [ ] **Step 2: Run** `npx vitest run src/model src/store src/editor` — expect the new tests to FAIL.
- [ ] **Step 3: Implement** types, `DEFAULT_GANTT`/`sanitizeGantt`, `updateGantt`, samples (`gantt: { ...DEFAULT_GANTT }`), the fixtures, the i18n keys, and in `ScheduleSettings.tsx` a `<fieldset className="settings-group">` with legend `settings.gantt` after the Calendar group, holding one select labelled `settings.weekLabels` with options `month` → `settings.weekOfMonth`, `project` → `settings.projectWeek`.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc -b`, `npx biome check` — all pass.
- [ ] **Step 5: Commit** `feat(gantt): week-label setting (week of month / project week)`.

---

### Task 2: Week-based Gantt layout

**Files:**
- Modify: `src/views/gantt/layout.ts`
- Test: `src/views/gantt/layout.test.ts`

**Interfaces:**
- Consumes: `Schedule` (Task 1 adds `gantt`, unused here).
- Produces (in `layout.ts`; `GanttTick` and `GanttLayout.ticks` are removed):
  ```ts
  export interface GanttMonth { x: number; width: number; label: string } // label = shortMonthYear(year, month, locale)
  export interface GanttWeek {
    x: number
    width: number      // 7 * dayWidth
    start: ISODate     // the Sunday
    inMonth: number    // 1..5, restarts each month
    index: number      // 1-based count from the first week shown
    monthStart: boolean // first week of its month
  }
  // GanttLayout gains: months: GanttMonth[]; weeks: GanttWeek[]
  ```
  `rangeStart` is always a Sunday, `totalDays` a multiple of 7. `extraMonths` appends that many whole months of weeks after the last shown month. Empty layout: `months: []`, `weeks: []`.

- [ ] **Step 1: Write failing tests** (replace the tick tests; keep the rest):
  - Sample schedule (first date 2026-09-14, last 2026-12-04): `rangeStart === '2026-08-30'`, `totalDays === 126`, month labels `['Sep 2026','Oct 2026','Nov 2026','Dec 2026']` (en), weeks per month `[5,4,4,5]`, `weeks.map(w => w.inMonth)` restarts at 1 on each `monthStart`, `weeks.at(-1).index === 18`.
  - `extraMonths: 1` on the sample: 22 weeks, last month label `Jan 2027`, `totalDays === 154`.
  - First date `2026-10-01` (a Thursday), last `2026-10-20`: the first month shown is `Sep 2026` and `rangeStart === '2026-08-30'`.
  - Year boundary: dates `2026-12-28`..`2027-01-05` → months `['Dec 2026','Jan 2027']`.
  - Invariant: a schedule spanning `2026-01-05`..`2028-12-20` → every month has 4 or 5 weeks, each `weeks[i+1].x - weeks[i].x` equals `7 * dayWidth`, and month `x`/`width` equal the sum of their weeks.
  - Rows and milestones keep day-exact x: a phase starting `2026-09-14` on the sample has `x === labelWidth + 15 * dayWidth`.
- [ ] **Step 2: Run** `npx vitest run src/views/gantt/layout.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Week month = month of Sunday + 3. Start: take the Sunday on or before the first date, find its month, then go back to that month's first week (the week holding the month's first Wednesday). End: the Sunday on or before the last date, its month plus `extraMonths`, then forward to the Saturday of that month's last week (the week holding the month's last Wednesday). Build `weeks`, then group consecutive weeks by month into `months`.
- [ ] **Step 4: Run** `npx vitest run src/views/gantt/layout.test.ts` — passes. `GanttView.tsx` still reads `g.ticks` and won't type-check until Task 3 replaces it; don't touch the view in this task.
- [ ] **Step 5: Commit** `feat(gantt): week-based range, months of 4–5 whole weeks`.

---

### Task 3: Gantt header and week stripes

**Files:**
- Modify: `src/views/gantt/GanttView.tsx`
- Test: `src/views/gantt/GanttView.test.tsx`

**Interfaces:**
- Consumes: `g.months`, `g.weeks` (Task 2); `schedule.gantt.weekLabels`, i18n `gantt.weekPrefix`, `gantt.week` (Task 1); `estimateWidth` from `../calendar/textMetrics`.

- [ ] **Step 1: Write failing tests** in `GanttView.test.tsx` (sample schedule, en):
  - `[data-month-label]` texts are `Sep 2026`, `Oct 2026`, `Nov 2026`, `Dec 2026`.
  - With `weekLabels: 'month'`: `[data-week-label]` texts start `W1, W2, W3, W4, W5, W1`; there is no `[data-week-header]`.
  - With `weekLabels: 'project'`: `[data-week-label]` texts are `1`…`18`; `[data-week-header]` reads `Week`.
  - pt-BR with `'month'`: the first week label is `S1`.
  - `[data-week-stripe]` count is 9 (every second week of 18).
  - Long project (`2026-01-05`..`2028-12-20`, 'project'): every `[data-week-label]` has an estimated width that fits its week (labels not fitting are absent); the count is less than the number of weeks.
- [ ] **Step 2: Run** `npx vitest run src/views/gantt/GanttView.test.tsx` — FAIL.
- [ ] **Step 3: Implement.**
  - Header: `MONTH_ROW_H = 28`, `WEEK_ROW_H = 20`, `AXIS_H = MONTH_ROW_H + WEEK_ROW_H`. Navy month row; week row fill `#E4EBF5`. Month labels centred in their span, white, bold, size 13, truncated to the span. Week labels centred, size 11, weight 600, `NAVY`, drawn only when `estimateWidth(label, 11, true) + 4 <= week.width`. Label text: `'month'` → `` `${t(locale,'gantt.weekPrefix')}${w.inMonth}` ``, `'project'` → `` `${w.index}` ``. In `'project'` mode the week row's left cell shows `t(locale,'gantt.week')` (`data-week-header`, size 11, weight 600, `NAVY`); the "Phases & tasks" header stays in the month row.
  - Body: remove the row zebra stripes. Every second week (`index` even) gets a `#F1F5FA` rect from the bottom of the axis (including the milestone lane) to `bottom`, with `data-week-stripe`. Vertical lines at every week: `MONTH_LINE` width 1.5 when `monthStart`, else `WEEK_LINE` width 1. Header separators: a light line (`#FFFFFF55`) between months in the month row; between weeks in the week row (`#C9D5E6`, darker `#9FB3CF` at a month start).
  - The milestone lane background stays; draw week stripes over it so the stripes run unbroken.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc -b`, `npx biome check`, `npm run e2e` — all pass. Then run the visual suite (`npx playwright test --config e2e/visual/playwright.visual.config.ts`) and open `test-results/visual/gantt-sample-en.png` and `gantt-stress-*.png` to confirm the header matches the mockup and nothing overlaps.
- [ ] **Step 5: Commit** `feat(gantt): two-row header with week labels and week stripes`.
