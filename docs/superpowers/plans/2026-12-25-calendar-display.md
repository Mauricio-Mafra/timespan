# Calendar Display Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each schedule gets three calendar settings, edited in its Settings card:
- a Highlighter day style
- months per row (1–6)
- a Show from / Show until range that can only add months.

**Architecture:**
- A `calendar` settings object lives on `Schedule`. `sanitizeSchedule` normalizes it, and the store edits it through `updateCalendar`.
- `computeCalendar` widens its month range from those settings.
- `CalendarView` draws each month card as a translated-and-scaled group, so months per row is one scale factor.
- A pure `weekSegments` function in a new `highlighter.ts` computes the highlighter bands. The view draws them, with invisible per-lane hit rects so dragging behaves as in Squares.

**Tech Stack:** React 19, TS strict, zustand, Vitest + Testing Library (TZ=America/Sao_Paulo), Playwright, Biome.

**Spec:** `docs/superpowers/specs/2026-12-25-calendar-display-design.md`

## Global Constraints

- **Defaults:** `{ dayStyle: 'squares', monthsPerRow: 4, from: null, until: null }`. A schedule without `calendar`, or with any invalid field, loads with that field's default and is never rejected. `version` stays 1.
- **`YearMonth`:** `'YYYY-MM'`, years 1900–2199, month 01–12.
- **Range only adds months:**
  - The project's months are always shown in full.
  - The range adds at most 60 months before the project's first month and 60 after its last month; anything beyond is clamped.
  - With no project dates, the range alone is shown, as long as at least one end is set. A single end shows just that month.
  - The drag's `reach`/`extraMonths` apply after the clamp.
- **4 per row must render exactly like today.** Every existing visual baseline (`e2e/visual`) must pass unchanged.
- **Months per row:**
  - `CARD_W(cols) = (W - 2·MARGIN - (cols-1)·GUTTER) / cols`.
  - Card content is drawn in the 4-column base geometry inside `<g transform="translate(x y) scale(k)">`, with `k = CARD_W(cols)/CARD_W(4)`. Omit `scale(...)` when `k === 1`.
  - The legend and title are not scaled.
- **Highlighter:**
  - The band is half the tile height, vertically centred, filled with the phase colour at `fillOpacity` 0.45.
  - Days merge within one week row of one card. A segment ends when the day's set of phases changes.
  - Lanes split the band height equally in `phaseIds` order.
  - A band end is rounded (radius = lane height / 2) only at the phase's real start/end day.
  - Numbers use INK, bold on phase days, with no halo.
  - Non-phase days show the number only, with no square.
  - Only phases draw bands.
- **Highlighter hit areas:**
  - Every day has full-tile transparent hit rects, with `fill="transparent"`, `data-hit=""` and `data-export="omit"`.
  - Each is split into equal horizontal lanes, one per phase, each with `data-phase-id`.
  - A day with no phase gets one rect with no phase id.
- **Exports stay clean.** The resize arrows, drag highlight and hit rects all carry `data-export="omit"`.
- **i18n:** every new label exists in all four message files, `en`, `pt-BR`, `es` and `fr`, with the exact strings in Task 5.
- **Commits:** conventional style, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never use `--no-verify`.

## Review Focus

1. Stored data or JSON from before this change has no `calendar`. It must load with the defaults and render as today. Task 1 tests persistence and import.
2. A reversed range (`from` after `until`) still only adds months, with no crash and no empty calendar. Task 2 tests it.
3. A band that crosses a week wrap or a month boundary splits into square-ended pieces. Three overlapping phases on one day make 3 lanes. Task 4 tests both.
4. Drag, the resize arrows and the drag highlight at 2 and 6 per row. Arrows must sit on the scaled tile edges, and a press on a scaled tile must still find `data-date`. Task 3 tests it.
5. A calendar setting changed in one tab shows up in another. Sync compares `schedules`, so the change must go through the store. Task 5 adds an e2e test in `e2e/sync.spec.ts` style.

