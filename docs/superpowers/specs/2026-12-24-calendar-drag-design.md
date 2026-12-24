# Calendar drag-to-edit — design

Status: approved 2026-12-24 · Issue #29 · Builds on the v1 design (`2026-12-24-timespan-design.md`, "Later").

## Intent

The user expects to work on the calendar more often than in the tables. Sketching and adjusting a
timeline by eye should be faster than typing dates. The tables stay; drag is a second way to edit
the same store, and the tables update live.

## Goals

- **Create:** press on a day with no phase and drag across days. On release, a phase covering
  exactly that range (inclusive) is created, with the next palette color and the default localized
  name. Its name field in the Phases table gets focus so the user can type straight away.
- **Resize:** pressing the first or last day of an existing phase and dragging moves that phase's
  start or end. A one-day phase: dragging left moves the start, dragging right moves the end. The
  range can't invert: dragging the end before the start clamps to a one-day phase.
- **Move:** pressing any other day of a phase and dragging shifts the whole phase by the day offset,
  keeping its length. Its tasks keep their dates (the existing "task outside its phase" warning
  covers any mismatch).
- **Milestones:** pressing a day's milestone diamond and dragging moves that milestone to the day
  under the pointer. If a day has several milestones, the first by sort order moves.
- **Striped days** (overlapping phases): the press picks the phase whose stripe is under the pointer.
- **Live feedback:** while dragging, the days the result would cover get an outline highlight
  (navy, 2px) and the cursor reflects the mode (`copy` create, `ew-resize` resize, `grabbing`
  move/milestone). Nothing is written to the store until release.
- **Edge of the calendar:** while a drag is active, one extra month is rendered after the last
  month, so a phase or milestone can be dragged into it. Dragging outside the calendar keeps the
  last valid day.
- **Cancel:** Esc during a drag, or releasing outside any day on a create drag, cancels with no
  change. A press and release on the same day without movement is a click: it does nothing for
  create, resize and move (no accidental one-day phases), except a click on an empty day still does
  nothing.
- **Export is untouched:** no highlight, cursor or extra month ever appears in PNG/PDF.

## Non-goals

- Undo/redo of finished drags.
- Dragging in the Gantt (separate later work), dragging tasks, creating milestones by drag.
- Touch-specific gestures beyond what pointer events give for free (no long-press menus).
- Keyboard equivalent of dragging (the tables remain the accessible editing path).

## Anti-goals

- Any edit affordance leaking into exported images.
- Accidental edits from simple clicks or from scrolling the page.

## Constraints

- Dates remain ISO strings parsed only via `parseDay()`; date math via the existing helpers
  (`addDaysISO`, `daysBetween`).
- Store edits go through the existing actions (`addPhase` + `updatePhase`, `updateMilestone`), one
  store update per release so autosave and cross-tab sync see one change.
- The calendar layout stays a pure function; the view stays SVG drawn by `CalendarView`.

## Approaches

1. **Pointer handlers on the calendar SVG + hit-testing by `data-*` attributes (picked).** The
   existing day tiles already carry `data-date`; add `data-phase-id` to stripes and
   `data-milestone-id` to diamonds. A small drag hook (pure reducer for the drag state + pointer
   capture on the SVG) resolves the element under the pointer (`document.elementFromPoint` →
   closest `[data-date]`). The highlight and the extra month are rendered only when an `interactive`
   prop is set (the preview); export strips anything marked `data-export="omit"` in
   `prepareSvgForExport`. Small, reuses the existing view, testable as a pure reducer.
2. **Transparent hit-grid overlay** computed from the layout geometry. Decouples input from drawing,
   but duplicates tile geometry and needs its own stripe/diamond hit areas — more code for no gain.
3. **Separate interactive calendar component** for editing, with the export view unchanged. Cleanest
   export isolation, but two calendars to keep visually identical — rejected.

## Design (calls made)

- `computeCalendar` days expose which phases fill them (`phaseIds`, parallel to `phaseColors`) and
  milestone ids; an option `extraMonths` (default 0) appends empty months.
- Drag logic lives in a pure module (`src/views/calendar/drag.ts`): given the schedule, the press
  target (date, phase id or milestone id) and the current date, it returns the mode and the
  proposed result (a date range or a milestone date). Unit-tested without the DOM.
- `CalendarView` gets an optional `interactive` prop; PreviewPane passes it. When set, it attaches
  pointer handlers, renders the highlight overlay (marked `data-export="omit"`) and the extra month
  during a drag.
- On create, focus moves to the new phase's name input via its accessible label (the Phases table
  already labels name inputs).
- e2e covers create, resize and move with Playwright mouse drags, and that an export taken after a
  drag contains no `data-export="omit"` elements.

## Left to the builder

File layout within `src/views/calendar/`, highlight styling details within the stated look, how
the hook is wired, test names.
