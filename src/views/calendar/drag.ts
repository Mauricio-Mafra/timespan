import { addDaysISO, daysBetween } from '../../model/dates'
import type { ISODate, Schedule } from '../../model/types'

export interface DragTarget {
  date: ISODate
  phaseId?: string
  milestoneId?: string
}

export type DragMode =
  'create' | 'resize-start' | 'resize-end' | 'resize-single' | 'move' | 'milestone'

export interface DragState {
  mode: DragMode
  origin: ISODate
  current: ISODate
  phaseId?: string
  milestoneId?: string
}

export type Proposal =
  { kind: 'range'; start: ISODate; end: ISODate } | { kind: 'milestone'; date: ISODate }

export function beginDrag(s: Schedule, target: DragTarget): DragState {
  const base = { origin: target.date, current: target.date }
  const milestone = target.milestoneId
    ? s.milestones.find((m) => m.id === target.milestoneId)
    : undefined
  if (milestone) {
    return { ...base, mode: 'milestone', milestoneId: milestone.id, phaseId: target.phaseId }
  }
  const phase = target.phaseId ? s.phases.find((p) => p.id === target.phaseId) : undefined
  if (!phase) return { ...base, mode: 'create' }
  let mode: DragMode = 'move'
  if (phase.start === phase.end) mode = 'resize-single'
  else if (target.date === phase.start) mode = 'resize-start'
  else if (target.date === phase.end) mode = 'resize-end'
  return { ...base, mode, phaseId: phase.id }
}

// ISO dates compare chronologically as strings.
function earlier(a: ISODate, b: ISODate): ISODate {
  return a < b ? a : b
}

function later(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b
}

function sorted(a: ISODate, b: ISODate): Proposal {
  return a <= b ? { kind: 'range', start: a, end: b } : { kind: 'range', start: b, end: a }
}

/**
 * Turns a drag into a proposed result. Returns null when a non-create drag's
 * phase/milestone no longer exists in `s` (stale target): callers must treat
 * null as "cancel, do nothing".
 */
export function propose(s: Schedule, d: DragState): Proposal | null {
  if (d.mode === 'create') return sorted(d.origin, d.current)
  if (d.mode === 'milestone') {
    return d.milestoneId && s.milestones.some((m) => m.id === d.milestoneId)
      ? { kind: 'milestone', date: d.current }
      : null
  }
  const phase = d.phaseId ? s.phases.find((p) => p.id === d.phaseId) : undefined
  if (!phase) return null
  switch (d.mode) {
    case 'resize-start':
      return { kind: 'range', start: earlier(d.current, phase.end), end: phase.end }
    case 'resize-end':
      return { kind: 'range', start: phase.start, end: later(d.current, phase.start) }
    case 'resize-single':
      return sorted(phase.start, d.current)
    default: {
      const n = daysBetween(d.origin, d.current)
      return { kind: 'range', start: addDaysISO(phase.start, n), end: addDaysISO(phase.end, n) }
    }
  }
}

export function isClick(d: DragState): boolean {
  return d.current === d.origin
}
