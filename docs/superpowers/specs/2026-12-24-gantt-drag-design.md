# Gantt drag-to-edit — design

Status: approved 2026-12-24 · Issue #31 · Follows the calendar drag design (`2026-12-24-calendar-drag-design.md`).

## Intent

Adjust a plan by eye on the Gantt, especially **tasks**, which only the Gantt shows and which have
no visual editor yet. The tables stay; drag edits the same store and the tables update live.

## Goals

- **Phase and task bars:** drag the left edge to change the start, the right edge to change the end,
  the middle to move the bar keeping its length. Edge grab zone: 6 viewBox units inside each end, or
  a third of the bar when the bar is narrower than 18 units, so short bars stay movable.
- **Moving a phase moves its tasks** by the same number of days. Resizing a phase never touches its
  tasks. Moving or resizing a task touches only that task (the existing "outside its phase" warning
  covers mismatches).
- **The calendar's move changes to match:** moving a phase on the calendar also moves its tasks.
- **Milestones:** drag the diamond or its dashed line sideways to change the date.
- **Day snapping:** the pointer's horizontal position maps to a whole day; edits are day offsets from
  the pressed day (resize/move use `new = old + (current − origin)`). A resize can't invert: start
  clamps to ≤ end and end to ≥ start (one-day minimum).
- **Hover cues:** over a bar edge the cursor is `ew-resize`, over a bar middle or a milestone `grab`;
  while moving `grabbing`. Hover cues only in the interactive preview.
- **Live feedback:** while dragging, a ghost outline (navy, 2px, dashed) shows the proposed bar on its
  row, with a small date-range label above it in the app language (e.g. "29 Sep – 13 Oct"); for a
  milestone, a ghost dashed line plus its date label. Nothing is written until release.
- **Edge of the timeline:** when the pointer is at or past the last day of the timeline, the timeline
  grows by one month (the axis rescales once, at the edge where growth is expected). Positions left of
  the first day clamp to the first day.
- **Cancel / clicks:** Esc cancels; a press and release on the same day changes nothing; touch pointers
  are ignored (mouse and pen only), as on the calendar.
- **One store update per release**; exports never include ghosts, labels or the extra month.

## Non-goals

Creating bars by dragging on empty rows; reordering rows; dragging tasks between phases; undo/redo;
keyboard dragging (tables remain the accessible path).

## Anti-goals

Edit affordances leaking into exports; accidental edits from clicks or scrolling; a timeline that
rescales under the pointer in the middle of the chart.

## Approaches

1. **Pointer handlers on the Gantt SVG, date from x via layout geometry (picked).** The layout already
   maps dates to x linearly (`dayWidth`); expose the range start so the view can invert x → date.
   Bars carry `data-row-id`/kind attributes for the press target. A pure `ganttDrag.ts` module holds
   modes and proposals; a hook wires pointer events, mirroring the calendar's proven structure.
2. **Generalize the calendar's `drag.ts` for both views.** Less code in theory, but the calendar picks
   modes by which day was pressed while the Gantt picks them by x-zones and needs tasks and day
   offsets — the shared module would fork internally. Rejected.
3. **Hit-testing per day via invisible day columns.** Thousands of elements on long schedules — rejected.

## Design (calls made)

- `computeGantt(s, locale, opts)` gains `extraMonths` (default 0) and exposes `rangeStart: ISODate`
  and `totalDays: number` in the layout.
- Store: new `shiftPhase(id, days)` moves a phase and all its tasks in one update; used by both the
  Gantt and the calendar for phase moves. Task edits use `updateTask`.
- `GanttView` gets `interactive` (PreviewPane passes it on the Gantt tab).
- e2e covers phase resize, phase move (tasks shift too), task resize and task move, and milestone move.

## Left to the builder

File layout under `src/views/gantt/`, ghost/label styling within the stated look, test names.
