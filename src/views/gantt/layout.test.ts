import { describe, expect, it } from 'vitest'
import { daysBetween } from '../../model/dates'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import { computeGantt } from './layout'

describe('computeGantt', () => {
  const s = sampleSchedule('pt-BR')
  const l = computeGantt(s, 'pt-BR')
  const labelWidth = 260
  const rangeStart = '2026-09-01'
  const xOf = (d: string) => labelWidth + daysBetween(rangeStart, d) * l.dayWidth

  it('dayWidth spans Sep 1 - Dec 31 (122 days)', () => {
    expect(l.dayWidth).toBeCloseTo((1123 - 260) / 122)
  })

  it('first phase bar starts at Sep 14 and covers 12 days', () => {
    const r = l.rows[0]
    expect(r?.kind).toBe('phase')
    expect(r?.x).toBeCloseTo(xOf('2026-09-14'))
    expect(r?.width).toBeCloseTo(12 * l.dayWidth)
    expect(r?.y).toBe(48)
  })

  it('task rows directly follow their phase', () => {
    const phase3 = l.rows.findIndex((r) => r.kind === 'phase' && s.phases[2]?.id === r.id)
    expect(phase3).toBeGreaterThan(-1)
    expect(l.rows.slice(phase3 + 1, phase3 + 4).map((r) => r.kind)).toEqual([
      'task',
      'task',
      'task',
    ])
    expect(l.rows[phase3 + 1]?.color).toBe(l.rows[phase3]?.color)
    expect(l.rows[phase3 + 1]?.y).toBe(48 + (phase3 + 1) * 28)
  })

  it('concurrent tasks overlap in x', () => {
    const a = l.rows.find((r) => r.id === 'sample-task-1')
    const c = l.rows.find((r) => r.id === 'sample-task-3')
    if (!a || !c) throw new Error('rows missing')
    expect(c.x).toBeLessThan(a.x + a.width)
    expect(a.x).toBeLessThan(c.x + c.width)
  })

  it('year boundary has a major Jan 2027 tick', () => {
    const y = computeGantt(stressSchedules.yearBoundary, 'pt-BR')
    expect(y.ticks.some((t) => t.major && t.label === 'Jan 2027')).toBe(true)
  })

  it('has minor week ticks with empty labels, none on a month start', () => {
    const minors = l.ticks.filter((t) => !t.major)
    expect(minors.length).toBeGreaterThan(10)
    expect(minors.every((t) => t.label === '')).toBe(true)
    const majors = new Set(l.ticks.filter((t) => t.major).map((t) => t.x))
    expect(minors.some((t) => majors.has(t.x))).toBe(false)
  })

  it('milestone sits at the middle of its day', () => {
    const m = l.milestones[0]
    expect(m?.date).toBe('2026-11-14')
    expect(m?.x).toBeCloseTo(xOf('2026-11-14') + l.dayWidth / 2)
  })

  it('height = axisHeight + rows * rowHeight', () => {
    expect(l.height).toBe(48 + l.rows.length * 28)
  })

  it('honors options', () => {
    const o = computeGantt(s, 'pt-BR', {
      width: 1000,
      labelWidth: 100,
      rowHeight: 20,
      axisHeight: 30,
    })
    expect(o.dayWidth).toBeCloseTo(900 / 122)
    expect(o.height).toBe(30 + o.rows.length * 20)
  })

  it('empty schedule has no rows and no NaN', () => {
    expect(computeGantt(stressSchedules.empty, 'pt-BR')).toEqual({
      rows: [],
      ticks: [],
      milestones: [],
      height: 48,
      dayWidth: 0,
      rangeStart: '',
      totalDays: 0,
    })
  })
})

describe('computeGantt ids and range', () => {
  const sch = {
    ...sampleSchedule('en'),
    phases: [
      {
        id: 'a',
        name: 'A',
        start: '2026-09-10',
        end: '2026-09-20',
        color: '#1B6B93',
        tasks: [{ id: 't', name: 'T', start: '2026-09-11', end: '2026-09-12' }],
      },
    ],
    milestones: [{ id: 'm', name: 'M', date: '2026-09-15' }],
  }

  it('exposes range start, total days and ids', () => {
    const l = computeGantt(sch, 'en')
    expect(l.rangeStart).toBe('2026-09-01')
    expect(l.totalDays).toBe(30)
    expect(l.rows.map((r) => r.phaseId)).toEqual(['a', 'a'])
    expect(l.milestones[0]?.id).toBe('m')
  })

  it('an explicit undefined extraMonths behaves like 0', () => {
    const l = computeGantt(sch, 'en', { extraMonths: undefined })
    expect(l.totalDays).toBe(computeGantt(sch, 'en').totalDays)
    expect(Number.isNaN(l.dayWidth)).toBe(false)
  })

  it('extraMonths extends the range', () => {
    const l = computeGantt(sch, 'en', { extraMonths: 1 })
    expect(l.totalDays).toBe(61)
    expect(l.ticks.filter((t) => t.major).map((t) => t.label)).toHaveLength(2)
    expect(l.ticks.filter((t) => t.major)[1]?.label).toMatch(/Oct/)
  })
})
