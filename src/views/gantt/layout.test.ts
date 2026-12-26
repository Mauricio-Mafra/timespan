import { describe, expect, it } from 'vitest'
import { daysBetween } from '../../model/dates'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import { computeGantt } from './layout'

describe('computeGantt', () => {
  const s = sampleSchedule('pt-BR')
  const l = computeGantt(s, 'pt-BR')
  const labelWidth = 260
  const rangeStart = '2026-08-30'
  const xOf = (d: string) => labelWidth + daysBetween(rangeStart, d) * l.dayWidth

  it('dayWidth spans Aug 30 - Jan 2 (126 days)', () => {
    expect(l.dayWidth).toBeCloseTo((1123 - 260) / 126)
  })

  it('snaps to whole weeks: Sep-Dec in 5/4/4/5 weeks', () => {
    expect(l.rangeStart).toBe('2026-08-30')
    expect(l.totalDays).toBe(126)
    const e = computeGantt(sampleSchedule('en'), 'en')
    expect(e.months.map((m) => m.label)).toEqual(['Sep 2026', 'Oct 2026', 'Nov 2026', 'Dec 2026'])
    expect(e.months.map((m) => m.short)).toEqual(['Sep', 'Oct', 'Nov', 'Dec'])
    const counts = e.weeks.reduce<number[]>((acc, w) => {
      if (w.monthStart) acc.push(0)
      acc[acc.length - 1] = (acc[acc.length - 1] ?? 0) + 1
      return acc
    }, [])
    expect(counts).toEqual([5, 4, 4, 5])
    e.weeks.forEach((w, i) => {
      if (w.monthStart) expect(w.inMonth).toBe(1)
      else expect(w.inMonth).toBe((e.weeks[i - 1]?.inMonth ?? 0) + 1)
    })
    expect(e.weeks.at(-1)?.index).toBe(18)
  })

  it('extraMonths appends whole months of weeks', () => {
    const e = computeGantt(sampleSchedule('en'), 'en', { extraMonths: 1 })
    expect(e.weeks).toHaveLength(22)
    expect(e.months.at(-1)?.label).toBe('Jan 2027')
    expect(e.totalDays).toBe(154)
  })

  it('a first date on Oct 1 (Thursday) belongs to September', () => {
    const sch = {
      ...sampleSchedule('en'),
      phases: [
        { id: 'a', name: 'A', start: '2026-10-01', end: '2026-10-20', color: '#1B6B93', tasks: [] },
      ],
      milestones: [],
    }
    const g = computeGantt(sch, 'en')
    expect(g.months[0]?.label).toBe('Sep 2026')
    expect(g.rangeStart).toBe('2026-08-30')
  })

  it('weeks crossing Dec to Jan take month and year from the Wednesday', () => {
    const sch = {
      ...sampleSchedule('en'),
      phases: [
        { id: 'a', name: 'A', start: '2026-12-28', end: '2027-01-05', color: '#1B6B93', tasks: [] },
      ],
      milestones: [],
    }
    expect(computeGantt(sch, 'en').months.map((m) => m.label)).toEqual(['Dec 2026', 'Jan 2027'])
  })

  it('every month has 4-5 contiguous weeks over several years', () => {
    const sch = {
      ...sampleSchedule('en'),
      phases: [
        { id: 'a', name: 'A', start: '2026-01-05', end: '2028-12-20', color: '#1B6B93', tasks: [] },
      ],
      milestones: [],
    }
    const g = computeGantt(sch, 'en')
    let wi = 0
    for (const m of g.months) {
      let end = wi + 1
      while (end < g.weeks.length && !g.weeks[end]?.monthStart) end++
      const mine = g.weeks.slice(wi, end)
      expect(mine.length === 4 || mine.length === 5).toBe(true)
      expect(m.x).toBeCloseTo(mine[0]?.x ?? -1)
      expect(m.width).toBeCloseTo(mine.length * 7 * g.dayWidth)
      wi += mine.length
    }
    expect(wi).toBe(g.weeks.length)
    for (let i = 0; i + 1 < g.weeks.length; i++) {
      expect((g.weeks[i + 1]?.x ?? 0) - (g.weeks[i]?.x ?? 0)).toBeCloseTo(7 * g.dayWidth)
    }
  })

  it('first phase bar starts at Sep 14 and covers 12 days', () => {
    const r = l.rows[0]
    expect(r?.kind).toBe('phase')
    expect(r?.x).toBeCloseTo(labelWidth + 15 * l.dayWidth)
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
    expect(o.dayWidth).toBeCloseTo(900 / 126)
    expect(o.height).toBe(30 + o.rows.length * 20)
  })

  it('empty schedule has no rows and no NaN', () => {
    expect(computeGantt(stressSchedules.empty, 'pt-BR')).toEqual({
      rows: [],
      months: [],
      weeks: [],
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
    expect(l.rangeStart).toBe('2026-08-30')
    expect(l.totalDays).toBe(35)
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
    expect(l.totalDays).toBe(63)
    expect(l.months).toHaveLength(2)
    expect(l.months[1]?.label).toMatch(/Oct/)
  })
})
