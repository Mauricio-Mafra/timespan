import { describe, expect, it } from 'vitest'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import type { CalendarDay, CalendarLayout } from './layout'
import { computeCalendar } from './layout'

function findDay(l: CalendarLayout, date: string): CalendarDay | undefined {
  for (const m of l.months)
    for (const w of m.weeks) for (const d of w) if (d?.date === date) return d
  return undefined
}

describe('computeCalendar', () => {
  const s = sampleSchedule('pt-BR')
  const l = computeCalendar(s)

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
    const l0 = computeCalendar({ ...s, weekStartsOn: 0 })
    const w1 = l0.months[0]?.weeks[0]?.map((d) => d?.day ?? null)
    expect(w1).toEqual([null, null, 1, 2, 3, 4, 5])
    expect(l0.weekdays[0]).toBe('Dom')
  })

  it('overlap days have colors in phase order', () => {
    const o = stressSchedules.overlap
    const lo = computeCalendar(o)
    const colors = o.phases.map((p) => p.color)
    expect(findDay(lo, '2026-09-24')?.phaseColors).toEqual([colors[0], colors[1]])
    expect(findDay(lo, '2026-09-27')?.phaseColors).toEqual([colors[0], colors[1], colors[2]])
  })

  it('year boundary lists months in order', () => {
    const ly = computeCalendar({ ...stressSchedules.yearBoundary, locale: 'pt-BR' })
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
      computeCalendar({ ...stressSchedules.yearBoundary, locale: loc }).legend.find(
        (e) => e.kind === 'milestone',
      )
    expect(find('pt-BR')?.range).toBe('1 de janeiro de 2027')
    expect(find('en')?.range).toBe('January 1, 2027')
  })

  it('empty schedule', () => {
    const e = computeCalendar(stressSchedules.empty)
    expect(e.months).toEqual([])
    expect(e.legend).toEqual([])
    expect(e.weekdays).toHaveLength(7)
  })
})
