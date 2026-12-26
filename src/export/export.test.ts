import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sampleSchedule } from '../model/samples'
import { DEFAULT_CALENDAR } from '../model/validate'
import CalendarView from '../views/calendar/CalendarView'
import { exportFilename, prepareSvgForExport } from './export'

describe('exportFilename', () => {
  it('slugifies accents', () => {
    expect(exportFilename('Cronograma Projeto Ação', 'calendar', 'pdf')).toBe(
      'cronograma-projeto-acao-calendar.pdf',
    )
  })
  it('names JSON downloads', () => {
    expect(exportFilename('Sample project', 'schedule', 'json')).toBe(
      'sample-project-schedule.json',
    )
  })
  it('falls back to timespan for blank titles', () => {
    expect(exportFilename('  ', 'gantt', 'png')).toBe('timespan-gantt.png')
    expect(exportFilename('', 'calendar', 'png')).toBe('timespan-calendar.png')
  })
  it('collapses and trims separators', () => {
    expect(exportFilename('--A  &  B!!', 'gantt', 'pdf')).toBe('a-b-gantt.pdf')
  })
  it('drops emoji-only titles to the fallback', () => {
    expect(exportFilename('🚀🔥', 'gantt', 'png')).toBe('timespan-gantt.png')
  })
  it('keeps text around emoji', () => {
    expect(exportFilename('Launch 🚀 plan', 'gantt', 'png')).toBe('launch-plan-gantt.png')
  })
  it('caps the slug at 80 chars without a trailing dash', () => {
    const name = exportFilename(`${'a'.repeat(79)} bbbbbb`, 'calendar', 'pdf')
    expect(name).toBe(`${'a'.repeat(79)}-calendar.pdf`)
    const long = exportFilename('x'.repeat(300), 'gantt', 'png')
    expect(long).toBe(`${'x'.repeat(80)}-gantt.png`)
  })
})

const NS = 'http://www.w3.org/2000/svg'

function sample(): SVGSVGElement {
  const wrap = document.createElement('div')
  wrap.innerHTML = `<svg xmlns="${NS}" viewBox="0 0 1123 200">
    <g><title>tip</title><rect width="10" height="10"/></g>
    <text id="d" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-weight="700" fill="#fff" stroke="#000" stroke-width="2.5" paint-order="stroke">7</text>
    <text id="p" font-family="Inter, 'Segoe UI', Arial, sans-serif" fill="#000">plain</text>
  </svg>`
  return wrap.querySelector('svg') as SVGSVGElement
}

describe('prepareSvgForExport', () => {
  it('strips titles and leaves the original untouched (png)', () => {
    const src = sample()
    const before = src.outerHTML
    const out = prepareSvgForExport(src, { target: 'png' })
    expect(out).not.toBe(src)
    expect(out.querySelector('title')).toBeNull()
    expect(out.querySelectorAll('text')).toHaveLength(2)
    expect(out.querySelector('#d')?.getAttribute('paint-order')).toBe('stroke')
    expect(out.querySelector('#p')?.getAttribute('font-family')).toContain('Segoe')
    expect(src.outerHTML).toBe(before)
    expect(src.querySelector('title')).not.toBeNull()
  })

  it('splits halos, rewrites fonts for pdf', () => {
    const src = sample()
    const before = src.outerHTML
    const out = prepareSvgForExport(src, { target: 'pdf' })
    const texts = [...out.querySelectorAll('text')]
    expect(texts).toHaveLength(3)
    const [halo, fill, plain] = texts
    expect(halo.getAttribute('fill')).toBe('#000')
    expect(halo.getAttribute('stroke')).toBe('#000')
    expect(halo.getAttribute('stroke-width')).toBe('2.5')
    expect(halo.hasAttribute('paint-order')).toBe(false)
    expect(halo.hasAttribute('id')).toBe(false)
    expect(fill.getAttribute('fill')).toBe('#fff')
    expect(fill.hasAttribute('stroke')).toBe(false)
    expect(fill.hasAttribute('paint-order')).toBe(false)
    expect(fill.id).toBe('d')
    expect(plain.id).toBe('p')
    for (const t of texts) expect(t.getAttribute('font-family')).toBe('Inter')
    expect(out.querySelector('title')).toBeNull()
    expect(src.outerHTML).toBe(before)
  })
})

describe('prepareSvgForExport omit', () => {
  it('strips data-export=omit elements for png and pdf', () => {
    const wrap = document.createElement('div')
    wrap.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg"><rect data-export="omit"/><g><rect data-export="omit"/></g><rect id="keep"/></svg>'
    const src = wrap.querySelector('svg') as SVGSVGElement
    for (const target of ['png', 'pdf'] as const) {
      const out = prepareSvgForExport(src, { target })
      expect(out.querySelector('[data-export="omit"]')).toBeNull()
      expect(out.querySelector('#keep')).not.toBeNull()
    }
    expect(src.querySelectorAll('[data-export="omit"]')).toHaveLength(2)
  })
})

describe('prepareSvgForExport on a scaled highlighter calendar', () => {
  it('keeps the card transforms and drops hit rects in pdf mode', () => {
    const sch = {
      ...sampleSchedule('en'),
      calendar: { ...DEFAULT_CALENDAR, dayStyle: 'highlighter' as const, monthsPerRow: 3 as const },
    }
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      createElement(CalendarView, { schedule: sch, locale: 'en', interactive: true }),
    )
    const svg = host.querySelector('svg') as unknown as SVGSVGElement
    expect(svg.querySelectorAll('[data-hit]').length).toBeGreaterThan(0)
    const before = [...svg.querySelectorAll('[data-month-card]')].map((g) =>
      g.getAttribute('transform'),
    )
    const out = prepareSvgForExport(svg, { target: 'pdf' })
    expect(out.querySelectorAll('[data-hit]')).toHaveLength(0)
    const after = [...out.querySelectorAll('[data-month-card]')].map((g) =>
      g.getAttribute('transform'),
    )
    expect(before.some((t) => t?.includes('scale('))).toBe(true)
    expect(after).toEqual(before)
  })
})
