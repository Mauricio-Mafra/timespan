import { render } from '@testing-library/react'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import CalendarView from './CalendarView'
import { estimateWidth } from './textMetrics'

function fills(container: HTMLElement, date: string): string[] {
  return [...container.querySelectorAll(`[data-date="${date}"] [data-fill]`)].map(
    (n) => n.getAttribute('data-fill') ?? '',
  )
}

describe('CalendarView', () => {
  const s = sampleSchedule('pt-BR')

  it('renders 4 month headers with localized labels', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={s} />)
    const headers = [...container.querySelectorAll('[data-month-header]')].map((n) => n.textContent)
    expect(headers).toEqual(['Setembro 2026', 'Outubro 2026', 'Novembro 2026', 'Dezembro 2026'])
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('viewBox')).toMatch(/^0 0 1123 \d+/)
  })

  it('colors a Sunday inside phase 1 and leaves outside days neutral', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={s} />)
    expect(fills(container, '2026-09-20')).toEqual([s.phases[0]?.color])
    expect(fills(container, '2026-09-10')).toEqual([])
  })

  it('stripes overlapping phases into equal bands', () => {
    const o = stressSchedules.overlap
    const { container } = render(<CalendarView locale="pt-BR" schedule={o} />)
    expect(fills(container, '2026-09-25')).toEqual([o.phases[0]?.color, o.phases[1]?.color])
    expect(fills(container, '2026-09-27')).toHaveLength(3)
  })

  it('marks milestones and lists the legend with real text', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={s} />)
    expect(container.querySelector('[data-date="2026-11-14"] [data-milestone]')).not.toBeNull()
    const texts = [...container.querySelectorAll('text')].map((n) => n.textContent)
    expect(texts).toContain('14 de setembro – 25 de setembro')
    expect(container.querySelector('text')?.getAttribute('font-family')).toMatch(/^Inter/)
  })

  it('aria-label is the title, or the localized view name when empty', () => {
    const a = render(<CalendarView locale="pt-BR" schedule={s} />)
    expect(a.getByRole('img').getAttribute('aria-label')).toBe(s.title)
    a.unmount()
    const b = render(<CalendarView locale="pt-BR" schedule={{ ...s, title: '' }} />)
    expect(b.getByRole('img').getAttribute('aria-label')).toBe('Calendário')
  })

  it('truncates long legend labels and titles to their pixel budget', () => {
    const long = stressSchedules.longNames
    const { container } = render(
      <CalendarView locale="pt-BR" schedule={{ ...long, title: `${long.title} ${long.title}` }} />,
    )
    const labels = [...container.querySelectorAll('[data-legend-entry] text:first-of-type')].map(
      (n) => n.textContent ?? '',
    )
    expect(labels.length).toBeGreaterThan(0)
    for (const l of labels) {
      expect(l.endsWith('…')).toBe(true)
      expect(estimateWidth(l, 13, true)).toBeLessThanOrEqual(330)
    }
    const title = container.querySelector('svg > text')?.textContent ?? ''
    expect(title.endsWith('…')).toBe(true)
    expect(estimateWidth(title, 22, true)).toBeLessThanOrEqual(1075)
  })

  it('flows the sample legend on one row', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={s} />)
    const ys = new Set(
      [...container.querySelectorAll('[data-legend-entry] text:first-of-type')].map((n) =>
        n.getAttribute('y'),
      ),
    )
    expect(ys.size).toBe(1)
  })
  it('keeps the milestone diamond clear of two-digit day numbers', () => {
    const m = { ...s, milestones: [{ id: 'm', name: 'M', date: '2026-11-28' }] }
    const { container } = render(<CalendarView locale="pt-BR" schedule={m} />)
    const g = container.querySelector('[data-date="2026-11-28"]')
    const text = g?.querySelector('text')
    const d = g?.querySelector('[data-milestone]')?.getAttribute('d') ?? ''
    const nums = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((x) => [Number(x[1]), Number(x[2])])
    const cx =
      (Math.min(...nums.map((n) => n[0] as number)) +
        Math.max(...nums.map((n) => n[0] as number))) /
      2
    const cy =
      (Math.min(...nums.map((n) => n[1] as number)) +
        Math.max(...nums.map((n) => n[1] as number))) /
      2
    const r =
      (Math.max(...nums.map((n) => n[0] as number)) -
        Math.min(...nums.map((n) => n[0] as number))) /
      2
    expect(r).toBeGreaterThanOrEqual(6)
    // digits' top-right corner incl. halo (cap height ~0.72em), measured against the diamond (L1 distance)
    const digitsRight = Number(text?.getAttribute('x')) + estimateWidth('28', 13, true) / 2 + 1.25
    const digitsTop = Number(text?.getAttribute('y')) - 13 * 0.72 - 1.25
    expect(Math.abs(digitsRight - cx) + Math.abs(digitsTop - cy)).toBeGreaterThanOrEqual(r + 0.75)
  })

  it('stripes and diamonds carry ids', () => {
    const sch = {
      ...s,
      phases: [
        { id: 'a', name: 'A', start: '2026-09-01', end: '2026-09-10', color: '#3366CC', tasks: [] },
        { id: 'b', name: 'B', start: '2026-09-05', end: '2026-09-15', color: '#CC3366', tasks: [] },
      ],
      milestones: [{ id: 'm1', name: 'M', date: '2026-09-03' }],
    }
    const { container } = render(<CalendarView locale="pt-BR" schedule={sch} />)
    const stripes = container.querySelectorAll('[data-date="2026-09-07"] [data-fill]')
    expect(stripes[0]?.getAttribute('data-phase-id')).toBe('a')
    expect(stripes[1]?.getAttribute('data-phase-id')).toBe('b')
    expect(
      container.querySelector('[data-date="2026-09-03"] [data-milestone-id="m1"]'),
    ).not.toBeNull()
  })

  describe('months per row', () => {
    const withCols = (sch: typeof s, n: 1 | 2 | 3 | 4 | 5 | 6) => ({
      ...sch,
      calendar: { ...sch.calendar, monthsPerRow: n },
    })
    const cardTransforms = (c: HTMLElement) =>
      [...c.querySelectorAll('[data-month-card]')].map((n) => n.getAttribute('transform') ?? '')
    const vbHeight = (c: HTMLElement) =>
      Number(c.querySelector('svg')?.getAttribute('viewBox')?.split(' ')[3])
    const six = {
      ...s,
      phases: [
        { id: 'a', name: 'A', start: '2026-09-02', end: '2027-02-20', color: '#1B6B93', tasks: [] },
      ],
      milestones: [],
    }
    const cardW = (cols: number) => (1123 - 2 * 24 - (cols - 1) * 16) / cols

    it('3 per row uses 3 x positions and scales each card', () => {
      const { container } = render(<CalendarView locale="pt-BR" schedule={withCols(six, 3)} />)
      const ts = cardTransforms(container)
      expect(ts.length).toBeGreaterThanOrEqual(6)
      const xs = new Set(ts.map((t) => t.match(/translate\(([\d.]+) /)?.[1]))
      expect(xs.size).toBe(3)
      const k = cardW(3) / cardW(4)
      for (const t of ts) {
        expect(Number(t.match(/scale\(([\d.]+)\)/)?.[1])).toBeCloseTo(k, 3)
      }
    })

    it('4 per row has no scale', () => {
      const { container } = render(<CalendarView locale="pt-BR" schedule={withCols(six, 4)} />)
      const ts = cardTransforms(container)
      expect(ts.length).toBeGreaterThan(0)
      for (const t of ts) expect(t).not.toContain('scale(')
    })

    it('2 per row is taller than 4; 6 per row is not', () => {
      const h = (n: 2 | 4 | 6) =>
        vbHeight(render(<CalendarView locale="pt-BR" schedule={withCols(s, n)} />).container)
      expect(h(2)).toBeGreaterThan(h(4))
      expect(h(6)).toBeLessThanOrEqual(h(4))
    })
  })
})

