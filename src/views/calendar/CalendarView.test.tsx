import { render } from '@testing-library/react'
import { sampleSchedule, stressSchedules } from '../../model/samples'
import CalendarView from './CalendarView'

function fills(container: HTMLElement, date: string): string[] {
  return [...container.querySelectorAll(`[data-date="${date}"] [data-fill]`)].map(
    (n) => n.getAttribute('data-fill') ?? '',
  )
}

describe('CalendarView', () => {
  const s = sampleSchedule('pt-BR')

  it('renders 4 month headers with localized labels', () => {
    const { container } = render(<CalendarView schedule={s} />)
    const headers = [...container.querySelectorAll('[data-month-header]')].map((n) => n.textContent)
    expect(headers).toEqual(['Setembro 2026', 'Outubro 2026', 'Novembro 2026', 'Dezembro 2026'])
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('viewBox')).toMatch(/^0 0 1123 \d+/)
  })

  it('colors a Sunday inside phase 1 and leaves outside days neutral', () => {
    const { container } = render(<CalendarView schedule={s} />)
    expect(fills(container, '2026-09-20')).toEqual([s.phases[0]?.color])
    expect(fills(container, '2026-09-10')).toEqual([])
  })

  it('stripes overlapping phases into equal bands', () => {
    const o = stressSchedules.overlap
    const { container } = render(<CalendarView schedule={o} />)
    expect(fills(container, '2026-09-25')).toEqual([o.phases[0]?.color, o.phases[1]?.color])
    expect(fills(container, '2026-09-27')).toHaveLength(3)
  })

  it('marks milestones and lists the legend with real text', () => {
    const { container } = render(<CalendarView schedule={s} />)
    expect(container.querySelector('[data-date="2026-11-14"] [data-milestone]')).not.toBeNull()
    const texts = [...container.querySelectorAll('text')].map((n) => n.textContent)
    expect(texts).toContain('14 de setembro – 25 de setembro')
    expect(container.querySelector('text')?.getAttribute('font-family')).toBe('Inter')
  })

  it('aria-label is the title, or the localized view name when empty', () => {
    const a = render(<CalendarView schedule={s} />)
    expect(a.getByRole('img').getAttribute('aria-label')).toBe(s.title)
    a.unmount()
    const b = render(<CalendarView schedule={{ ...s, title: '' }} />)
    expect(b.getByRole('img').getAttribute('aria-label')).toBe('Calendário')
  })
})
