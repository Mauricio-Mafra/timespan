import { describe, expect, it } from 'vitest'
import type { Schedule } from '../../model/types'
import type { DragState } from './drag'
import { beginDrag, isClick, propose } from './drag'

const ph = (id: string, start: string, end: string) => ({
  id,
  name: id,
  start,
  end,
  color: '#000000',
  tasks: [],
})

const s: Schedule = {
  version: 1,
  id: 's',
  title: 't',
  phases: [
    ph('p', '2026-09-10', '2026-09-20'),
    ph('q', '2026-10-05', '2026-10-05'),
    ph('r', '2026-09-15', '2026-09-25'),
  ],
  milestones: [{ id: 'm', name: 'm', date: '2026-09-12' }],
  calendar: { dayStyle: 'squares', monthsPerRow: 4, from: null, until: null },
  gantt: { weekLabels: 'month' },
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const st = (
  mode: DragState['mode'],
  origin: string,
  current: string,
  phaseId?: string,
): DragState => ({
  mode,
  origin,
  current,
  phaseId,
})

describe('beginDrag', () => {
  it('picks the mode from the press target', () => {
    expect(beginDrag(s, { date: '2026-09-10', phaseId: 'p' }).mode).toBe('resize-start')
    expect(beginDrag(s, { date: '2026-09-20', phaseId: 'p' }).mode).toBe('resize-end')
    expect(beginDrag(s, { date: '2026-09-14', phaseId: 'p' }).mode).toBe('move')
    expect(beginDrag(s, { date: '2026-10-05', phaseId: 'q' }).mode).toBe('resize-single')
    expect(beginDrag(s, { date: '2026-09-12', phaseId: 'p', milestoneId: 'm' }).mode).toBe(
      'milestone',
    )
    expect(beginDrag(s, { date: '2026-11-02' }).mode).toBe('create')
  })

  it('acts on the stripe phase and starts with current = origin', () => {
    const d = beginDrag(s, { date: '2026-09-17', phaseId: 'r' })
    expect(d.mode).toBe('move')
    expect(d.phaseId).toBe('r')
    expect(d.origin).toBe('2026-09-17')
    expect(d.current).toBe('2026-09-17')
  })
})

describe('propose', () => {
  it('create backwards sorts', () => {
    expect(propose(s, st('create', '2026-09-28', '2026-09-26'))).toEqual({
      kind: 'range',
      start: '2026-09-26',
      end: '2026-09-28',
    })
  })
  it('resize-start clamps at end', () => {
    expect(propose(s, st('resize-start', '2026-09-10', '2026-09-25', 'p'))).toEqual({
      kind: 'range',
      start: '2026-09-20',
      end: '2026-09-20',
    })
  })
  it('resize-end clamps at start', () => {
    expect(propose(s, st('resize-end', '2026-09-20', '2026-09-01', 'p'))).toEqual({
      kind: 'range',
      start: '2026-09-10',
      end: '2026-09-10',
    })
  })
  it('resize-single extends either way', () => {
    expect(propose(s, st('resize-single', '2026-10-05', '2026-10-02', 'q'))).toEqual({
      kind: 'range',
      start: '2026-10-02',
      end: '2026-10-05',
    })
    expect(propose(s, st('resize-single', '2026-10-05', '2026-10-08', 'q'))).toEqual({
      kind: 'range',
      start: '2026-10-05',
      end: '2026-10-08',
    })
  })
  it('move keeps length across a month boundary', () => {
    expect(propose(s, st('move', '2026-09-14', '2026-10-01', 'p'))).toEqual({
      kind: 'range',
      start: '2026-09-27',
      end: '2026-10-07',
    })
  })
  it('milestone follows current', () => {
    expect(
      propose(s, {
        mode: 'milestone',
        origin: '2026-09-12',
        current: '2026-09-30',
        milestoneId: 'm',
      }),
    ).toEqual({ kind: 'milestone', date: '2026-09-30' })
  })
  it('moves backward', () => {
    expect(propose(s, st('move', '2026-09-14', '2026-09-10', 'p'))).toEqual({
      kind: 'range',
      start: '2026-09-06',
      end: '2026-09-16',
    })
  })
  it('moves across a year boundary', () => {
    const y = { ...s, phases: [ph('y', '2026-12-30', '2026-12-31')] }
    expect(propose(y, st('move', '2026-12-30', '2027-01-02', 'y'))).toEqual({
      kind: 'range',
      start: '2027-01-02',
      end: '2027-01-03',
    })
  })
  it('returns null for a vanished phase or milestone', () => {
    for (const mode of ['move', 'resize-start', 'resize-end', 'resize-single'] as const) {
      expect(propose(s, st(mode, '2026-09-14', '2026-09-12', 'zzz'))).toBeNull()
    }
    expect(
      propose(s, {
        mode: 'milestone',
        origin: '2026-09-12',
        current: '2026-09-30',
        milestoneId: 'zzz',
      }),
    ).toBeNull()
  })
})

describe('beginDrag with stale milestone', () => {
  it('falls through to the phase rules, then to create', () => {
    expect(beginDrag(s, { date: '2026-09-14', phaseId: 'p', milestoneId: 'zzz' }).mode).toBe('move')
    expect(beginDrag(s, { date: '2026-09-14', milestoneId: 'zzz' }).mode).toBe('create')
  })
})

describe('isClick', () => {
  it('is true only when current equals origin', () => {
    expect(isClick(st('create', '2026-09-01', '2026-09-01'))).toBe(true)
    expect(isClick(st('create', '2026-09-01', '2026-09-02'))).toBe(false)
  })
})
