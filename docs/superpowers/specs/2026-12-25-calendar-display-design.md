# Calendar display settings: highlighter style, months per row, range

## Intent

The user wants more control over how the calendar looks when they print or share it:

- **Highlighter style.** An alternative to the per-day squares, where a phase's days
  read as one continuous mark. The user picked "C · Highlighter" from three mockups:
  a soft, half-height tinted band behind the day numbers, like a marker pen.
- **Months per row.** For example 3 months per line instead of today's fixed 4.
- **Range.** Show more months than the project covers. For example, a whole-year
  calendar for an October–December project.

The editor preview is exactly what gets exported (export clones the live SVG), so every
setting changes the preview and the PNG/PDF alike.

## Goals

- Each schedule stores three calendar settings, edited in its Settings card:
  - **Day style:** `Squares` (default, today's look) or `Highlighter`.
  - **Months per row:** 1–6, default 4.
  - **Show from / Show until:** two month pickers. Each is either *Automatic*, the default
    (fit the project, as today), or a specific month and year.
- **The range can only add months, never cut the project** (user decision). The months
  shown are:
  - from the earlier of (Show from, first month with a date in the project)
  - to the later of (Show until, last month with a date in the project).
- A schedule with no dates but a chosen range shows that range as an empty calendar. With
  no dates and no range, it shows nothing, as today.
- Drag-to-edit, the resize arrows, the drag highlight and the drag's extra months all keep
  working in both styles and with any months-per-row setting.
- Settings travel with the schedule:
  - saved in localStorage
  - included in JSON export/import
  - synced across tabs
  - a schedule without them (older data or JSON) loads with the defaults.

## Non-goals

- The Gantt is unchanged. It ignores these settings.
- No per-language or per-export overrides. The settings belong to the schedule.
- No change to the legend's content.

## Anti-goals

- Hiding any project date. The range never cuts.
- Exports that differ from the preview.
- Losing the drag target area in Highlighter style. The whole day must stay grabbable,
  not only the thin band.

## Design decisions

### Data

- `Schedule.calendar`:

  ```ts
  { dayStyle: 'squares' | 'highlighter'; monthsPerRow: 1|2|3|4|5|6; from: YearMonth | null; until: YearMonth | null }
  ```

  - `YearMonth` is the string `'YYYY-MM'`.
  - `null` means Automatic.
  - Years are limited to the app's existing 1900–2199 range.
- Loading and import fill in defaults for missing or invalid fields:
  `{ dayStyle: 'squares', monthsPerRow: 4, from: null, until: null }`.
  - An invalid value falls back to its own default. It does not reject the schedule.
  - The schedule `version` stays 1. The field is optional on input and always present
    after `sanitizeSchedule`.
- The store gets `updateCalendar(patch)`, which makes one store update per call.
- **Span limit (my call, simplified after the builder check):**
  - The project's own months are always shown in full, however long the project is.
  - The range can add at most 60 months before the project's first month and 60 months
    after its last month. A stored `from`/`until` beyond that is clamped in the layout.
  - The year selects only offer years within 5 years of the project's first or last year
    (or of the current year when there are no dates), plus the stored year if it falls
    outside that window. So in normal use the clamp never triggers, and no warning is
    needed.
- The store has no undo history, so `updateCalendar` is a plain edit like `updateSettings`.

### Settings card UI

- A "Calendar" group under the existing fields in `ScheduleSettings`, with three controls:
  - **Day style:** a select with Squares / Highlighter.
  - **Months per row:** a select with 1–6.
  - **Show from / Show until:** each is a month select plus a year select.
    - The month select's first option is "Automatic". Picking it clears that end and
      disables the year select.
    - Picking a month while the year is unset uses the year of the project's
      first/last date, or the current year if the project has no dates.
    - Not `<input type="month">`: desktop Firefox doesn't support it.
- When "Show from" is after "Show until", both are still honored as "add months" bounds,
  so nothing breaks. Settings shows a one-line hint that the range is reversed.
- All labels are translated into the app's four languages (pt-BR, en, es, fr).

### Months per row

- The card width follows from the count: `CARD_W = (W - 2·MARGIN - (cols-1)·GUTTER) / cols`.
- Everything inside a card scales uniformly with factor
  `k = CARD_W / CARD_W(4 cols)`. That covers the header, weekday labels, tile pitch and
  size, fonts, the milestone diamond and the resize arrows.
- At 4 per row the output is identical to today. The existing visual baselines must not
  change.
- The legend and title are not scaled.
- Scaling is a `transform="scale(k)"` on each card's content group. Text is measured at
  the unscaled size, so `textMetrics` is unchanged.
- There is no clamp at either end. At 6 per row, text is about 0.67× today's size. At 1
  per row, cards are 4× taller, and the SVG height simply follows.
- The PDF export already scales the SVG to fit an A4 landscape page, and the PNG follows
  the SVG size. Neither needs changes.

### Highlighter style

- **Each phase day shows a tinted band behind the number:**
  - half the tile height, vertically centred
  - the phase colour at about 45% opacity.
- **Consecutive days merge into one band** when both of these hold:
  - they belong to the same phase
  - they are in the same week row and the same month card.
  The band covers the gaps between tiles. A band starts a new segment when the set of
  phases on a day changes.
- **Corners:** a band end is rounded only at the phase's real start or end day. Ends at a
  week wrap or a month edge are square.
- **Overlapping phases** split the band height into equal lanes, in phase order.
- **Only phases draw bands.** Tasks don't. Milestones keep their diamond.
- **Lane heights follow each day's own phase count.** When the set of phases changes,
  the band segment ends and a new one starts with its own lane split.
- **Day numbers:** dark ink, bold on phase days and regular otherwise, with no halo.
- **Non-phase days** show the plain number with no square. *Builder's call (the
  mockup had no such days):* if a check shows it reads poorly, keep today's light outline
  squares for non-phase days and note it in the PR.
- **Milestone diamonds** stay where they are today, at the top-right of the tile.
- **Drag hit area:** each day keeps a full-tile invisible hit area.
  - It is divided into horizontal lanes, one per phase on that day, each carrying that
    phase's `data-phase-id`.
  - A day with no phases has a single plain hit area.
  - This keeps drag behaviour identical to Squares mode.
  - The hit areas carry `data-export="omit"` only if they are visible. Transparent fills
    are fine in export, but must not change pixels.

### Range in the layout

- `computeCalendar` already extends to a `reach` date and adds `extraMonths` during a
  drag (PR #35). It gains the start and end bounds from `calendar.from` and
  `calendar.until`, applying the "earlier of / later of" rule above.
- The drag's `reach` and `extraMonths` apply on top of that, after the clamp. A drag can
  always reach the month after its own proposal.
- Months added by the range are normal months in every way. Phases can be dragged into
  them, and new phases can be created there by dragging.

## Approaches considered

1. **Settings stored per schedule, preview = export (chosen).** Simple, and keeps the
   WYSIWYG rule the app already follows.
2. **An export dialog with one-off options.** This was rejected: the preview would no
   longer match the export, and the options would have to be set again on every export.
3. **App-wide settings.** This was rejected: different schedules want different layouts,
   for example a year view for one and a quarter for another.

## Left to the builder

- Exact opacity of the highlighter tint, between 0.4 and 0.5, chosen so dark ink stays
  readable on every palette colour.
- Exact spacing and arrangement of the Calendar group in the Settings card, within the
  existing card styles.
