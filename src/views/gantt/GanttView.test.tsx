import { render } from '@testing-library/react'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import GanttView from './GanttView'

describe('GanttView', () => {
  const s = sampleSchedule('pt-BR')
  const rowCount = s.phases.reduce((n, p) => n + 1 + p.tasks.length, 0)

  it('draws one bar per row and a viewBox of width 1123', () => {
    const { container } = render(<GanttView schedule={s} />)
    expect(container.querySelectorAll('rect[data-row-id]')).toHaveLength(rowCount)
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toMatch(/^0 0 1123 \d+/)
  })

  it('indents task labels past their phase label', () => {
    const { container } = render(<GanttView schedule={s} />)
    const phase = s.phases.find((p) => p.tasks.length > 0)
    const task = phase?.tasks[0]
    const px = container.querySelector(`[data-label-for="${phase?.id}"]`)?.getAttribute('x')
    const tx = container.querySelector(`[data-label-for="${task?.id}"]`)?.getAttribute('x')
    expect(Number(tx)).toBeGreaterThan(Number(px))
  })

  it('draws one dashed line per milestone', () => {
    const { container } = render(<GanttView schedule={s} />)
    expect(container.querySelectorAll('line[stroke-dasharray]')).toHaveLength(s.milestones.length)
  })

  it('carries a tooltip title on each bar', () => {
    const { container } = render(<GanttView schedule={s} />)
    expect(container.querySelectorAll('rect[data-row-id] > title')).toHaveLength(rowCount)
  })

  it('labels the svg with the title, falling back to the localized view name', () => {
    const { getByTestId, rerender } = render(<GanttView schedule={s} />)
    expect(getByTestId('gantt-svg').getAttribute('aria-label')).toBe(s.title)
    rerender(<GanttView schedule={{ ...s, title: '  ' }} />)
    expect(getByTestId('gantt-svg').getAttribute('aria-label')).toBe('Gantt')
  })

  it('does not crash on stress schedules', () => {
    for (const sch of Object.values(stressSchedules)) {
      expect(() => render(<GanttView schedule={sch} />)).not.toThrow()
    }
  })
})
