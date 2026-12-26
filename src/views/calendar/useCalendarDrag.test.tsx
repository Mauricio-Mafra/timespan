import { act, fireEvent, render } from '@testing-library/react'
import { Profiler } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Schedule } from '../../model/types'
import { DEFAULT_CALENDAR } from '../../model/validate'
import { appStore, freshData, selectActive, selectLocale, useStore } from '../../store/store'
import CalendarView from './CalendarView'

function seed(): Schedule {
  const s = selectActive(appStore.getState())
  return {
    ...s,
    title: 'T',
    phases: [
      { id: 'a', name: 'A', start: '2026-11-03', end: '2026-11-06', color: '#1B6B93', tasks: [] },
      { id: 'p', name: 'P', start: '2026-11-16', end: '2026-11-20', color: '#2E7D32', tasks: [] },
      { id: 'r', name: 'R', start: '2026-11-18', end: '2026-11-24', color: '#C0392B', tasks: [] },
    ],
    milestones: [{ id: 'm', name: 'M', date: '2026-11-12' }],
  }
}

function Harness() {
  const s = useStore(selectActive)
  const locale = useStore(selectLocale)
  return <CalendarView schedule={s} locale={locale} interactive />
}

const mouse = { pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true }
let container: HTMLElement
let svg: Element
let commits = 0

function tile(date: string): Element {
  const el = container.querySelector(`[data-date="${date}"]`)
  if (!el) throw new Error(`no tile ${date}`)
  return el
}
function over(date: string | null) {
  vi.spyOn(document, 'elementFromPoint').mockImplementation(() => (date ? tile(date) : null))
}
function down(target: Element, init: object = mouse) {
  fireEvent.pointerDown(target, init)
}
function moveTo(date: string | null) {
  over(date)
  fireEvent.pointerMove(svg, mouse)
}
function up(date: string | null) {
  over(date)
  fireEvent.pointerUp(svg, mouse)
}
const phases = () => selectActive(appStore.getState()).phases
const omit = () => container.querySelectorAll('[data-export="omit"]:not([data-hit])').length
const months = () => container.querySelectorAll('[data-month-header]').length
const arrows = () =>
  [...container.querySelectorAll('[data-resize-arrow]')].map((g) => {
    const c = g.querySelector('circle')
    return [
      g.getAttribute('data-resize-arrow'),
      Number(c?.getAttribute('cx')),
      Number(c?.getAttribute('cy')),
    ]
  })

