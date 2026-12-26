import { describe, expect, it } from 'vitest'
import type { Schedule } from '../../model/types'
import {
  dayAtX,
  type GanttDragState,
  type GanttTarget,
  isGanttClick,
  proposeGantt,
  zoneAt,
} from './ganttDrag'

const schedule: Schedule = {
  version: 1,
  id: 's',
  title: 'T',
  phases: [
    {
      id: 'p',
      name: 'P',
      start: '2026-09-10',
      end: '2026-09-20',
      color: '#000000',
      tasks: [{ id: 't', name: 'T', start: '2026-09-12', end: '2026-09-14' }],
    },
  ],
  milestones: [{ id: 'm', name: 'M', date: '2026-09-15' }],
  calendar: { dayStyle: 'squares', monthsPerRow: 4, from: null, until: null },
  gantt: { weekLabels: 'month' },
  updatedAt: '2026-09-01T00:00:00.000Z',
}

const phase: GanttTarget = { kind: 'phase', id: 'p' }
const task: GanttTarget = { kind: 'task', phaseId: 'p', id: 't' }
const ms: GanttTarget = { kind: 'milestone', id: 'm' }
const st = (
  target: GanttTarget,
  mode: GanttDragState['mode'],
  origin: string,
  current: string,
): GanttDragState => ({ target, mode, origin, current })

describe('zoneAt', () => {
  it('splits a normal bar into edges and middle', () => {
    expect(zoneAt(103, 100, 60)).toBe('resize-start')
    expect(zoneAt(157, 100, 60)).toBe('resize-end')
    expect(zoneAt(130, 100, 60)).toBe('move')
  })
  it('uses thirds on a short bar', () => {
    expect(zoneAt(101, 100, 6)).toBe('resize-start')
    expect(zoneAt(103, 100, 6)).toBe('move')
    expect(zoneAt(105.5, 100, 6)).toBe('resize-end')
  })
})

describe('dayAtX', () => {
  it('maps and clamps', () => {
    expect(dayAtX(260, 260, 10, '2026-09-01', 30)).toBe('2026-09-01')
    expect(dayAtX(275, 260, 10, '2026-09-01', 30)).toBe('2026-09-02')
    expect(dayAtX(100, 260, 10, '2026-09-01', 30)).toBe('2026-09-01')
    expect(dayAtX(900, 260, 10, '2026-09-01', 30)).toBe('2026-09-30')
  })
  it('guards degenerate scales', () => {
    expect(dayAtX(400, 260, 0, '2026-09-01', 30)).toBe('2026-09-01')
    expect(dayAtX(400, 260, 10, '2026-09-01', 0)).toBe('2026-09-01')
  })
})

describe('proposeGantt', () => {
  it('resizes a phase start and clamps to end', () => {
    expect(proposeGantt(schedule, st(phase, 'resize-start', '2026-09-10', '2026-09-13'))).toEqual({
      kind: 'range',
      start: '2026-09-13',
      end: '2026-09-20',
    })
    expect(proposeGantt(schedule, st(phase, 'resize-start', '2026-09-10', '2026-09-30'))).toEqual({
      kind: 'range',
      start: '2026-09-20',
      end: '2026-09-20',
    })
  })
  it('resizes a phase end and clamps to start', () => {
    expect(proposeGantt(schedule, st(phase, 'resize-end', '2026-09-20', '2026-09-05'))).toEqual({
      kind: 'range',
      start: '2026-09-10',
      end: '2026-09-10',
    })
  })
  it('moves a task across a month', () => {
    expect(proposeGantt(schedule, st(task, 'move', '2026-09-13', '2026-10-02'))).toEqual({
      kind: 'range',
      start: '2026-10-01',
      end: '2026-10-03',
    })
  })
  it('moves a milestone', () => {
    expect(proposeGantt(schedule, st(ms, 'move', '2026-09-15', '2026-09-12'))).toEqual({
      kind: 'milestone',
      date: '2026-09-12',
    })
  })
  it('returns null for stale targets', () => {
    const d = '2026-09-13'
    expect(proposeGantt(schedule, st({ kind: 'phase', id: 'x' }, 'move', d, d))).toBeNull()
    expect(
      proposeGantt(schedule, st({ kind: 'task', phaseId: 'p', id: 'x' }, 'move', d, d)),
    ).toBeNull()
    expect(
      proposeGantt(schedule, st({ kind: 'task', phaseId: 'x', id: 't' }, 'move', d, d)),
    ).toBeNull()
    expect(proposeGantt(schedule, st({ kind: 'milestone', id: 'x' }, 'move', d, d))).toBeNull()
  })
})

describe('isGanttClick', () => {
  it('is true only when current equals origin', () => {
    expect(isGanttClick(st(phase, 'move', '2026-09-10', '2026-09-10'))).toBe(true)
    expect(isGanttClick(st(phase, 'move', '2026-09-10', '2026-09-11'))).toBe(false)
  })
})
