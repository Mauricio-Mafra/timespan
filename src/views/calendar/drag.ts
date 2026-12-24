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
  if (target.milestoneId) {
    return { ...base, mode: 'milestone', milestoneId: target.milestoneId, phaseId: target.phaseId }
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

// Unknown phase/milestone ids fall back to the create-range of origin/current.
export function propose(s: Schedule, d: DragState): Proposal {
  const phase = d.phaseId ? s.phases.find((p) => p.id === d.phaseId) : undefined
  switch (d.mode) {
    case 'milestone':
      if (d.milestoneId && s.milestones.some((m) => m.id === d.milestoneId)) {
        return { kind: 'milestone', date: d.current }
      }
      return sorted(d.origin, d.current)
    case 'resize-start':
      if (!phase) return sorted(d.origin, d.current)
      return { kind: 'range', start: earlier(d.current, phase.end), end: phase.end }
    case 'resize-end':
      if (!phase) return sorted(d.origin, d.current)
      return {
        kind: 'range',
        start: phase.start,
        end: later(d.current, phase.start),
      }
    case 'resize-single':
      if (!phase) return sorted(d.origin, d.current)
      return sorted(phase.start, d.current)
    case 'move': {
      if (!phase) return sorted(d.origin, d.current)
      const n = daysBetween(d.origin, d.current)
      return { kind: 'range', start: addDaysISO(phase.start, n), end: addDaysISO(phase.end, n) }
    }
    default:
      return sorted(d.origin, d.current)
  }
}

export function isClick(d: DragState): boolean {
  return d.current === d.origin
}