---

### Task 1: Calendar settings on the schedule

**Files:**
- Modify: `src/model/types.ts`, `src/model/validate.ts`, `src/model/samples.ts`, `src/store/store.ts`
- Test: `src/model/validate.test.ts`, `src/store/store.test.ts` (or the store's existing test file), `src/store/persistence.test.ts`, `src/editor/JsonIO.test.tsx`

**Interfaces:**
- Produces, in `types.ts`:
  - `export type YearMonth = string`
  - `export type DayStyle = 'squares' | 'highlighter'`
  - `export interface CalendarSettings { dayStyle: DayStyle; monthsPerRow: 1|2|3|4|5|6; from: YearMonth | null; until: YearMonth | null }`
  - `Schedule.calendar: CalendarSettings`, which is required.
- Produces, in `validate.ts`:
  - `export const DEFAULT_CALENDAR: CalendarSettings`
  - `export function sanitizeCalendar(v: unknown): CalendarSettings`, field by field with per-field fallback.
  - `export function isYearMonth(v: unknown): v is YearMonth`
- `isSchedule` does NOT check `calendar`.
- Produces, in `store.ts`: `updateCalendar(patch: Partial<CalendarSettings>): void`, one `edit` per call. New schedules get `DEFAULT_CALENDAR`.

- [ ] **Step 1: Write the failing tests.**
  - `sanitizeCalendar(undefined)` equals `DEFAULT_CALENDAR`.
  - `sanitizeCalendar({ dayStyle: 'highlighter', monthsPerRow: 3, from: '2026-01', until: '2026-12' })` round-trips unchanged.
  - `sanitizeCalendar({ dayStyle: 'x', monthsPerRow: 7, from: '2026-13', until: '1899-05' })` equals `DEFAULT_CALENDAR`.
  - `isYearMonth` returns true for `'2199-12'`, and false for `'2200-01'`, `'2026-1'` and `2026`.
  - `sanitizeSchedule` of a schedule object without `calendar` has `calendar` equal to `DEFAULT_CALENDAR`.
  - `parseScheduleJson` of a v1 JSON without `calendar` returns `ok`, with default calendar.
  - Export → import keeps a non-default calendar.
  - Persistence: stored data whose schedule lacks `calendar` loads with the defaults.
  - Store: `updateCalendar({ monthsPerRow: 2 })` changes only that field and causes exactly one store update (use a subscribe counter).
- [ ] **Step 2: Run `npx vitest run src/model src/store src/editor`.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement the types, `sanitizeCalendar`, `isYearMonth`, `DEFAULT_CALENDAR` and `updateCalendar`.**
  - `sanitizeSchedule` sets `calendar: sanitizeCalendar(v.calendar)`.
  - Add `calendar: DEFAULT_CALENDAR` (as a fresh copy) in `samples.ts`, both `sampleSchedule` and `base`, and in the store's new-schedule path.
  - Fix every remaining TS error from the now-required field, including test fixtures.
- [ ] **Step 4: Run `npx vitest run`, `npx tsc -b` and `npx biome check`.** Expected: all pass, with only the 2 pre-existing CSS warnings.
- [ ] **Step 5: Commit** with `feat(calendar): per-schedule calendar settings in the model and store`.

### Task 2: Range in the calendar layout

**Files:**
- Modify: `src/views/calendar/layout.ts`
- Test: `src/views/calendar/layout.test.ts`

**Interfaces:**
- Consumes: `Schedule.calendar.from` / `.until` (Task 1). Also the existing `opts.reach` / `opts.extraMonths` from PR #35.
- Produces: `computeCalendar(s, locale, opts)` with an unchanged signature. Its month list now follows the range rule.
- Export `RANGE_MAX_EXTRA = 60`.

- [ ] **Step 1: Write the failing tests.** Use the existing `mk` helper and set `calendar` on the result.
  - **Year view:** phases Oct 10 – Dec 5 2026 with `from: '2026-01', until: '2026-12'` → 12 months, Jan…Dec 2026.
  - **Range never cuts:** the same phases with `from: '2026-11', until: '2026-11'` → Oct, Nov, Dec.
  - **Reversed:** `from: '2026-12', until: '2026-01'` with the same phases → Jan…Dec, with no crash.
  - **Clamp:**
    - `from: '1900-01'` with phases in 2026 → the first month is 60 months before Oct 2026 (Oct 2021).
    - `until: '2199-12'` → the last month is 60 months after Dec 2026.
  - **No dates:**
    - With `from: '2027-03', until: '2027-05'` → Mar, Apr, May 2027.
    - With only `until: '2027-05'` → just May 2027.
    - With neither → no months, as today.
  - **Drag on top:** `reach` beyond `until` still adds months after the clamp. Example: `until: '2026-12'`, `reach: '2027-01-15'`, `extraMonths: 1` → the list ends at Feb 2027.
- [ ] **Step 2: Run `npx vitest run src/views/calendar/layout.test.ts`.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Work in month keys (`y*12+m`):
  - Compute `projFirst`/`projLast` from the dates, or null when there are none.
  - `lo = min(projFirst, rangeLo)`, clamped to `projFirst - 60`. `hi = max(projLast, rangeHi)`, clamped to `projLast + 60`.
  - `rangeLo`/`rangeHi` are the min/max of the set ends, which handles a reversed range.
  - Then apply `reach`, then `extraMonths`.
  - With no dates, use the range alone, with no clamp needed.
  - `legend` is unchanged. The legend's `firstYear` stays the project's first year; use the range start when there are no dates.
- [ ] **Step 4: Run `npx vitest run`.** Expected: all pass.
- [ ] **Step 5: Commit** with `feat(calendar): show from/until range that only adds months`.

### Task 3: Months per row as a scaled card

**Files:**
- Modify: `src/views/calendar/CalendarView.tsx`
- Test: `src/views/calendar/CalendarView.test.tsx`, `src/views/calendar/useCalendarDrag.test.tsx`

**Interfaces:**
- Consumes: `schedule.calendar.monthsPerRow` (Task 1).
- Produces:
  - Each month card is `<g data-month-card="" transform="translate(x y)[ scale(k)]">`, with all card content in base (4-column) coordinates relative to (0,0).
  - The resize arrows render inside the card that holds the start/end tile, in base coordinates.
  - The drag highlight stays per-tile, inside the card.

- [ ] **Step 1: Write the failing tests.**
  - **Layout at 3 per row:**
    - A 6-month schedule renders cards whose `translate` x values take exactly 3 distinct values.
    - Every card transform contains `scale(` with k = `CARD_W(3)/CARD_W(4)`, to 3 decimals.
  - **Layout at 4 per row:** no card transform contains `scale(`.
  - **Height:**
    - At 2 per row, the SVG viewBox height is greater than at 4 per row for the same 4-month schedule.
    - At 6 per row, it is not greater.
  - **Drag at 2 per row:** in the `useCalendarDrag` harness with `calendar.monthsPerRow = 2`, moving phase `p` by 2 days still commits, and hovering `p` still shows 2 resize arrows.
  - **Arrow position at 2 per row:** each arrow `<g>`'s nearest `[data-month-card]` ancestor is the card that contains the matching tile (`tile(start).closest('[data-month-card]')`).
- [ ] **Step 2: Run `npx vitest run src/views/calendar`.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - **Base constants:** keep the existing constants as the base geometry. `COLS` becomes the base 4.
  - **Card positions:** compute `cols`, `cardW`, `k`, then for each row: `rowH = max(baseCardH)·k`, `x = MARGIN + c·(cardW+GUTTER)`, `y` advancing by `rowH + GUTTER`.
  - **Card content:** draw tiles, header, weekdays and arrows relative to the card origin.
  - **`tileAt`:** stays in base, card-relative coordinates. Arrows look up the tile within their own card.
  - **Unchanged:** the title, legend and overall width.
- [ ] **Step 4: Run `npx vitest run`, `npm run e2e` and `npx playwright test --config e2e/visual/playwright.visual.config.ts`.** Expected: all pass. The visual baselines must be unchanged, with no snapshot updates.
- [ ] **Step 5: Commit** with `feat(calendar): months per row by scaling each month card`.

### Task 4: Highlighter day style

**Files:**
- Create: `src/views/calendar/highlighter.ts`, `src/views/calendar/highlighter.test.ts`
- Modify: `src/views/calendar/CalendarView.tsx`
- Test: `src/views/calendar/CalendarView.test.tsx`, `src/views/calendar/useCalendarDrag.test.tsx`

**Interfaces:**
- Produces, in `highlighter.ts`:
  - `export interface Segment { phaseId: string; color: string; from: number; to: number; lane: number; lanes: number; roundStart: boolean; roundEnd: boolean }`
    - `from` and `to` are inclusive column indexes 0–6 in the week.
  - `export function weekSegments(week: (CalendarDay | null)[], edges: ReadonlyMap<string, { start: ISODate; end: ISODate }>): Segment[]`
- Consumes: `CalendarDay.phaseIds` / `phaseColors` (existing) and `schedule.calendar.dayStyle` (Task 1).

- [ ] **Step 1: Write the failing unit tests for `weekSegments`.**
  - **One phase across a full week:** a single segment `from 0 to 6`, `lanes 1`. `roundStart` is true only if day 0 is the phase start.
  - **Phase starting mid-week:** the segment starts at that column with `roundStart: true`.
  - **Overlap change mid-week:** A on columns 0–6 and B on columns 2–4 give:
    - A: `0–1, lanes 1`; `2–4, lane 0 of 2`; `5–6, lanes 1`.
    - B: `2–4, lane 1 of 2`.
    - Rounding only at the real start/end.
  - **Three phases on one day:** 3 segments with `lanes 3` and lanes 0, 1, 2 in `phaseIds` order.
  - **Null padding slots:** they break segments.
- [ ] **Step 2: Write the failing view tests.** With `dayStyle: 'highlighter'`:
  - **Bands:** `[data-band]` paths exist with `fill-opacity="0.45"`, and there are no per-day square stripes (`[data-fill]`).
  - **Hit rects:**
    - Every `[data-date]` group contains `[data-hit]` rects marked `data-export="omit"`.
    - A day with 2 phases has 2 hit rects carrying those `data-phase-id`s.
  - **Drag harness:** dragging phase `p` by its hit rect moves it, and hovering shows the arrows. Use `omit()` that excludes `[data-hit]`, as the Gantt tests do.
  - **Squares (default):** renders exactly as before, with no `[data-band]` and no `[data-hit]`.
- [ ] **Step 3: Run `npx vitest run src/views/calendar`.** Expected: the new tests FAIL.
- [ ] **Step 4: Implement `weekSegments`, then the view.**
  - **Mode switch:** in highlighter mode `Tile` draws only the number, the milestone diamond, the hit rects and the drag highlight.
  - **Bands:** each card draws its week bands before the tiles.
  - **Band geometry:**
    - `x0 = PAD + from·PITCH_X`, `x1 = PAD + to·PITCH_X + TILE_W`.
    - `y = rowY + TILE_H/4 + lane·(TILE_H/2/lanes)`, `h = TILE_H/2/lanes`.
    - Corner radius is `h/2` on the rounded ends.
  - **Edges:** build `edges` from `schedule.phases`.
  - **Numbers:** INK, bold on phase days, no halo, at the same positions and milestone shift as today.
- [ ] **Step 5: Run `npx vitest run`, `npm run e2e` and the visual suite.** Expected: all pass, with the baselines unchanged since the default is squares.
- [ ] **Step 6: Commit** with `feat(calendar): highlighter day style`.

### Task 5: Settings UI, i18n, e2e

**Files:**
- Modify: `src/editor/ScheduleSettings.tsx`, `src/i18n/messages/{en,pt-BR,es,fr}.ts`, `src/styles/app.css` (only if the group needs spacing)
- Test: `src/editor/editor.test.tsx` (or the existing ScheduleSettings tests), `e2e/calendar-settings.spec.ts` (new)

**Interfaces:**
- Consumes: `updateCalendar` (Task 1).
- Month names come from `new Intl.DateTimeFormat(locale, { month: 'long' })`.
- **Year options:**
  - Integers from `(anchorFirstYear − 5)` to `(anchorLastYear + 5)`.
  - The anchor is the project's first/last date year, or the current year when there are no dates.
  - The stored year is added if it falls outside that window.
  - The list is clamped to 1900–2199.

**Exact message keys and strings:**

| key | en | pt-BR | es | fr |
|---|---|---|---|---|
| `settings.calendar` | Calendar | Calendário | Calendario | Calendrier |
| `settings.dayStyle` | Day style | Estilo dos dias | Estilo de los días | Style des jours |
| `settings.squares` | Squares | Quadrados | Cuadrados | Carrés |
| `settings.highlighter` | Highlighter | Marca-texto | Resaltador | Surligneur |
| `settings.monthsPerRow` | Months per row | Meses por linha | Meses por fila | Mois par ligne |
| `settings.showFrom` | Show from | Mostrar de | Mostrar desde | Afficher de |
| `settings.showUntil` | Show until | Mostrar até | Mostrar hasta | Afficher jusqu'à |
| `settings.automatic` | Automatic | Automático | Automático | Automatique |
| `settings.year` | Year | Ano | Año | Année |
| `settings.rangeReversed` | "Show from" is after "Show until"; both still only add months. | "Mostrar de" é depois de "Mostrar até"; ambos só adicionam meses. | "Mostrar desde" es posterior a "Mostrar hasta"; ambos solo añaden meses. | « Afficher de » est après « Afficher jusqu'à » ; les deux ajoutent seulement des mois. |

- [ ] **Step 1: Write the failing component tests.**
  - **Calendar group:** a "Calendar" group with these labelled selects: Day style, Months per row, Show from (month), Show from (year), Show until (month), Show until (year).
  - **Day style:** choosing Highlighter calls through to `calendar.dayStyle === 'highlighter'`.
  - **Months per row:** choosing 3 sets `monthsPerRow: 3`.
  - **Show from:**
    - Picking January with no year chosen sets `from` to `'<project first year>-01'`.
    - Picking Automatic sets `from: null` and disables the year select.
  - **Reversed hint:** when `from` > `until`, the reversed hint is shown (`role="note"`).
  - **Year window:** it is first−5 … last+5 for the sample project (2021…2031).
- [ ] **Step 2: Write the failing e2e** in `e2e/calendar-settings.spec.ts`:
  - **Months per row and range:** set months per row to 3 and Show from January / Show until December of the sample's year. Expect 12 `[data-month-header]` elements, with 3 distinct card x positions.
  - **Highlighter:** switch to Highlighter and expect `[data-band]` present.
  - **Export:** a PNG export download succeeds.
  - **Persistence:** after a reload, the settings persist.
  - **Cross-tab sync:** open a second page in the same context. Changing months per row in the first is reflected in the second's select.
- [ ] **Step 3: Run them.** Expected: they FAIL.
- [ ] **Step 4: Implement the UI and the four message files.**
  - Use the existing `.field` / `.field-row` classes.
  - Labels are associated via `useId`.
- [ ] **Step 5: Run `npx vitest run`, `npx tsc -b`, `npx biome check`, `npm run e2e` and the visual suite.** Expected: all pass.
- [ ] **Step 6: Commit** with `feat(calendar): calendar settings in the schedule settings card`.
