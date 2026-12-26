# Gantt weeks — design

## Intent

Make it plain that the Gantt's unit of work is the week. Each month in the
header is made of 4 or 5 whole weeks, so a reader can count how many weeks a
phase or task takes.

## Approaches considered

- **A · Real weeks (Sun–Sat):** true week boundaries, but each month's first
  and last weeks are partial, so a month touches 5–6 weeks.
- **B · Month-owned weeks:** W1 = days 1–7, … W5 = 29–end. Always 4–5 cells,
  but W5 is 1–3 days and weeks don't start on Sunday.
- **C · Whole weeks, each assigned to one month (picked):** Sun–Sat weeks;
  each belongs to the month most of its days fall in, i.e. the month of its
  Wednesday. Every month gets exactly 4 or 5 full weeks. Month boundaries in the
  header sit on week boundaries, a few days off the 1st.

The user picked C, then asked that the week labels be a setting rather than a
single style (choosing from three rendered mockups).

## Design

- **Header:** two rows. The navy month row spans each month's weeks. A lighter
  week row below it has one cell per week.
- **Week labels (new per-schedule setting, Settings card, "Gantt" group):**
  - *Week of month* (default): W1, W2, … restarting each month.
  - *Project week*: one running count 1, 2, 3 … from the first week shown.
  - The week prefix is localized (en "W", pt-BR/es/fr "S" for
    semana/semaine). In project mode the left header cell of the week row
    reads "Week" (localized).
- **Range:** from the Sunday of the first shown month's W1 to the Saturday of
  the last shown month's last week. "Extra month while dragging" adds that
  next month's weeks.
- **Body:** alternating light background per week, a stronger line where a
  month begins, faint lines between weeks.
- **Unchanged:** bars, milestones and drag stay exact to the day; the calendar
  view is untouched; exports include the new header as drawn.
- **Stored data:** `Schedule.gantt = { weekLabels: 'month' | 'project' }`,
  sanitized with a per-field default like `calendar`. Older data opens with the
  default; older tabs don't erase it (PR #43).

## Calls made by me (the user can override)

- A week belongs to the month of its Wednesday (majority of its days).
- Week stripes replace the row zebra stripes, so the body doesn't become a
  checkerboard.
- A week label is drawn only if it fits its cell. Very long projects show
  lines and stripes without labels instead of overlapping text.
- Default is *Week of month*, matching "each month is 4–5 weeks".

## Left to the builder

Exact header heights, colours within the existing palette, and label-fit
measurement, matching the mockups (W1–W5 and project-count variants).
