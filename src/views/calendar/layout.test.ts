import { describe, expect, it } from 'vitest'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import { DEFAULT_CALENDAR } from '../../model/validate'
import type { CalendarDay, CalendarLayout } from './layout'
import { computeCalendar, RANGE_MAX_EXTRA } from './layout'

function findDay(l: CalendarLayout, date: string): CalendarDay | undefined {
  for (const m of l.months)
    for (const w of m.weeks) for (const d of w) if (d?.date === date) return d
  return undefined
}

describe('computeCalendar', () => {
  const s = sampleSchedule('pt-BR')
  const l = computeCalendar(s, 'pt-BR')

  it('spans Sep-Dec 2026 with localized labels', () => {
    expect(l.months.map((m) => m.label)).toEqual([
      'Setembro 2026',
      'Outubro 2026',
      'Novembro 2026',
      'Dezembro 2026',
    ])
    expect(l.weekdays).toHaveLength(7)
    expect(l.weekdays[0]).toBe('Seg')
  })

  it('Monday-first week 1 of September', () => {
    const w1 = l.months[0]?.weeks[0]?.map((d) => d?.day ?? null)
    expect(w1).toEqual([null, 1, 2, 3, 4, 5, 6])
  })

  it('every week has 7 slots', () => {
    for (const m of l.months) {
      expect(m.weeks.length).toBeGreaterThanOrEqual(4)
      expect(m.weeks.length).toBeLessThanOrEqual(6)
      for (const w of m.weeks) expect(w).toHaveLength(7)
    }
  })

  it('colors exactly the phase days (no time-zone shift)', () => {
    const c0 = s.phases[0]?.color as string
    expect(findDay(l, '2026-09-14')?.phaseColors).toEqual([c0])
    expect(findDay(l, '2026-09-25')?.phaseColors).toEqual([c0])
    expect(findDay(l, '2026-09-13')?.phaseColors).toEqual([])
  })

  it('weekStartsOn 0 puts Sep 1 on Tuesday', () => {
    const l0 = computeCalendar({ ...s, weekStartsOn: 0 }, 'pt-BR')
    const w1 = l0.months[0]?.weeks[0]?.map((d) => d?.day ?? null)
    expect(w1).toEqual([null, null, 1, 2, 3, 4, 5])
    expect(l0.weekdays[0]).toBe('Dom')
  })

  it('overlap days have colors in phase order', () => {
    const o = stressSchedules.overlap
    const lo = computeCalendar(o, 'pt-BR')
    const colors = o.phases.map((p) => p.color)
    expect(findDay(lo, '2026-09-24')?.phaseColors).toEqual([colors[0], colors[1]])
    expect(findDay(lo, '2026-09-27')?.phaseColors).toEqual([colors[0], colors[1], colors[2]])
  })

  it('year boundary lists months in order', () => {
    const ly = computeCalendar(stressSchedules.yearBoundary, 'pt-BR')
    expect(ly.months.map((m) => m.label)).toEqual([
      'Novembro 2026',
      'Dezembro 2026',
      'Janeiro 2027',
      'Fevereiro 2027',
    ])
  })

  it('milestone appears on its day', () => {
    expect(findDay(l, '2026-11-14')?.milestones).toEqual(['MVP'])
    expect(findDay(l, '2026-11-13')?.milestones).toEqual([])
  })

  it('legend: phases in order then milestones', () => {
    expect(l.legend.map((e) => e.kind)).toEqual(['phase', 'phase', 'phase', 'phase', 'milestone'])
    expect(l.legend[0]?.label).toBe('Descoberta')
    expect(l.legend[0]?.color).toBe(s.phases[0]?.color)
    expect(l.legend[0]?.range).toContain('14')
    expect(l.legend[4]?.label).toBe('MVP')
    expect(l.legend[4]?.color).toBeUndefined()
    expect(l.legend[4]?.range).toBe('14 de novembro')
  })

  it('milestone legend range uses the locale year pattern when the year differs', () => {
    const find = (loc: 'pt-BR' | 'en') =>
      computeCalendar(stressSchedules.yearBoundary, loc).legend.find((e) => e.kind === 'milestone')
    expect(find('pt-BR')?.range).toBe('1 de janeiro de 2027')
    expect(find('en')?.range).toBe('January 1, 2027')
  })

  it('empty schedule', () => {
    const e = computeCalendar(stressSchedules.empty, 'pt-BR')
    expect(e.months).toEqual([])
    expect(e.legend).toEqual([])
    expect(e.weekdays).toHaveLength(7)
  })
})

