import { act, fireEvent, render } from '@testing-library/react'
import { Profiler } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatRange } from '../../i18n/i18n'
import { daysBetween } from '../../model/dates'
import type { Schedule } from '../../model/types'
import { appStore, freshData, selectActive, selectLocale, useStore } from '../../store/store'
import { MARGIN, W } from '../shared/theme'
import GanttView from './GanttView'

const LABEL_W = 260
const DAY_W = (W - 2 * MARGIN - LABEL_W) / 28 // the seed spans Nov 1-28: four whole weeks
const DAY_W_EXTRA = (W - 2 * MARGIN - LABEL_W) / 63 // with the extra month: Nov + Dec (Nov 1 - Jan 2)

function seed(): Schedule {
  const s = selectActive(appStore.getState())
  return {
    ...s,
    title: 'T',
    phases: [
      {
        id: 'a',
        name: 'A',
        start: '2026-11-02',
        end: '2026-11-10',
        color: '#1B6B93',
        tasks: [{ id: 't', name: 'T', start: '2026-11-04', end: '2026-11-06' }],
      },
      { id: 'b', name: 'B', start: '2026-11-15', end: '2026-11-28', color: '#2E7D32', tasks: [] },
    ],
    milestones: [{ id: 'm', name: 'M', date: '2026-11-20' }],
  }
}

function Harness() {
  const s = useStore(selectActive)
  const locale = useStore(selectLocale)
  return <GanttView schedule={s} locale={locale} interactive />
}

const mouse = { pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true }
let container: HTMLElement
let svg: Element
let commits = 0

/** clientX of the middle of a day (the stubbed screen matrix is the identity). */
const dayX = (date: string) =>
  MARGIN + LABEL_W + daysBetween('2026-11-01', date) * DAY_W + DAY_W / 2

function bar(id: string): Element {
  const el = container.querySelector(`rect[data-row-id="${id}"]`)
  if (!el) throw new Error(`no bar ${id}`)
  return el
}
/** clientX just inside the start or end of a bar. */
function edgeX(id: string, edge: 'start' | 'end'): number {
  const x = Number(bar(id).getAttribute('x'))
  const w = Number(bar(id).getAttribute('width'))
  return MARGIN + (edge === 'start' ? x + 2 : x + w - 2)
}
function down(target: Element, clientX: number, init: object = mouse) {
  fireEvent.pointerDown(target, { ...init, clientX, clientY: 0 })
}
function moveTo(clientX: number, init: object = mouse) {
  fireEvent.pointerMove(svg, { ...init, clientX, clientY: 0 })
}
function up(clientX: number, init: object = mouse) {
  fireEvent.pointerUp(svg, { ...init, clientX, clientY: 0 })
}
const active = () => selectActive(appStore.getState())
const phases = () => active().phases
const omit = () => container.querySelectorAll('[data-export="omit"]:not([data-hit])').length
const ghostLabel = () => container.querySelector('[data-ghost-label]')?.textContent
const months = () => container.querySelectorAll('[data-month-label]').length
const arrowsAt = () =>
  [...container.querySelectorAll('[data-resize-arrow]')].map((g) => [
    g.getAttribute('data-resize-arrow'),
    Number(g.querySelector('circle')?.getAttribute('cx')),
  ])

