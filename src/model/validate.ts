import { parseDay } from './dates'
import { PALETTE } from './palette'
import type {
  CalendarSettings,
  DayStyle,
  GanttSettings,
  Milestone,
  Phase,
  Schedule,
  Task,
  YearMonth,
} from './types'

export type IssueCode = 'missing-name' | 'missing-date' | 'end-before-start' | 'task-outside-phase'

export interface Issue {
  itemId: string
  field?: 'name' | 'start' | 'end' | 'date'
  code: IssueCode
  severity: 'error' | 'warning'
}

function checkRange(item: { id: string; start: string; end: string }, out: Issue[]): boolean {
  const s = parseDay(item.start)
  const e = parseDay(item.end)
  if (!s) out.push({ itemId: item.id, field: 'start', code: 'missing-date', severity: 'error' })
  if (!e) out.push({ itemId: item.id, field: 'end', code: 'missing-date', severity: 'error' })
  if (s && e && e.getTime() < s.getTime()) {
    out.push({ itemId: item.id, field: 'end', code: 'end-before-start', severity: 'error' })
    return false
  }
  return Boolean(s && e)
}

function checkName(item: { id: string; name: string }, out: Issue[]) {
  if (item.name.trim() === '')
    out.push({ itemId: item.id, field: 'name', code: 'missing-name', severity: 'error' })
}

export function validateSchedule(s: Schedule): Issue[] {
  const out: Issue[] = []
  for (const p of s.phases) {
    checkName(p, out)
    const phaseOk = checkRange(p, out)
    for (const t of p.tasks) {
      checkName(t, out)
      const taskOk = checkRange(t, out)
      if (phaseOk && taskOk && (t.start < p.start || t.end > p.end)) {
        out.push({ itemId: t.id, code: 'task-outside-phase', severity: 'warning' })
      }
    }
  }
  for (const m of s.milestones) {
    checkName(m, out)
    if (!parseDay(m.date))
      out.push({ itemId: m.id, field: 'date', code: 'missing-date', severity: 'error' })
  }
  return out
}

function rangeRenderable(item: { start: string; end: string }): boolean {
  const s = parseDay(item.start)
  const e = parseDay(item.end)
  return Boolean(s && e && e.getTime() >= s.getTime())
}

// Checked per collection (not by id) so duplicate ids across phases, tasks and
// milestones cannot make a valid item disappear.
export function renderableSchedule(s: Schedule): Schedule {
  return {
    ...s,
    phases: s.phases
      .filter(rangeRenderable)
      .map((p) => ({ ...p, tasks: p.tasks.filter(rangeRenderable) })),
    milestones: s.milestones.filter((m) => parseDay(m.date) !== null),
  }
}

export const MAX_SPAN_MONTHS = 120

/** True when the earliest start to latest end of a renderable schedule exceeds 120 months. */
export function exceedsMaxSpan(s: Schedule): boolean {
  const days: Date[] = []
  for (const p of s.phases) {
    for (const d of [p.start, p.end, ...p.tasks.flatMap((t) => [t.start, t.end])]) {
      const x = parseDay(d)
      if (x) days.push(x)
    }
  }
  for (const m of s.milestones) {
    const x = parseDay(m.date)
    if (x) days.push(x)
  }
  if (days.length === 0) return false
  const t = days.map((d) => d.getTime())
  const a = new Date(Math.min(...t))
  const b = new Date(Math.max(...t))
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
  return months > MAX_SPAN_MONTHS
}

export type ParseResult =
  | { ok: true; schedule: Schedule }
  | { ok: false; error: 'invalid-json' | 'not-a-schedule' | 'unsupported-version' }

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

function isTask(v: unknown): v is Task {
  return isRec(v) && isStr(v.id) && isStr(v.name) && isStr(v.start) && isStr(v.end)
}
function isPhase(v: unknown): v is Phase {
  return (
    isRec(v) &&
    isStr(v.id) &&
    isStr(v.name) &&
    isStr(v.start) &&
    isStr(v.end) &&
    isStr(v.color) &&
    Array.isArray(v.tasks) &&
    v.tasks.every(isTask)
  )
}
function isMilestone(v: unknown): v is Milestone {
  return isRec(v) && isStr(v.id) && isStr(v.name) && isStr(v.date)
}