describe('computeCalendar ids and extra months', () => {
  const base = sampleSchedule('en')
  const mk = (phases: [string, string, string][], milestones: [string, string][] = []) => ({
    ...base,
    phases: phases.map(([id, start, end]) => ({
      id,
      name: id,
      start,
      end,
      color: '#3366CC',
      tasks: [],
    })),
    milestones: milestones.map(([id, date]) => ({ id, name: id, date })),
  })

  it('exposes phase ids per day in phase order', () => {
    const l = computeCalendar(
      mk([
        ['a', '2026-09-01', '2026-09-10'],
        ['b', '2026-09-05', '2026-09-15'],
      ]),
      'en',
    )
    expect(findDay(l, '2026-09-07')?.phaseIds).toEqual(['a', 'b'])
    expect(findDay(l, '2026-09-02')?.phaseIds).toEqual(['a'])
  })

  it('exposes milestone ids per day', () => {
    const l = computeCalendar(mk([['a', '2026-09-01', '2026-09-10']], [['m1', '2026-09-03']]), 'en')
    expect(findDay(l, '2026-09-03')?.milestoneIds).toEqual(['m1'])
  })

  it('extraMonths appends empty months', () => {
    const sch = mk([['a', '2026-09-01', '2026-09-10']])
    const l = computeCalendar(sch, 'en', { extraMonths: 1 })
    expect(l.months.map((m) => [m.year, m.month0])).toEqual([
      [2026, 8],
      [2026, 9],
    ])
    const oct = l.months[1]?.weeks.flat().filter((d) => d !== null) ?? []
    expect(oct).toHaveLength(31)
    for (const d of oct) expect(d?.phaseIds).toEqual([])
    expect(computeCalendar(sch, 'en').months).toHaveLength(1)
  })

  it('reach extends the range to include a date beyond the schedule', () => {
    const sch = mk([['a', '2026-09-01', '2026-09-10']])
    const l = computeCalendar(sch, 'en', { reach: '2026-11-05', extraMonths: 1 })
    expect(l.months.map((m) => [m.year, m.month0])).toEqual([
      [2026, 8],
      [2026, 9],
      [2026, 10],
      [2026, 11],
    ])
    expect(computeCalendar(sch, 'en', { reach: '2026-08-01' }).months).toHaveLength(1)
  })
})

describe('computeCalendar show from/until range', () => {
  const base = sampleSchedule('en')
  const mk = (
    from: string | null,
    until: string | null,
    phases: [string, string][] = [['2026-10-10', '2026-12-05']],
  ) => ({
    ...base,
    phases: phases.map(([start, end], i) => ({
      id: `p${i}`,
      name: `p${i}`,
      start,
      end,
      color: '#3366CC',
      tasks: [],
    })),
    milestones: [],
    calendar: { ...DEFAULT_CALENDAR, from, until } as typeof base.calendar,
  })
  const keys = (s: ReturnType<typeof mk>, opts = {}) =>
    computeCalendar(s, 'en', opts).months.map((m) => `${m.year}-${m.month0 + 1}`)

  it('exports RANGE_MAX_EXTRA', () => expect(RANGE_MAX_EXTRA).toBe(72))

  it('year view shows Jan..Dec', () => {
    const k = keys(mk('2026-01', '2026-12'))
    expect(k).toHaveLength(12)
    expect(k[0]).toBe('2026-1')
    expect(k[11]).toBe('2026-12')
  })

  it('range never cuts the project', () => {
    expect(keys(mk('2026-11', '2026-11'))).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('reversed range still only adds months', () => {
    const k = keys(mk('2026-12', '2026-01'))
    expect(k).toHaveLength(12)
    expect(k[0]).toBe('2026-1')
    expect(k[11]).toBe('2026-12')
  })

  it('clamps to 72 months either side', () => {
    expect(keys(mk('1900-01', null))[0]).toBe('2020-10')
    expect(keys(mk(null, '2199-12')).at(-1)).toBe('2032-12')
  })

  it('with the sample, from 2021-01 starts at January 2021', () => {
    const s = { ...base, calendar: { ...DEFAULT_CALENDAR, from: '2021-01' } }
    expect(computeCalendar(s, 'en').months[0]).toMatchObject({ year: 2021, month0: 0 })
  })

  it('caps a range-only schedule at MAX_SPAN_MONTHS', () => {
    expect(keys(mk('1900-01', '2199-12', []))).toHaveLength(121)
  })

  it('with no dates shows the range alone', () => {
    expect(keys(mk('2027-03', '2027-05', []))).toEqual(['2027-3', '2027-4', '2027-5'])
    expect(keys(mk(null, '2027-05', []))).toEqual(['2027-5'])
    expect(keys(mk('2027-05', null, []))).toEqual(['2027-5'])
    expect(keys(mk(null, null, []))).toEqual([])
  })

  it('drag reach and extraMonths apply after the clamp', () => {
    const k = keys(mk(null, '2026-12'), { reach: '2027-01-15', extraMonths: 1 })
    expect(k.at(-1)).toBe('2027-2')
  })
})