beforeEach(() => {
  Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
    configurable: true,
    value: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  })
  appStore.setState(freshData())
  appStore.getState().setLocale('en')
  const id = appStore.getState().activeId
  appStore.setState({ schedules: { [id]: seed() } })
  commits = 0
  const r = render(
    <Profiler id="gantt" onRender={() => commits++}>
      <Harness />
    </Profiler>,
  )
  container = r.container
  svg = container.querySelector('svg') as Element
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('gantt drag', () => {
  it('dragging a phase middle moves it and its tasks', () => {
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    moveTo(dayX('2026-11-09'))
    up(dayX('2026-11-09'))
    const a = phases()[0]
    expect([a?.start, a?.end]).toEqual(['2026-11-05', '2026-11-13'])
    expect([a?.tasks[0]?.start, a?.tasks[0]?.end]).toEqual(['2026-11-07', '2026-11-09'])
  })

  it('dragging a phase right edge resizes only the phase', () => {
    down(bar('a'), edgeX('a', 'end'))
    moveTo(dayX('2026-11-12'))
    up(dayX('2026-11-12'))
    const a = phases()[0]
    expect([a?.start, a?.end]).toEqual(['2026-11-02', '2026-11-12'])
    expect([a?.tasks[0]?.start, a?.tasks[0]?.end]).toEqual(['2026-11-04', '2026-11-06'])
  })

  it('dragging a task moves only that task', () => {
    down(bar('t'), dayX('2026-11-05'))
    moveTo(dayX('2026-11-07'))
    up(dayX('2026-11-07'))
    const a = phases()[0]
    expect([a?.start, a?.end]).toEqual(['2026-11-02', '2026-11-10'])
    expect([a?.tasks[0]?.start, a?.tasks[0]?.end]).toEqual(['2026-11-06', '2026-11-08'])
  })

  it('dragging a task left edge resizes the task', () => {
    down(bar('t'), edgeX('t', 'start'))
    moveTo(dayX('2026-11-03'))
    up(dayX('2026-11-03'))
    const t = phases()[0]?.tasks[0]
    expect([t?.start, t?.end]).toEqual(['2026-11-03', '2026-11-06'])
  })

  it('dragging a milestone changes its date', () => {
    const g = container.querySelector('[data-milestone-id="m"] line') as Element
    down(g, dayX('2026-11-20'))
    moveTo(dayX('2026-11-22'))
    up(dayX('2026-11-22'))
    expect(active().milestones[0]?.date).toBe('2026-11-22')
  })

  it('pressing the bar away from a milestone line acts on the bar', () => {
    down(bar('b'), dayX('2026-11-25'))
    moveTo(dayX('2026-11-26'))
    up(dayX('2026-11-26'))
    expect(active().milestones[0]?.date).toBe('2026-11-20')
    expect(phases()[1]?.start).toBe('2026-11-16')
  })

  it('click without moving changes nothing', () => {
    const before = structuredClone(active())
    down(bar('a'), dayX('2026-11-06'))
    up(dayX('2026-11-06'))
    down(bar('t'), edgeX('t', 'end'))
    moveTo(edgeX('t', 'end') + 1)
    up(edgeX('t', 'end') + 1)
    expect(active()).toEqual(before)
  })

  it('a press that returns to its origin day changes nothing', () => {
    const before = structuredClone(active())
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    moveTo(dayX('2026-11-06'))
    up(dayX('2026-11-06'))
    expect(active()).toEqual(before)
  })

  it('Esc cancels', () => {
    const before = structuredClone(active())
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    expect(omit()).toBeGreaterThan(0)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(omit()).toBe(0)
    up(dayX('2026-11-08'))
    expect(active()).toEqual(before)
  })

  it('touch is ignored', () => {
    const before = structuredClone(active())
    const touch = { ...mouse, pointerType: 'touch' }
    down(bar('a'), dayX('2026-11-06'), touch)
    moveTo(dayX('2026-11-08'), touch)
    up(dayX('2026-11-08'), touch)
    expect(omit()).toBe(0)
    expect(active()).toEqual(before)
  })

  it('right button is ignored', () => {
    const before = structuredClone(active())
    const right = { ...mouse, button: 2, buttons: 2 }
    down(bar('a'), dayX('2026-11-06'), right)
    moveTo(dayX('2026-11-08'), right)
    up(dayX('2026-11-08'), right)
    expect(omit()).toBe(0)
    expect(active()).toEqual(before)
  })

  it('a move with no buttons pressed cancels, as does losing capture', () => {
    const before = structuredClone(active())
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    expect(omit()).toBeGreaterThan(0)
    moveTo(dayX('2026-11-09'), { ...mouse, buttons: 0 })
    expect(omit()).toBe(0)
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    fireEvent.lostPointerCapture(svg, mouse)
    expect(omit()).toBe(0)
    up(dayX('2026-11-08'))
    expect(active()).toEqual(before)
  })

  it('ghost and label are marked omit and show the proposed range', () => {
    down(bar('a'), dayX('2026-11-06'))
    expect(omit()).toBe(0)
    moveTo(dayX('2026-11-09'))
    const ghost = container.querySelector('rect[data-ghost]') as Element
    expect(ghost.getAttribute('data-export')).toBe('omit')
    expect(ghost.getAttribute('pointer-events')).toBe('none')
    const label = container.querySelector('[data-ghost-label]') as Element
    expect(label.closest('[data-export="omit"]')).not.toBeNull()
    expect(label.textContent).toBe(formatRange('2026-11-05', '2026-11-13', 'en'))
    up(dayX('2026-11-09'))
    expect(omit()).toBe(0)
  })

  it('extra month appears only at the last timeline day', () => {
    const before = months()
    down(bar('b'), dayX('2026-11-20'))
    expect(months()).toBe(before)
    moveTo(dayX('2026-11-21'))
    moveTo(dayX('2026-11-27'))
    expect(months()).toBe(before)
    moveTo(dayX('2026-11-28'))
    expect(months()).toBe(before + 1)
    // left of the anchor the 28 days spread over [label column, anchor]: 4.5 new-scale
    // days left maps to day index 25 (Nov 26), so Phase B moves by +6
    moveTo(dayX('2026-11-28') - 4.5 * DAY_W_EXTRA)
    expect(months()).toBe(before + 1)
    expect(ghostLabel()).toBe(formatRange('2026-11-21', '2026-12-04', 'en'))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(months()).toBe(before)
  })

  it('releasing on the last day commits that day, not one on the rescaled axis', () => {
    down(bar('b'), dayX('2026-11-20'))
    moveTo(dayX('2026-11-28'))
    const shown = ghostLabel()
    moveTo(dayX('2026-11-28') - 1)
    moveTo(dayX('2026-11-28') - 1)
    expect(ghostLabel()).toBe(shown)
    up(dayX('2026-11-28') - 1)
    expect([phases()[1]?.start, phases()[1]?.end]).toEqual(['2026-11-23', '2026-12-06'])
  })

  it('the whole extra month is reachable without leaving the chart', () => {
    down(bar('b'), dayX('2026-11-20'))
    moveTo(dayX('2026-11-28'))
    moveTo(W - MARGIN)
    up(W - MARGIN)
    // the new last day is Jan 2: +43 days from the pressed day
    expect([phases()[1]?.start, phases()[1]?.end]).toEqual(['2026-12-28', '2027-01-10'])
  })

  it('one release causes exactly one store update', () => {
    let updates = 0
    const off = appStore.subscribe(() => updates++)
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    moveTo(dayX('2026-11-09'))
    expect(updates).toBe(0)
    up(dayX('2026-11-09'))
    off()
    expect(updates).toBe(1)
  })

  it('the milestone has a wide invisible hit line that omits from export', () => {
    const hit = container.querySelector('[data-milestone-id="m"] line[data-hit]') as Element
    expect(hit.getAttribute('stroke-width')).toBe('8')
    expect(hit.getAttribute('data-export')).toBe('omit')
    down(hit, dayX('2026-11-20'))
    moveTo(dayX('2026-11-21'))
    up(dayX('2026-11-21'))
    expect(active().milestones[0]?.date).toBe('2026-11-21')
  })

  it('the hover cursor clears on pointer leave', () => {
    moveTo(edgeX('a', 'end'))
    fireEvent.pointerMove(bar('a'), { ...mouse, buttons: 0, clientX: dayX('2026-11-06') })
    expect((svg as SVGElement).style.cursor).toBe('grab')
    fireEvent.pointerLeave(svg, { ...mouse, buttons: 0 })
    expect((svg as SVGElement).style.cursor).toBe('')
  })

  it('releasing at the same x as the last move saves the shown day', () => {
    down(bar('b'), dayX('2026-11-20'))
    moveTo(dayX('2026-11-28'))
    up(dayX('2026-11-28'))
    expect([phases()[1]?.start, phases()[1]?.end]).toEqual(['2026-11-23', '2026-12-06'])
  })

  it('a stale target shows no ghost and commits nothing', () => {
    down(bar('a'), dayX('2026-11-06'))
    act(() => appStore.getState().removePhase('a'))
    moveTo(dayX('2026-11-08'))
    expect(omit()).toBe(0)
    up(dayX('2026-11-08'))
    expect(phases().map((p) => p.id)).toEqual(['b'])
  })

  it('same-day moves do not re-render', () => {
    down(bar('a'), dayX('2026-11-06'))
    moveTo(dayX('2026-11-08'))
    const after = commits
    moveTo(dayX('2026-11-08') + 2)
    moveTo(dayX('2026-11-08') - 2)
    expect(commits).toBe(after)
    moveTo(dayX('2026-11-09'))
    expect(commits).toBe(after + 1)
  })

  it('hovering a bar shows resize arrows at both of its ends', () => {
    const b = bar('t')
    fireEvent.pointerMove(b, { ...mouse, buttons: 0, clientX: edgeX('t', 'start') + 5, clientY: 0 })
    const arrows = arrowsAt()
    const x = Number(b.getAttribute('x'))
    const w = Number(b.getAttribute('width'))
    expect(arrows).toEqual([
      ['start', x],
      ['end', x + w],
    ])
    for (const el of container.querySelectorAll('[data-resize-arrow]'))
      expect(el.getAttribute('data-export')).toBe('omit')
    fireEvent.pointerLeave(svg)
    expect(arrowsAt()).toEqual([])
  })

  it('no resize arrows on a milestone hover or while dragging', () => {
    const line = container.querySelector('[data-milestone-id="m"] line') as Element
    fireEvent.pointerMove(line, { ...mouse, buttons: 0, clientX: dayX('2026-11-20'), clientY: 0 })
    expect(arrowsAt()).toEqual([])
    const b = bar('b')
    fireEvent.pointerMove(b, { ...mouse, buttons: 0, clientX: dayX('2026-11-20'), clientY: 0 })
    expect(arrowsAt()).toHaveLength(2)
    down(b, dayX('2026-11-20'))
    moveTo(dayX('2026-11-22'))
    expect(arrowsAt()).toEqual([])
  })

  it('does nothing when not interactive', () => {
    const before = structuredClone(active())
    const r = render(<GanttView schedule={before} locale="en" />)
    const plain = r.container.querySelector('svg') as Element
    const target = r.container.querySelector('rect[data-row-id="a"]') as Element
    fireEvent.pointerDown(target, { ...mouse, clientX: dayX('2026-11-06') })
    fireEvent.pointerMove(plain, { ...mouse, clientX: dayX('2026-11-08') })
    fireEvent.pointerUp(plain, { ...mouse, clientX: dayX('2026-11-08') })
    expect(r.container.querySelectorAll('[data-export="omit"]')).toHaveLength(0)
    expect(active()).toEqual(before)
  })
})
