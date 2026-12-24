import { addDaysISO, daysBetween } from '../../model/dates'
import type { ISODate, Schedule } from '../../model/types'

export type GanttTarget =
  | { kind: 'phase'; id: string }
  | { kind: 'task'; phaseId: string; id: string }
  | { kind: 'milestone'; id: string }

export type GanttMode = 'resize-start' | 'resize-end' | 'move'

export interface GanttDragState {
  target: GanttTarget
  mode: GanttMode
  origin: ISODate
  current: ISODate
}

export type GanttProposal =
  { kind: 'range'; start: ISODate; end: ISODate } | { kind: 'milestone'; date: ISODate }

/** Zone of a press at x on a bar spanning [barX, barX + barW] (viewBox units). */
export function zoneAt(x: number, barX: number, barW: number): GanttMode {
  const edge = barW < 18 ? barW / 3 : 6
  if (x < barX + edge) return 'resize-start'
  if (x > barX + barW - edge) return 'resize-end'
  return 'move'
}

/** x (chart units) → day; clamps to [rangeStart, rangeStart + totalDays − 1]. */
export function dayAtX(
  x: number,
  labelWidth: number,
  dayWidth: number,
  rangeStart: ISODate,
  totalDays: number,
): ISODate {
  if (dayWidth <= 0 || totalDays <= 0) return rangeStart
  const i = Math.floor((x - labelWidth) / dayWidth)
  return addDaysISO(rangeStart, Math.min(Math.max(i, 0), totalDays - 1))
}

/** The proposed result of the drag, or null when the target no longer exists. */
export function proposeGantt(s: Schedule, d: GanttDragState): GanttProposal | null {
  const delta = daysBetween(d.origin, d.current)
  const { target } = d
  if (target.kind === 'milestone') {
    const m = s.milestones.find((x) => x.id === target.id)
    return m ? { kind: 'milestone', date: addDaysISO(m.date, delta) } : null
  }
  const phase = s.phases.find(
    (p) => p.id === (target.kind === 'phase' ? target.id : target.phaseId),
  )
  const item = target.kind === 'phase' ? phase : phase?.tasks.find((t) => t.id === target.id)
  if (!item) return null
  const { start, end } = item
  if (d.mode === 'move') {
    return { kind: 'range', start: addDaysISO(start, delta), end: addDaysISO(end, delta) }
  }
  if (d.mode === 'resize-start') {
    const next = addDaysISO(start, delta)
    if (next > end) return { kind: 'range', start: end, end }
    return { kind: 'range', start: next, end }
  }
  const next = addDaysISO(end, delta)
  if (next < start) return { kind: 'range', start, end: start }
  return { kind: 'range', start, end: next }
}

export function isGanttClick(d: GanttDragState): boolean {
  return d.current === d.origin
}
