import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { addDaysISO, daysBetween } from '../../model/dates'
import type { ISODate, Schedule } from '../../model/types'
import { appStore } from '../../store/store'
import {
  dayAtX,
  type GanttDragState,
  type GanttMode,
  type GanttProposal,
  type GanttTarget,
  isGanttClick,
  proposeGantt,
  zoneAt,
} from './ganttDrag'

/** The parts of the current layout the pointer handlers need. */
export interface DragLayout {
  rangeStart: ISODate
  totalDays: number
  dayWidth: number
}

interface Active {
  state: GanttDragState
  // Sticky: set once the pointer reaches a day other than the origin.
  moved: boolean
  // Sticky: set once a moved drag reaches the last timeline day.
  extra: boolean
  // Set when `extra` turns on: the timeline rescales then, so later days are measured
  // from this pointer x and the (old) last day instead of from the new axis.
  anchorX?: number
  anchorDay?: ISODate
}

interface Hit {
  target: GanttTarget
  mode: GanttMode
}

/** Chart x of a pointer, or null when the screen matrix or the pointer is unusable. */
function chartX(e: PointerEvent<SVGSVGElement>, originX: number): number | null {
  const m = e.currentTarget.getScreenCTM()?.inverse()
  if (!m) return null
  const x = m.a * e.clientX + m.c * e.clientY + m.e - originX
  return Number.isFinite(x) ? x : null
}

function hitAt(el: Element, x: number): Hit | null {
  const ms = el.closest('[data-milestone-id]')
  if (ms)
    return {
      target: { kind: 'milestone', id: ms.getAttribute('data-milestone-id') ?? '' },
      mode: 'move',
    }
  const bar = el.closest('[data-row-id]')
  if (!bar) return null
  const id = bar.getAttribute('data-row-id') ?? ''
  const mode = zoneAt(x, Number(bar.getAttribute('x')), Number(bar.getAttribute('width')))
  if (bar.getAttribute('data-row-kind') === 'task') {
    const phaseId = bar.getAttribute('data-phase-id') ?? ''
    return { target: { kind: 'task', phaseId, id }, mode }
  }
  return { target: { kind: 'phase', id }, mode }
}

function commit(s: Schedule, state: GanttDragState, p: GanttProposal) {
  const store = appStore.getState()
  const { target } = state
  if (p.kind === 'milestone') {
    const m = s.milestones.find((x) => x.id === (target as { id: string }).id)
    if (m && m.date !== p.date) store.updateMilestone(m.id, { date: p.date })
    return
  }
  if (target.kind === 'task') {
    const t = s.phases.find((x) => x.id === target.phaseId)?.tasks.find((x) => x.id === target.id)
    if (t && (t.start !== p.start || t.end !== p.end))
      store.updateTask(target.phaseId, t.id, { start: p.start, end: p.end })
    return
  }
  if (target.kind !== 'phase') return
  const phase = s.phases.find((x) => x.id === target.id)
  if (!phase || (phase.start === p.start && phase.end === p.end)) return
  if (state.mode === 'move') store.shiftPhase(phase.id, daysBetween(phase.start, p.start))
  else store.updatePhase(phase.id, { start: p.start, end: p.end })
}

const CURSORS: Record<GanttMode, string> = {
  'resize-start': 'ew-resize',
  'resize-end': 'ew-resize',
  move: 'grabbing',
}

export interface GanttDrag {
  /** True once the pointer has left its origin day. */
  dragging: boolean
  /** One extra month is drawn once a moved drag reaches the last day. */
  extraMonths: number
  cursor?: string
  /** Bar row under the pointer while no drag runs: the view marks its ends as draggable. */
  hoverRowId?: string
  target: GanttTarget | null
  proposal: GanttProposal | null
  /** The view stores its latest layout here on every render. */
  layoutRef: RefObject<DragLayout | null>
  handlers: {
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => void
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => void
    onPointerUp: (e: PointerEvent<SVGSVGElement>) => void
    onPointerLeave: () => void
    onPointerCancel: () => void
    onLostPointerCapture: () => void
  }
}

/**
 * `originX` is the x of the chart group in viewBox units (the left margin);
 * `labelWidth` the width of the label column inside the chart.
 */
