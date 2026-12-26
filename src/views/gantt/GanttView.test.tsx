import { render } from '@testing-library/react'
import { formatRange } from '../../i18n/i18n'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import type { Schedule } from '../../model/types'
import { estimateWidth } from '../calendar/textMetrics'
import GanttView from './GanttView'
import { computeGantt } from './layout'

describe('GanttView', () => {
  const s = sampleSchedule('pt-BR')
  const rowCount = s.phases.reduce((n, p) => n + 1 + p.tasks.length, 0)

  it('draws one bar per row and a viewBox of width 1123', () => {
    const { container } = render(<GanttView locale="en" schedule={s} />)
    expect(container.querySelectorAll('rect[data-row-id]')).toHaveLength(rowCount)
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toMatch(/^0 0 1123 \d+/)
  })

  it('bars and milestones carry ids', () => {
    const sch: Schedule = {
      ...s,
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
    const { container } = render(<GanttView locale="en" schedule={sch} />)
    const bar = container.querySelector('rect[data-row-id="t"]')
    expect(bar?.getAttribute('data-row-kind')).toBe('task')
    expect(bar?.getAttribute('data-phase-id')).toBe('a')
    expect(container.querySelector('[data-milestone-id="m"]')).not.toBeNull()
  })

  it('indents task labels past their phase label', () => {
    const { container } = render(<GanttView locale="en" schedule={s} />)
    const phase = s.phases.find((p) => p.tasks.length > 0)
    const task = phase?.tasks[0]
    const px = container.querySelector(`[data-label-for="${phase?.id}"]`)?.getAttribute('x')
    const tx = container.querySelector(`[data-label-for="${task?.id}"]`)?.getAttribute('x')
    expect(Number(tx)).toBeGreaterThan(Number(px))
  })

  it('draws one dashed line per milestone', () => {
    const { container } = render(<GanttView locale="en" schedule={s} />)
    expect(container.querySelectorAll('line[stroke-dasharray]')).toHaveLength(s.milestones.length)
  })

  it('carries a tooltip title on each bar', () => {
    const { container } = render(<GanttView locale="en" schedule={s} />)
    expect(container.querySelectorAll('rect[data-row-id] > title')).toHaveLength(rowCount)
  })

  it('labels the svg with the title, falling back to the localized view name', () => {
    const { getByTestId, rerender } = render(<GanttView locale="en" schedule={s} />)
    expect(getByTestId('gantt-svg').getAttribute('aria-label')).toBe(s.title)
    rerender(<GanttView locale="en" schedule={{ ...s, title: '  ' }} />)
    expect(getByTestId('gantt-svg').getAttribute('aria-label')).toBe('Gantt')
  })

  it('does not crash on stress schedules', () => {
    for (const sch of Object.values(stressSchedules)) {
      expect(() => render(<GanttView locale="en" schedule={sch} />)).not.toThrow()
    }
  })

  it('tooltip text equals formatRange for a phase and a task', () => {
    const { container } = render(<GanttView locale="en" schedule={s} />)
    const phase = s.phases.find((p) => p.tasks.length > 0)
    const task = phase?.tasks[0]
    const tip = (id?: string) =>
      container.querySelector(`rect[data-row-id="${id}"] > title`)?.textContent
    expect(tip(phase?.id)).toBe(formatRange(phase?.start ?? '', phase?.end ?? '', 'en'))
    expect(tip(task?.id)).toBe(formatRange(task?.start ?? '', task?.end ?? '', 'en'))
  })

  it('duplicate phase and task ids still give the right tooltip per row', () => {
    const dup: Schedule = {
      ...s,
      phases: [
        {
          id: 'x',
          name: 'P',
          start: '2026-09-01',
          end: '2026-09-10',
          color: '#A8D4F5',
          tasks: [{ id: 'x', name: 'T', start: '2026-09-03', end: '2026-09-05' }],
        },
      ],
      milestones: [],
    }
    const { container } = render(<GanttView locale="en" schedule={dup} />)
    const tips = [...container.querySelectorAll('rect[data-row-id="x"] > title')].map(
      (n) => n.textContent,
    )
    expect(tips).toEqual([
      formatRange('2026-09-01', '2026-09-10', 'en'),
      formatRange('2026-09-03', '2026-09-05', 'en'),
    ])
  })

  describe('milestone labels', () => {
    const withMilestones = (dates: string[]): Schedule => ({
      ...s,
      milestones: dates.map((date, i) => ({ id: `m${i}`, name: `Milestone number ${i}`, date })),
    })
    const boxes = (container: HTMLElement) =>
      [...container.querySelectorAll('[data-milestone-label]')].map((n) => {
        const x = Number(n.getAttribute('x'))
        const w = estimateWidth(n.textContent ?? '', 11, true)
        const [a, b] = n.getAttribute('text-anchor') === 'end' ? [x - w, x] : [x, x + w]
        return { a, b, y: n.getAttribute('y') }
      })
    const overlaps = (bs: ReturnType<typeof boxes>) =>
      bs.some((p, i) => bs.some((q, j) => i < j && p.y === q.y && p.a < q.b && q.a < p.b))

    it('does not overlap labels of milestones one day apart', () => {
      const { container } = render(
        <GanttView locale="en" schedule={withMilestones(['2026-10-10', '2026-10-11'])} />,
      )
      const bs = boxes(container)
      expect(bs).toHaveLength(2)
      expect(overlaps(bs)).toBe(false)
    })

    it('renders both same-date milestones without overlap', () => {
      const { container } = render(
        <GanttView locale="en" schedule={withMilestones(['2026-10-10', '2026-10-10'])} />,
      )
      const bs = boxes(container)
      expect(bs).toHaveLength(2)
      expect(container.querySelectorAll('path[data-milestone]')).toHaveLength(2)
      expect(overlaps(bs)).toBe(false)
    })

    it('keeps a milestone in the last days of the range inside the chart', () => {
      const { container } = render(
        <GanttView locale="en" schedule={withMilestones(['2026-12-31', '2026-12-30'])} />,
      )
      for (const b of boxes(container)) {
        expect(b.a).toBeGreaterThanOrEqual(0)
        expect(b.b).toBeLessThanOrEqual(1123 - 48)
      }
    })

    it('puts the full name in a title on the diamond', () => {
      const { container } = render(
        <GanttView locale="en" schedule={withMilestones(['2026-10-10'])} />,
      )
      expect(container.querySelector('path[data-milestone] > title')?.textContent).toBe(
        'Milestone number 0',
      )
    })
  })

  describe('header and week stripes', () => {
    const en = sampleSchedule('en')
    const withLabels = (weekLabels: 'month' | 'project', base: Schedule = en): Schedule => ({
      ...base,
      gantt: { weekLabels },
    })
    const texts = (container: HTMLElement, sel: string) =>
      [...container.querySelectorAll(sel)].map((n) => n.textContent)

    it('shows one label per month', () => {
      const { container } = render(<GanttView locale="en" schedule={en} />)
      expect(texts(container, '[data-month-label]')).toEqual([
        'Sep 2026',
        'Oct 2026',
        'Nov 2026',
        'Dec 2026',
      ])
    })

    it('labels weeks W1..Wn per month by default, with no week header', () => {
      const { container } = render(<GanttView locale="en" schedule={withLabels('month')} />)
      expect(texts(container, '[data-week-label]').slice(0, 6)).toEqual([
        'W1',
        'W2',
        'W3',
        'W4',
        'W5',
        'W1',
      ])
      expect(container.querySelector('[data-week-header]')).toBeNull()
    })

    it('labels weeks by project count with a Week header', () => {
      const { container } = render(<GanttView locale="en" schedule={withLabels('project')} />)
      const labels = texts(container, '[data-week-label]')
      expect(labels).toEqual(Array.from({ length: 18 }, (_, i) => String(i + 1)))
      expect(container.querySelector('[data-week-header]')?.textContent).toBe('Week')
    })

    it('uses the localized week prefix', () => {
      const { container } = render(<GanttView locale="pt-BR" schedule={withLabels('month', s)} />)
      expect(container.querySelector('[data-week-label]')?.textContent).toBe('S1')
    })

    it('stripes every second week', () => {
      const { container } = render(<GanttView locale="en" schedule={en} />)
      expect(container.querySelectorAll('[data-week-stripe]')).toHaveLength(9)
    })

    const span = (start: string, end: string, weekLabels: 'month' | 'project'): Schedule => ({
      ...withLabels(weekLabels),
      phases: [{ id: 'p', name: 'P', start, end, color: '#1B6B93', tasks: [] }],
      milestones: [],
    })
    const weekCount = (sch: Schedule) =>
      computeGantt(sch, 'en', { width: 1123 - 48, labelWidth: 260, rowHeight: 32, axisHeight: 48 })
        .weeks.length
    const sizes = (container: HTMLElement) => [
      ...new Set(
        [...container.querySelectorAll('[data-week-label]')].map((n) =>
          n.getAttribute('font-size'),
        ),
      ),
    ]

    it('draws no week labels at all when even the small size does not fit', () => {
      const long = span('2026-01-05', '2028-12-20', 'project')
      const { container } = render(<GanttView locale="en" schedule={long} />)
      expect(container.querySelectorAll('[data-week-label]')).toHaveLength(0)
    })

    it('shows all or none of the project week labels, at size 9 for a ~47-week project', () => {
      const sch = span('2026-01-05', '2026-11-25', 'project')
      const n = weekCount(sch)
      const { container } = render(<GanttView locale="en" schedule={sch} />)
      const labels = texts(container, '[data-week-label]')
      expect(labels).toHaveLength(n)
      expect(labels).toEqual(Array.from({ length: n }, (_, i) => String(i + 1)))
      expect(sizes(container)).toEqual(['9'])
    })

    it('uses size 11 for the sample project', () => {
      const { container } = render(<GanttView locale="en" schedule={withLabels('project')} />)
      expect(sizes(container)).toEqual(['11'])
    })

    it('shows all month-mode labels at size 9 for a ~43-week project', () => {
      const sch = span('2026-01-05', '2026-10-28', 'month')
      const { container } = render(<GanttView locale="en" schedule={sch} />)
      expect(container.querySelectorAll('[data-week-label]')).toHaveLength(weekCount(sch))
      expect(sizes(container)).toEqual(['9'])
    })

    it('drops the week prefix when it does not fit, keeping every label', () => {
      const sch = span('2026-01-05', '2026-11-25', 'month')
      const { container } = render(<GanttView locale="en" schedule={sch} />)
      const labels = texts(container, '[data-week-label]')
      expect(labels).toHaveLength(weekCount(sch))
      expect(labels.slice(0, 5)).toEqual(['1', '2', '3', '4', '1'])
      expect(labels.some((l) => l?.includes('W'))).toBe(false)
    })

    it('shows the month without the year when the full label does not fit', () => {
      const sch = span('2026-01-05', '2026-11-25', 'month')
      const { container } = render(<GanttView locale="en" schedule={sch} />)
      const months = texts(container, '[data-month-label]')
      expect(months[0]).toBe('Jan')
      expect(months.some((m) => m?.includes('…'))).toBe(false)
    })

    it('never uses font-weight 600 (not registered for the PDF)', () => {
      const { container } = render(<GanttView locale="en" schedule={withLabels('project')} />)
      expect(container.querySelectorAll('[font-weight="600"]')).toHaveLength(0)
    })

    it('divides the label column from the first week in the week row', () => {
      const { container } = render(<GanttView locale="en" schedule={en} />)
      const sep = [...container.querySelectorAll('line')].find(
        (l) =>
          l.getAttribute('x1') === '260' &&
          l.getAttribute('y1') === '28' &&
          l.getAttribute('stroke') === '#9FB3CF',
      )
      expect(sep).toBeDefined()
    })
  })
})
