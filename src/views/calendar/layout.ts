import { formatDay, formatRange, monthLabel, weekdayLabels } from '../../i18n/i18n'
import { eachDay, parseDay, toISODay } from '../../model/dates'
import type { ISODate, Locale, Schedule } from '../../model/types'
import { MAX_SPAN_MONTHS } from '../../model/validate'

export interface CalendarDay {
  date: ISODate
  day: number
  phaseColors: string[]
  phaseIds: string[] // parallel to phaseColors
  milestones: string[]
  milestoneIds: string[] // parallel to milestones
}
export interface CalendarMonth {
  year: number
  month0: number
  label: string
  weeks: (CalendarDay | null)[][] // 7 slots per week; null = padding
}
export interface LegendEntry {
  kind: 'phase' | 'milestone'
  label: string
  color?: string
  range: string
}
export interface CalendarLayout {
  weekdays: string[]
  months: CalendarMonth[]
  legend: LegendEntry[]
}

export const RANGE_MAX_EXTRA = 72

/** 'YYYY-MM' -> month key (y*12+m0), or null when unset/invalid. */
function ymKey(ym: string | null): number | null {
  const m = ym ? /^(\d{4})-(\d{2})$/.exec(ym) : null
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null
}

/** `s` must already be renderable (valid dates, end >= start). */
export function computeCalendar(
  s: Schedule,
  locale: Locale,
  // reach: a date the range must include (e.g. where a live drag has got to).
  // extraMonths: empty months appended after the last month shown.
  opts: { extraMonths?: number; reach?: ISODate } = {},
): CalendarLayout {
  const weekdays = weekdayLabels(locale, s.weekStartsOn)
  const dates: ISODate[] = []
  for (const p of s.phases) {
    dates.push(p.start, p.end)
    for (const t of p.tasks) dates.push(t.start, t.end)
  }
  for (const m of s.milestones) dates.push(m.date)

  // Month range, in month keys (y*12+m0). The project's months are always
  // shown; the show from/until range only adds up to RANGE_MAX_EXTRA more
  // either side. With no dates the range alone is shown.
  const ends = [ymKey(s.calendar.from), ymKey(s.calendar.until)].filter(
    (k): k is number => k !== null,
  )
  const rangeLo = ends.length ? Math.min(...ends) : null
  const rangeHi = ends.length ? Math.max(...ends) : null
  let lo: number
  let hi: number
  let firstYear: number
  if (dates.length === 0) {
    if (rangeLo === null || rangeHi === null) return { weekdays, months: [], legend: [] }
    lo = rangeLo
    hi = Math.min(rangeHi, rangeLo + MAX_SPAN_MONTHS)
    firstYear = Math.floor(lo / 12)
  } else {
    const sorted = [...dates].sort() // ISO strings sort chronologically
    const first = parseDay(sorted[0] as string)
    const lastISO = sorted[sorted.length - 1] as string
    const last = parseDay(lastISO)
    if (!first || !last) return { weekdays, months: [], legend: [] }
    const projFirst = first.getFullYear() * 12 + first.getMonth()
    const projLast = last.getFullYear() * 12 + last.getMonth()
    lo = Math.max(Math.min(projFirst, rangeLo ?? projFirst), projFirst - RANGE_MAX_EXTRA)
    hi = Math.min(Math.max(projLast, rangeHi ?? projLast), projLast + RANGE_MAX_EXTRA)
    firstYear = first.getFullYear()
  }
  const reach = opts.reach ? parseDay(opts.reach) : null
  if (reach) hi = Math.max(hi, reach.getFullYear() * 12 + reach.getMonth())
  hi += Math.max(0, opts.extraMonths ?? 0)

  const colorsByDay = new Map<ISODate, string[]>()
  const phaseIdsByDay = new Map<ISODate, string[]>()
  for (const p of s.phases) {
    for (const d of eachDay(p.start, p.end)) {
      const list = colorsByDay.get(d) ?? []
      list.push(p.color)
      colorsByDay.set(d, list)
      const ids = phaseIdsByDay.get(d) ?? []
      ids.push(p.id)
      phaseIdsByDay.set(d, ids)
    }
  }
  const milestonesByDay = new Map<ISODate, string[]>()
  const milestoneIdsByDay = new Map<ISODate, string[]>()
  for (const m of [...s.milestones].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  )) {
    const list = milestonesByDay.get(m.date) ?? []
    list.push(m.name)
    milestonesByDay.set(m.date, list)
    const ids = milestoneIdsByDay.get(m.date) ?? []
    ids.push(m.id)
    milestoneIdsByDay.set(m.date, ids)
  }

  const months: CalendarMonth[] = []
  let y = Math.floor(lo / 12)
  let mo = lo % 12
  while (y * 12 + mo <= hi) {
    const lead = (new Date(y, mo, 1).getDay() - s.weekStartsOn + 7) % 7
    const count = new Date(y, mo + 1, 0).getDate()
    const slots: (CalendarDay | null)[] = Array.from({ length: lead }, () => null)
    for (let day = 1; day <= count; day++) {
      const date = toISODay(new Date(y, mo, day))
      slots.push({
        date,
        day,
        phaseColors: colorsByDay.get(date) ?? [],
        phaseIds: phaseIdsByDay.get(date) ?? [],
        milestones: milestonesByDay.get(date) ?? [],
        milestoneIds: milestoneIdsByDay.get(date) ?? [],
      })
    }
    while (slots.length % 7 !== 0) slots.push(null)
    const weeks: (CalendarDay | null)[][] = []
    for (let i = 0; i < slots.length; i += 7) weeks.push(slots.slice(i, i + 7))
    months.push({ year: y, month0: mo, label: monthLabel(y, mo, locale), weeks })
    mo++
    if (mo > 11) {
      mo = 0
      y++
    }
  }

  const legend: LegendEntry[] = s.phases.map((p) => ({
    kind: 'phase',
    label: p.name,
    color: p.color,
    range: formatRange(p.start, p.end, locale),
  }))
  for (const m of [...s.milestones].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  )) {
    const d = parseDay(m.date)
    legend.push({
      kind: 'milestone',
      label: m.name,
      range: formatDay(m.date, locale, d !== null && d.getFullYear() !== firstYear),
    })
  }
  return { weekdays, months, legend }
}
