import { describe, expect, it } from 'vitest'
import type { ISODate } from '../../model/types'
import { weekSegments } from './highlighter'
import type { CalendarDay } from './layout'

function day(i: number, ids: string[]): CalendarDay {
  const date = `2026-11-${String(i + 1).padStart(2, '0')}` as ISODate
  return {
    date,
    day: i + 1,
    phaseIds: ids,
    phaseColors: ids.map((id) => `#${id}`),
    milestones: [],
    milestoneIds: [],
  }
}
const d = (i: number): ISODate => `2026-11-${String(i + 1).padStart(2, '0')}` as ISODate
const edges = (o: Record<string, [number, number]>) =>
  new Map(Object.entries(o).map(([k, [s, e]]) => [k, { start: d(s), end: d(e) }]))
const sort = (s: ReturnType<typeof weekSegments>) =>
  [...s].sort((a, b) => a.phaseId.localeCompare(b.phaseId) || a.from - b.from)

describe('weekSegments', () => {
  it('one phase across a full week', () => {
    const week = Array.from({ length: 7 }, (_, i) => day(i, ['a']))
    const segs = weekSegments(week, edges({ a: [0, 6] }))
    expect(segs).toHaveLength(1)
    expect(segs[0]).toMatchObject({
      from: 0,
      to: 6,
      lanes: 1,
      lane: 0,
      roundStart: true,
      roundEnd: true,
    })
    const open = weekSegments(week, edges({ a: [-5, 20] }))
    expect(open[0]).toMatchObject({ roundStart: false, roundEnd: false })
  })

  it('phase starting mid-week rounds at its start', () => {
    const week = Array.from({ length: 7 }, (_, i) => (i >= 3 ? day(i, ['a']) : null))
    const segs = weekSegments(week, edges({ a: [3, 30] }))
    expect(segs).toHaveLength(1)
    expect(segs[0]).toMatchObject({ from: 3, to: 6, roundStart: true, roundEnd: false })
  })

  it('splits when the overlap set changes', () => {
    const week = Array.from({ length: 7 }, (_, i) => day(i, i >= 2 && i <= 4 ? ['a', 'b'] : ['a']))
    const segs = sort(weekSegments(week, edges({ a: [0, 6], b: [2, 4] })))
    expect(segs.map((s) => [s.phaseId, s.from, s.to, s.lane, s.lanes])).toEqual([
      ['a', 0, 1, 0, 1],
      ['a', 2, 4, 0, 2],
      ['a', 5, 6, 0, 1],
      ['b', 2, 4, 1, 2],
    ])
    const a = segs.filter((s) => s.phaseId === 'a')
    expect(a.map((s) => [s.roundStart, s.roundEnd])).toEqual([
      [true, false],
      [false, false],
      [false, true],
    ])
    expect(segs[3]).toMatchObject({ roundStart: true, roundEnd: true })
  })

  it('three phases on one day make three lanes in phaseIds order', () => {
    const week = [day(0, ['a', 'b', 'c']), null, null, null, null, null, null]
    const segs = weekSegments(week, edges({ a: [0, 0], b: [0, 0], c: [0, 0] }))
    expect(segs.map((s) => [s.phaseId, s.lane, s.lanes])).toEqual([
      ['a', 0, 3],
      ['b', 1, 3],
      ['c', 2, 3],
    ])
  })

  it('null padding breaks segments', () => {
    const week = [day(0, ['a']), null, day(2, ['a']), null, null, null, null]
    const segs = weekSegments(week, edges({ a: [0, 2] }))
    expect(segs.map((s) => [s.from, s.to])).toEqual([
      [0, 0],
      [2, 2],
    ])
  })
})