beforeEach(() => {
  // jsdom does not implement elementFromPoint; give spyOn something to wrap.
  document.elementFromPoint ??= () => null
  appStore.setState(freshData())
  appStore.getState().setLocale('en')
  const id = appStore.getState().activeId
  appStore.setState({ schedules: { [id]: seed() } })
  commits = 0
  const r = render(
    <Profiler id="cal" onRender={() => commits++}>
      <Harness />
    </Profiler>,
  )
  container = r.container
  svg = container.querySelector('svg') as Element
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('calendar drag', () => {
  it('drag across empty days creates a phase', () => {
    down(tile('2026-11-10'))
    moveTo('2026-11-11')
    moveTo('2026-11-12')
    up('2026-11-12')
    const added = phases()[3]
    expect([added?.start, added?.end]).toEqual(['2026-11-10', '2026-11-12'])
    expect(phases()).toHaveLength(4)
  })

  it('click without moving changes nothing', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    down(tile('2026-11-10'))
    up('2026-11-10')
    down(tile('2026-11-04'))
    up('2026-11-04')
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  it('dragging a phase end resizes it', () => {
    down(tile('2026-11-06').querySelector('[data-phase-id="a"]') as Element)
    moveTo('2026-11-08')
    up('2026-11-08')
    expect(phases()[0]?.end).toBe('2026-11-08')
    expect(phases()[0]?.start).toBe('2026-11-03')
  })

  it("dragging a stripe on an overlapping day moves that stripe's phase", () => {
    down(tile('2026-11-19').querySelector('[data-phase-id="r"]') as Element)
    moveTo('2026-11-21')
    up('2026-11-21')
    const [a, p, r] = phases()
    expect([a?.start, a?.end]).toEqual(['2026-11-03', '2026-11-06'])
    expect([p?.start, p?.end]).toEqual(['2026-11-16', '2026-11-20'])
    expect([r?.start, r?.end]).toEqual(['2026-11-20', '2026-11-26'])
  })

  it('moving a phase on the calendar moves its tasks', () => {
    const id = appStore.getState().activeId
    const base = seed()
    const [a, ...rest] = base.phases
    if (!a) throw new Error('seed')
    const withTask = {
      ...a,
      tasks: [{ id: 't1', name: 'T', start: '2026-11-04', end: '2026-11-05' }],
    }
    appStore.setState({
      schedules: { [id]: { ...base, phases: [withTask, ...rest] } },
    })
    down(tile('2026-11-04').querySelector('[data-phase-id="a"]') as Element)
    moveTo('2026-11-06')
    up('2026-11-06')
    const moved = phases()[0]
    expect([moved?.start, moved?.end]).toEqual(['2026-11-05', '2026-11-08'])
    expect([moved?.tasks[0]?.start, moved?.tasks[0]?.end]).toEqual(['2026-11-06', '2026-11-07'])
  })

  it('dragging a milestone moves it', () => {
    down(tile('2026-11-12').querySelector('[data-milestone-id]') as Element)
    moveTo('2026-11-13')
    up('2026-11-13')
    expect(selectActive(appStore.getState()).milestones[0]?.date).toBe('2026-11-13')
  })

  it('Esc cancels', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    expect(omit()).toBeGreaterThan(0)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(omit()).toBe(0)
    up('2026-11-12')
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  it('release outside on create cancels', () => {
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    up(null)
    expect(phases()).toHaveLength(3)
    expect(omit()).toBe(0)
  })

  it('moving outside keeps the last valid day', () => {
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    moveTo(null)
    expect(omit()).toBe(3)
  })

  it('a stale target commits nothing and shows no highlight', () => {
    down(tile('2026-11-06').querySelector('[data-phase-id="a"]') as Element)
    act(() => appStore.getState().removePhase('a'))
    moveTo('2026-11-08')
    expect(omit()).toBe(0)
    up('2026-11-08')
    expect(phases().map((p) => p.id)).toEqual(['p', 'r'])
  })

  it('highlight is marked omit and extra month appears while dragging', () => {
    const before = months()
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    expect(omit()).toBe(3)
    expect(months()).toBe(before + 1)
    up('2026-11-12')
    expect(omit()).toBe(0)
    expect(months()).toBe(before)
  })

  it('the extra month appears only once the drag leaves its origin day', () => {
    const before = months()
    down(tile('2026-11-10'))
    expect(months()).toBe(before)
    moveTo('2026-11-10')
    expect(months()).toBe(before)
    moveTo('2026-11-11')
    expect(months()).toBe(before + 1)
    moveTo('2026-11-10')
    expect(months()).toBe(before + 1)
  })

  it('keeps adding months while the drag runs into the added month', () => {
    const before = months()
    down(tile('2026-11-17').querySelector('[data-phase-id="p"]') as Element)
    moveTo('2026-11-25')
    expect(months()).toBe(before + 1)
    moveTo('2026-12-15')
    expect(months()).toBe(before + 2)
    moveTo('2027-01-10')
    expect(months()).toBe(before + 3)
    up('2027-01-10')
    expect(phases().find((p) => p.id === 'p')).toMatchObject({
      start: '2027-01-09',
      end: '2027-01-13',
    })
  })

  it('hovering a phase shows resize arrows on the edges of its first and last day', () => {
    const stripe = (d: string) => tile(d).querySelector('[data-phase-id="p"]') as Element
    fireEvent.pointerMove(stripe('2026-11-17'), { ...mouse, buttons: 0 })
    const first = stripe('2026-11-16')
    const last = stripe('2026-11-20')
    expect(arrows()).toEqual([
      ['start', Number(first.getAttribute('x')), Number(first.getAttribute('y')) + 15],
      [
        'end',
        Number(last.getAttribute('x')) + Number(last.getAttribute('width')),
        Number(last.getAttribute('y')) + 15,
      ],
    ])
    for (const el of container.querySelectorAll('[data-resize-arrow]'))
      expect(el.getAttribute('data-export')).toBe('omit')
    fireEvent.pointerMove(tile('2026-11-10'), { ...mouse, buttons: 0 })
    expect(arrows()).toEqual([])
    fireEvent.pointerMove(stripe('2026-11-17'), { ...mouse, buttons: 0 })
    fireEvent.pointerLeave(svg)
    expect(arrows()).toEqual([])
  })

  it('resize arrows hide while dragging', () => {
    const s = tile('2026-11-17').querySelector('[data-phase-id="p"]') as Element
    fireEvent.pointerMove(s, { ...mouse, buttons: 0 })
    expect(arrows()).toHaveLength(2)
    down(s)
    moveTo('2026-11-18')
    expect(arrows()).toEqual([])
  })

  it('a move with no buttons pressed cancels (lost pointerup)', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    expect(omit()).toBe(3)
    over('2026-11-13')
    fireEvent.pointerMove(svg, { ...mouse, buttons: 0 })
    expect(omit()).toBe(0)
    up('2026-11-13')
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  it('losing pointer capture cancels', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    fireEvent.lostPointerCapture(svg, mouse)
    expect(omit()).toBe(0)
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  it('a right-button press does nothing', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    down(tile('2026-11-10'), { ...mouse, button: 2, buttons: 2 })
    moveTo('2026-11-12')
    up('2026-11-12')
    expect(omit()).toBe(0)
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  it('a repeated move over the same day does not re-render', () => {
    down(tile('2026-11-10'))
    moveTo('2026-11-12')
    const after = commits
    moveTo('2026-11-12')
    moveTo('2026-11-12')
    moveTo(null)
    expect(commits).toBe(after)
    moveTo('2026-11-13')
    expect(commits).toBe(after + 1)
  })

  it('touch pointers are ignored', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    const touch = { ...mouse, pointerType: 'touch' }
    down(tile('2026-11-10'), touch)
    over('2026-11-12')
    fireEvent.pointerMove(svg, touch)
    fireEvent.pointerUp(svg, touch)
    expect(omit()).toBe(0)
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  it('does nothing when not interactive', () => {
    const before = structuredClone(selectActive(appStore.getState()))
    const r = render(<CalendarView schedule={before} locale="en" />)
    const plain = r.container.querySelector('svg') as Element
    const t = r.container.querySelector('[data-date="2026-11-10"]') as Element
    fireEvent.pointerDown(t, mouse)
    over('2026-11-12')
    fireEvent.pointerMove(plain, mouse)
    fireEvent.pointerUp(plain, mouse)
    expect(r.container.querySelectorAll('[data-export="omit"]')).toHaveLength(0)
    expect(selectActive(appStore.getState())).toEqual(before)
  })

  describe('at 2 months per row', () => {
    beforeEach(() => {
      appStore.getState().updateCalendar({ monthsPerRow: 2 })
    })

    it('still moves a phase by dragging', () => {
      const stripe = tile('2026-11-17').querySelector('[data-phase-id="p"]') as Element
      down(stripe)
      moveTo('2026-11-19')
      up('2026-11-19')
      expect(phases().find((p) => p.id === 'p')).toMatchObject({
        start: '2026-11-18',
        end: '2026-11-22',
      })
    })

    it('puts each resize arrow in the card of its tile', () => {
      const stripe = (d: string) => tile(d).querySelector('[data-phase-id="p"]') as Element
      fireEvent.pointerMove(stripe('2026-11-17'), { ...mouse, buttons: 0 })
      const found = [...container.querySelectorAll('[data-resize-arrow]')]
      expect(found).toHaveLength(2)
      const cards = [tile('2026-11-16'), tile('2026-11-20')].map((t) =>
        t.closest('[data-month-card]'),
      )
      expect(cards[0]).not.toBeNull()
      expect(found.map((a) => a.closest('[data-month-card]'))).toEqual(cards)
    })
  })
})

describe('calendar drag in highlighter mode', () => {
  beforeEach(() => {
    const id = appStore.getState().activeId
    const s = selectActive(appStore.getState())
    appStore.setState({
      schedules: { [id]: { ...s, calendar: { ...DEFAULT_CALENDAR, dayStyle: 'highlighter' } } },
    })
  })

  it('moves a phase by its hit rect', () => {
    const hit = tile('2026-11-04').querySelector('[data-hit][data-phase-id="a"]') as Element
    expect(hit).not.toBeNull()
    down(hit)
    moveTo('2026-11-05')
    up('2026-11-05')
    expect([phases()[0]?.start, phases()[0]?.end]).toEqual(['2026-11-04', '2026-11-07'])
  })

  it('numbers are INK with no halo, bold on phase days only', () => {
    const num = (d: string) => tile(d).querySelector('text') as Element
    const phaseDay = num('2026-11-04')
    expect(phaseDay.getAttribute('fill')).toBe('#1A1A1A')
    expect(phaseDay.getAttribute('stroke')).toBeNull()
    expect(phaseDay.getAttribute('font-weight')).toBe('700')
    const plain = num('2026-11-10')
    expect(plain.getAttribute('fill')).toBe('#1A1A1A')
    expect(plain.getAttribute('stroke')).toBeNull()
    expect(plain.getAttribute('font-weight')).toBe('400')
  })

  it('a non-phase day has exactly one hit rect with no phase id', () => {
    const hits = tile('2026-11-10').querySelectorAll('[data-hit]')
    expect(hits).toHaveLength(1)
    expect(hits[0]?.hasAttribute('data-phase-id')).toBe(false)
  })

  it('a milestone day keeps its diamond and dragging it moves the milestone', () => {
    const m = tile('2026-11-12').querySelector('[data-milestone-id]') as Element
    expect(m.querySelector('path, polygon')).not.toBeNull()
    down(m)
    moveTo('2026-11-13')
    up('2026-11-13')
    expect(selectActive(appStore.getState()).milestones[0]?.date).toBe('2026-11-13')
  })

  it('hovering a phase shows the arrows', () => {
    const hit = tile('2026-11-03').querySelector('[data-hit][data-phase-id="a"]') as Element
    fireEvent.pointerMove(hit, { ...mouse, buttons: 0 })
    expect(arrows().length).toBeGreaterThan(0)
    expect(omit()).toBeGreaterThan(0)
  })
})
