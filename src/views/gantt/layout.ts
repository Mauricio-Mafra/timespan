import { shortMonth, shortMonthYear } from '../../i18n/i18n'
import { addDaysISO, daysBetween, parseDay, toISODay } from '../../model/dates'
import type { ISODate, Locale, Schedule } from '../../model/types'

export interface GanttOptions {
  width: number
  labelWidth: number
  rowHeight: number
  axisHeight: number
  extraMonths?: number // whole months appended after the last date (default 0)
}
export interface GanttRow {
  kind: 'phase' | 'task'
  id: string
  phaseId: string // own id for phases, parent phase id for tasks
  label: string
  color: string
  x: number
  width: number
  y: number // top edge, measured from the top of the chart area
}
export interface GanttMonth {
  x: number
  width: number
  label: string
  short: string // month name without the year
}
export interface GanttWeek {
  x: number
  width: number // 7 * dayWidth
  start: ISODate // the Sunday
  inMonth: number // 1..5, restarts each month
  index: number // 1-based count from the first week shown
  monthStart: boolean // first week of its month
}
export interface GanttMilestone {
  id: string
  x: number
  label: string
  date: ISODate
}
export interface GanttLayout {
  rows: GanttRow[]
  months: GanttMonth[]
  weeks: GanttWeek[]
  milestones: GanttMilestone[]
  height: number
  dayWidth: number
  rangeStart: ISODate
  totalDays: number
}

const DEFAULTS = { width: 1123, labelWidth: 260, rowHeight: 28, axisHeight: 48, extraMonths: 0 }

/** Sunday on or before `d`. */
function sundayOnOrBefore(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay())
}

/** Month (year, 0-based month) of the week starting on `sunday`: that of its Wednesday. */
function weekMonth(sunday: Date): { year: number; month: number } {
  const wed = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + 3)
  return { year: wed.getFullYear(), month: wed.getMonth() }
}

/** `s` must already be renderable (valid dates, end >= start). */
export function computeGantt(
  s: Schedule,
  locale: Locale,
  opts: Partial<GanttOptions> = {},
): GanttLayout {
  const {
    width,
    labelWidth,
    rowHeight,
    axisHeight,
    extraMonths: extra,
  } = {
    ...DEFAULTS,
    ...opts,
  }
  const extraMonths = extra ?? 0
  const dates: ISODate[] = []
  for (const p of s.phases) {
    dates.push(p.start, p.end)
    for (const t of p.tasks) dates.push(t.start, t.end)
  }
  for (const m of s.milestones) dates.push(m.date)
  const empty: GanttLayout = {
    rows: [],
    months: [],
    weeks: [],
    milestones: [],
    height: axisHeight,
    dayWidth: 0,
    rangeStart: '',
    totalDays: 0,
  }
  if (dates.length === 0) return empty

  const sorted = [...dates].sort() // ISO strings sort chronologically
  const first = parseDay(sorted[0] as string)
  const last = parseDay(sorted[sorted.length - 1] as string)
  if (!first || !last) return empty

  // Whole weeks, each in the month of its Wednesday.
  const firstWeek = weekMonth(sundayOnOrBefore(first))
  const firstOfMonth = new Date(firstWeek.year, firstWeek.month, 1)
  const firstWed = 1 + ((3 - firstOfMonth.getDay() + 7) % 7)
  const rangeStart = toISODay(new Date(firstWeek.year, firstWeek.month, firstWed - 3))

  const lastWeek = weekMonth(sundayOnOrBefore(last))
  const endMonth = new Date(lastWeek.year, lastWeek.month + extraMonths, 1)
  const monthEnd = new Date(endMonth.getFullYear(), endMonth.getMonth() + 1, 0)
  const lastWed = monthEnd.getDate() - ((monthEnd.getDay() - 3 + 7) % 7)
  const rangeEnd = toISODay(new Date(endMonth.getFullYear(), endMonth.getMonth(), lastWed + 3))
  const totalDays = daysBetween(rangeStart, rangeEnd) + 1
  const dayWidth = (width - labelWidth) / totalDays
  const xOf = (d: ISODate) => labelWidth + daysBetween(rangeStart, d) * dayWidth

  const rows: GanttRow[] = []
  const pushRow = (
    kind: GanttRow['kind'],
    id: string,
    phaseId: string,
    label: string,
    color: string,
    start: ISODate,
    end: ISODate,
  ) => {
    rows.push({
      kind,
      id,
      phaseId,
      label,
      color,
      x: xOf(start),
      width: (daysBetween(start, end) + 1) * dayWidth,
      y: axisHeight + rows.length * rowHeight,
    })
  }
  for (const p of s.phases) {
    pushRow('phase', p.id, p.id, p.name, p.color, p.start, p.end)
    for (const t of p.tasks) pushRow('task', t.id, p.id, t.name, p.color, t.start, t.end)
  }

  const weeks: GanttWeek[] = []
  const months: GanttMonth[] = []
  let lastKey = ''
  for (let i = 0; i < totalDays / 7; i++) {
    const start = addDaysISO(rangeStart, i * 7)
    const sunday = parseDay(start) as Date
    const { year, month } = weekMonth(sunday)
    const key = `${year}-${month}`
    const monthStart = key !== lastKey
    lastKey = key
    const x = labelWidth + i * 7 * dayWidth
    const prev = weeks[weeks.length - 1]
    weeks.push({
      x,
      width: 7 * dayWidth,
      start,
      inMonth: monthStart || !prev ? 1 : prev.inMonth + 1,
      index: i + 1,
      monthStart,
    })
    if (monthStart) {
      months.push({
        x,
        width: 7 * dayWidth,
        label: shortMonthYear(year, month, locale),
        short: shortMonth(month, locale),
      })
    } else {
      const m = months[months.length - 1]
      if (m) m.width += 7 * dayWidth
    }
  }

  const milestones = [...s.milestones]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((m) => ({ id: m.id, x: xOf(m.date) + dayWidth / 2, label: m.name, date: m.date }))

  return {
    rows,
    months,
    weeks,
    milestones,
    height: axisHeight + rows.length * rowHeight,
    dayWidth,
    rangeStart,
    totalDays,
  }
}