describe('CalendarView highlighter', () => {
  const base = stressSchedules.overlap
  const hl = { ...base, calendar: { ...base.calendar, dayStyle: 'highlighter' as const } }

  it('draws translucent bands and no square stripes', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={hl} />)
    const bands = container.querySelectorAll('[data-band]')
    expect(bands.length).toBeGreaterThan(0)
    for (const b of bands) expect(b.getAttribute('fill-opacity')).toBe('0.45')
    expect(container.querySelectorAll('[data-fill]')).toHaveLength(0)
  })

  it('gives every day omit-marked hit rects, one per phase', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={hl} />)
    for (const g of container.querySelectorAll('[data-date]')) {
      const hits = g.querySelectorAll('[data-hit]')
      expect(hits.length).toBeGreaterThan(0)
      for (const h of hits) expect(h.getAttribute('data-export')).toBe('omit')
    }
    const ids = [...container.querySelectorAll('[data-date="2026-09-25"] [data-hit]')].map((n) =>
      n.getAttribute('data-phase-id'),
    )
    expect(ids).toEqual([base.phases[0]?.id, base.phases[1]?.id])
  })

  it('squares mode has no bands or hit rects', () => {
    const { container } = render(<CalendarView locale="pt-BR" schedule={base} />)
    expect(container.querySelectorAll('[data-band], [data-hit]')).toHaveLength(0)
  })
})
