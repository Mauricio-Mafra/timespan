import { shortMonthYear } from '../../i18n/i18n'
import { daysBetween, parseDay, toISODay } from '../../model/dates'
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
export interface GanttTick {
  x: number
  label: string
  major: boolean // major = month start, minor = week start (label '')
}
export interface GanttMilestone {
  id: string
  x: number
  label: string
  date: ISODate
}
export interface GanttLayout {
  rows: GanttRow[]
  ticks: GanttTick[]
  milestones: GanttMilestone[]
  height: number
  dayWidth: number
  rangeStart: ISODate
  totalDays: number
}

const DEFAULTS = { width: 1123, labelWidth: 260, rowHeight: 28, axisHeight: 48, extraMonths: 0 }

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
    ticks: [],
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

  const rangeStart = toISODay(new Date(first.getFullYear(), first.getMonth(), 1))
  const rangeEnd = toISODay(new Date(last.getFullYear(), last.getMonth() + 1 + extraMonths, 0))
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

  const ticks: GanttTick[] = []
  const cursor = new Date(first.getFullYear(), first.getMonth(), 1)
  for (let i = 0; i < totalDays; i++) {
    const x = labelWidth + i * dayWidth
    if (cursor.getDate() === 1) {
      ticks.push({
        x,
        label: shortMonthYear(cursor.getFullYear(), cursor.getMonth(), locale),
        major: true,
      })
    } else if (cursor.getDay() === s.weekStartsOn) {
      ticks.push({ x, label: '', major: false })
    }
    cursor.setDate(cursor.getDate() + 1)
  }

  const milestones = [...s.milestones]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((m) => ({ id: m.id, x: xOf(m.date) + dayWidth / 2, label: m.name, date: m.date }))

  return {
    rows,
    ticks,
    milestones,
    height: axisHeight + rows.length * rowHeight,
    dayWidth,
    rangeStart,
    totalDays,
  }
}
