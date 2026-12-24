import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { eachDay } from '../../model/dates'
import type { ISODate, Schedule } from '../../model/types'
import { appStore } from '../../store/store'
import { beginDrag, type DragState, isClick, type Proposal, propose } from './drag'

interface Active {
  state: DragState
  outside: boolean
}

function dayAt(x: number, y: number): ISODate | null {
  const el = document.elementFromPoint(x, y)
  return (el?.closest('[data-date]')?.getAttribute('data-date') as ISODate | null) ?? null
}

function commit(s: Schedule, a: Active, p: Proposal) {
  const store = appStore.getState()
  if (p.kind === 'milestone') {
    const m = s.milestones.find((x) => x.id === a.state.milestoneId)
    if (m && m.date !== p.date) store.updateMilestone(m.id, { date: p.date })
    return
  }
  if (a.state.mode === 'create') {
    const id = store.addPhase({ start: p.start, end: p.end })
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLInputElement>(`[data-phase-row="${id}"] input[type="text"]`)
        ?.focus(),
    )
    return
  }
  const phase = s.phases.find((x) => x.id === a.state.phaseId)
  if (phase && (phase.start !== p.start || phase.end !== p.end)) {
    store.updatePhase(phase.id, { start: p.start, end: p.end })
  }
}

export interface CalendarDrag {
  dragging: boolean
  cursor?: string
  highlight: ReadonlySet<ISODate>
  handlers: {
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => void
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => void
    onPointerUp: (e: PointerEvent<SVGSVGElement>) => void
    onPointerCancel: () => void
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
        outside: false,
      })
    },
    onPointerMove(e) {
      const a = ref.current
      if (!a || !ok(e)) return
      const date = dayAt(e.clientX, e.clientY)
      if (date) set({ state: { ...a.state, current: date }, outside: false })
      else if (!a.outside) set({ ...a, outside: true })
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
      if (p) commit(scheduleRef.current, { state: final, outside: !date }, p)
    },
    onPointerCancel() {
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
    dragging,
    cursor: active ? CURSORS[active.state.mode] : undefined,
    highlight,
    handlers,
  }
}
