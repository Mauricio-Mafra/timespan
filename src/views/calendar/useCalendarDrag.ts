import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { daysBetween, eachDay } from '../../model/dates'
import type { ISODate, Schedule } from '../../model/types'
import { appStore } from '../../store/store'
import { beginDrag, type DragState, isClick, type Proposal, propose } from './drag'

interface Active {
  state: DragState
  // Sticky: set once the pointer reaches a day other than the origin.
  moved: boolean
}

function dayAt(x: number, y: number): ISODate | null {
  const el = document.elementFromPoint(x, y)
  return (el?.closest('[data-date]')?.getAttribute('data-date') as ISODate | null) ?? null
}

function commit(s: Schedule, state: DragState, p: Proposal) {
  const store = appStore.getState()
  if (p.kind === 'milestone') {
    const m = s.milestones.find((x) => x.id === state.milestoneId)
    if (m && m.date !== p.date) store.updateMilestone(m.id, { date: p.date })
    return
  }
  if (state.mode === 'create') {
    const id = store.addPhase({ start: p.start, end: p.end })
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLInputElement>(`[data-phase-row="${id}"] input[type="text"]`)
        ?.focus(),
    )
    return
  }
  const phase = s.phases.find((x) => x.id === state.phaseId)
  if (!phase || (phase.start === p.start && phase.end === p.end)) return
  if (state.mode === 'move') store.shiftPhase(phase.id, daysBetween(phase.start, p.start))
  else store.updatePhase(phase.id, { start: p.start, end: p.end })
}

export interface CalendarDrag {
  dragging: boolean
  // Latest date the live proposal covers, so the calendar can keep growing under the drag.
  reach?: ISODate
  cursor?: string
  // Phase under the pointer while no drag runs: the view marks its ends as draggable.
  hoverPhaseId?: string
  highlight: ReadonlySet<ISODate>
  handlers: {
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => void
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => void
    onPointerUp: (e: PointerEvent<SVGSVGElement>) => void
    onPointerLeave: () => void
    onPointerCancel: () => void
    onLostPointerCapture: () => void
  }
}

const CURSORS = {
  create: 'copy',
  'resize-start': 'ew-resize',
  'resize-end': 'ew-resize',
  'resize-single': 'ew-resize',
  move: 'grabbing',
  milestone: 'grabbing',
} as const

export function useCalendarDrag(schedule: Schedule, enabled: boolean): CalendarDrag {
  const [active, setActive] = useState<Active | null>(null)
  const [hover, setHover] = useState<string | undefined>()
  const ref = useRef<Active | null>(null)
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

  const handlers: CalendarDrag['handlers'] = {
    onPointerDown(e) {
      if (!ok(e) || e.button !== 0) return
      const target = e.target as Element
      const date = target.closest('[data-date]')?.getAttribute('data-date') as ISODate | null
      if (!date) return
      e.preventDefault()
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // capture is best-effort: the drag still works while the pointer stays over the page
      }
      set({
        state: beginDrag(scheduleRef.current, {
          date,
          phaseId: target.closest('[data-phase-id]')?.getAttribute('data-phase-id') ?? undefined,
          milestoneId:
            target.closest('[data-milestone-id]')?.getAttribute('data-milestone-id') ?? undefined,
        }),
        moved: false,
      })
    },
    onPointerMove(e) {
      const a = ref.current
      if (!ok(e)) return
      if (!a) {
        const id = (e.target as Element).closest('[data-phase-id]')?.getAttribute('data-phase-id')
        setHover(id ?? undefined)
        return
      }
      // The button was released outside our reach (e.g. alt-tab): treat as cancel.
      if (e.buttons === 0) return set(null)
      const date = dayAt(e.clientX, e.clientY)
      if (date && date !== a.state.current)
        set({ state: { ...a.state, current: date }, moved: a.moved || date !== a.state.origin })
    },
    onPointerUp(e) {
      const a = ref.current
      if (!a || !ok(e)) return
      const date = dayAt(e.clientX, e.clientY)
      set(null)
      const final = date ? { ...a.state, current: date } : a.state
      if (isClick(final)) return
      if (!date && final.mode === 'create') return
      const p = propose(scheduleRef.current, final)
      if (p) commit(scheduleRef.current, final, p)
    },
    onPointerLeave() {
      if (!ref.current) setHover(undefined)
    },
    onPointerCancel() {
      set(null)
    },
    onLostPointerCapture() {
      set(null)
    },
  }

  const proposal = active ? propose(schedule, active.state) : null
  const highlight = new Set<ISODate>(
    proposal
      ? proposal.kind === 'milestone'
        ? [proposal.date]
        : eachDay(proposal.start, proposal.end)
      : [],
  )
  return {
    dragging: active?.moved ?? false,
    reach: proposal ? (proposal.kind === 'milestone' ? proposal.date : proposal.end) : undefined,
    cursor: active ? CURSORS[active.state.mode] : undefined,
    hoverPhaseId: active ? undefined : hover,
    highlight,
    handlers,
  }
}