export function useGanttDrag(
  schedule: Schedule,
  enabled: boolean,
  originX: number,
  labelWidth: number,
): GanttDrag {
  const [active, setActive] = useState<Active | null>(null)
  const [hover, setHover] = useState<string | undefined>()
  const [hoverRow, setHoverRow] = useState<string | undefined>()
  const ref = useRef<Active | null>(null)
  const layoutRef = useRef<DragLayout | null>(null)
  const scheduleRef = useRef(schedule)
  scheduleRef.current = schedule

  const dragging = active !== null

  function set(a: Active | null) {
    ref.current = a
    setActive(a)
  }

  useEffect(() => {
    if (!dragging) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      ref.current = null
      setActive(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dragging])

  const ok = (e: PointerEvent) => enabled && e.pointerType !== 'touch'

  function dayFor(e: PointerEvent<SVGSVGElement>, a?: Active | null): ISODate | null {
    const l = layoutRef.current
    const x = chartX(e, originX)
    if (!l || x === null) return null
    if (a?.anchorDay !== undefined && a.anchorX !== undefined) {
      // Two linear pieces keep the pointer inside the chart: the days up to the anchor
      // spread over [labelWidth, anchorX], those after it over [anchorX, chart right edge].
      const at = daysBetween(l.rangeStart, a.anchorDay)
      const lastIdx = l.totalDays - 1
      const right = labelWidth + l.dayWidth * l.totalDays
      let n = at
      if (x < a.anchorX && a.anchorX > labelWidth)
        n = Math.round((at * (x - labelWidth)) / (a.anchorX - labelWidth))
      else if (x > a.anchorX && right > a.anchorX)
        n = at + Math.round(((lastIdx - at) * (x - a.anchorX)) / (right - a.anchorX))
      return addDaysISO(l.rangeStart, Math.min(Math.max(n, 0), lastIdx))
    }
    return dayAtX(x, labelWidth, l.dayWidth, l.rangeStart, l.totalDays)
  }

  const handlers: GanttDrag['handlers'] = {
    onPointerDown(e) {
      if (!ok(e) || e.button !== 0) return
      const x = chartX(e, originX)
      const day = dayFor(e)
      if (x === null || !day) return
      const hit = hitAt(e.target as Element, x)
      if (!hit) return
      e.preventDefault()
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // capture is best-effort: the drag still works while the pointer stays over the page
      }
      set({
        state: { target: hit.target, mode: hit.mode, origin: day, current: day },
        moved: false,
        extra: false,
      })
    },
    onPointerMove(e) {
      if (!ok(e)) return
      const a = ref.current
      if (!a) {
        const x = chartX(e, originX)
        const hit = x === null ? null : hitAt(e.target as Element, x)
        setHover(!hit ? undefined : hit.mode === 'move' ? 'grab' : 'ew-resize')
        setHoverRow(hit && hit.target.kind !== 'milestone' ? hit.target.id : undefined)
        return
      }
      // The button was released outside our reach (e.g. alt-tab): treat as cancel.
      if (e.buttons === 0) return set(null)
      const day = dayFor(e, a)
      if (!day || day === a.state.current) return
      const moved = a.moved || day !== a.state.origin
      const l = layoutRef.current
      const last = l ? addDaysISO(l.rangeStart, l.totalDays - 1) : ''
      const turnsOn = !a.extra && moved && day === last
      set({
        state: { ...a.state, current: day },
        moved,
        extra: a.extra || turnsOn,
        ...(turnsOn ? { anchorX: chartX(e, originX) ?? undefined, anchorDay: day } : {}),
        ...(a.extra ? { anchorX: a.anchorX, anchorDay: a.anchorDay } : {}),
      })
    },
    onPointerUp(e) {
      const a = ref.current
      if (!a || !ok(e)) return
      setHover(undefined)
      setHoverRow(undefined)
      set(null)
      // commit the day the ghost and label showed, not one recomputed on a rescaled axis
      const final = a.state
      if (isGanttClick(final)) return
      const p = proposeGantt(scheduleRef.current, final)
      if (p) commit(scheduleRef.current, final, p)
    },
    onPointerLeave() {
      if (ref.current) return
      setHover(undefined)
      setHoverRow(undefined)
    },
    onPointerCancel() {
      set(null)
    },
    onLostPointerCapture() {
      set(null)
    },
  }

  const proposal = active?.moved ? proposeGantt(schedule, active.state) : null
  return {
    dragging: active?.moved ?? false,
    extraMonths: active?.extra ? 1 : 0,
    cursor: active ? CURSORS[active.state.mode] : hover,
    hoverRowId: active ? undefined : hoverRow,
    target: active?.moved ? active.state.target : null,
    proposal,
    layoutRef,
    handlers,
  }
}