// Structural guard shared by JSON import and localStorage loading.
export function isSchedule(v: unknown): v is Schedule {
  return (
    isRec(v) &&
    v.version === 1 &&
    isStr(v.id) &&
    isStr(v.title) &&
    isStr(v.updatedAt) &&
    Array.isArray(v.phases) &&
    v.phases.every(isPhase) &&
    Array.isArray(v.milestones) &&
    v.milestones.every(isMilestone)
  )
}

const HEX6 = /^#[0-9a-f]{6}$/i

export const DEFAULT_CALENDAR: CalendarSettings = {
  dayStyle: 'squares',
  monthsPerRow: 4,
  from: null,
  until: null,
}

export const DEFAULT_GANTT: GanttSettings = { weekLabels: 'month' }

export function isYearMonth(v: unknown): v is YearMonth {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})$/.exec(v)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  return y >= 1900 && y <= 2199 && mo >= 1 && mo <= 12
}

/** Field by field: any invalid field falls back to its default; never rejects. */
export function sanitizeCalendar(v: unknown): CalendarSettings {
  const c: Rec = isRec(v) ? v : {}
  const mpr = c.monthsPerRow
  return {
    dayStyle: (c.dayStyle === 'squares' || c.dayStyle === 'highlighter'
      ? c.dayStyle
      : DEFAULT_CALENDAR.dayStyle) as DayStyle,
    monthsPerRow:
      mpr === 1 || mpr === 2 || mpr === 3 || mpr === 4 || mpr === 5 || mpr === 6
        ? mpr
        : DEFAULT_CALENDAR.monthsPerRow,
    from: isYearMonth(c.from) ? c.from : null,
    until: isYearMonth(c.until) ? c.until : null,
  }
}

/** Field by field: an invalid field falls back to its default; never rejects. */
export function sanitizeGantt(v: unknown): GanttSettings {
  const g: Rec = isRec(v) ? v : {}
  return {
    weekLabels:
      g.weekLabels === 'month' || g.weekLabels === 'project'
        ? g.weekLabels
        : DEFAULT_GANTT.weekLabels,
  }
}

function pickTask(t: Task): Task {
  return { id: t.id, name: t.name, start: t.start, end: t.end }
}

function pickPhase(p: Phase, index: number): Phase {
  return {
    id: p.id,
    name: p.name,
    start: p.start,
    end: p.end,
    color: HEX6.test(p.color) ? p.color.toUpperCase() : (PALETTE[index % PALETTE.length] as string),
    tasks: p.tasks.map(pickTask),
  }
}

function pickMilestone(m: Milestone): Milestone {
  return { id: m.id, name: m.name, date: m.date }
}

// Rebuilds the schedule from declared fields only: foreign files never smuggle extra props in.
export function sanitizeSchedule(v: Schedule): Schedule {
  return {
    version: 1,
    id: v.id,
    title: v.title,
    phases: v.phases.map(pickPhase),
    milestones: v.milestones.map(pickMilestone),
    calendar: sanitizeCalendar((v as { calendar?: unknown }).calendar),
    gantt: sanitizeGantt((v as { gantt?: unknown }).gantt),
    updatedAt: v.updatedAt,
  }
}

export function parseScheduleJson(text: string): ParseResult {
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch {
    return { ok: false, error: 'invalid-json' }
  }
  if (!isRec(v)) return { ok: false, error: 'not-a-schedule' }
  if (v.version !== 1) {
    return {
      ok: false,
      error: typeof v.version === 'number' ? 'unsupported-version' : 'not-a-schedule',
    }
  }
  if (!isSchedule(v)) return { ok: false, error: 'not-a-schedule' }
  return { ok: true, schedule: sanitizeSchedule(v) }
}
