import type { ISODate } from '../../model/types'
import type { CalendarDay } from './layout'

export interface Segment {
  phaseId: string
  color: string
  from: number // inclusive column 0-6
  to: number // inclusive column 0-6
  lane: number
  lanes: number
  roundStart: boolean
  roundEnd: boolean
}

type Edges = ReadonlyMap<string, { start: ISODate; end: ISODate }>

/** Merge a week's days into highlighter bands: one run per phase while its set of overlapping phases stays the same. */
export function weekSegments(week: (CalendarDay | null)[], edges: Edges): Segment[] {
  const out: Segment[] = []
  const open = new Map<string, Segment>()
  const key = (d: CalendarDay) => d.phaseIds.join('|')
  week.forEach((day, col) => {
    const prev = col > 0 ? week[col - 1] : null
    const continues = day !== null && prev != null && key(prev) === key(day)
    for (const [id, seg] of open) {
      if (!continues || !day?.phaseIds.includes(id)) open.delete(id)
      else seg.to = col
    }
    if (!day || continues) return
    day.phaseIds.forEach((id, lane) => {
      const e = edges.get(id)
      const seg: Segment = {
        phaseId: id,
        color: day.phaseColors[lane] ?? '#000000',
        from: col,
        to: col,
        lane,
        lanes: day.phaseIds.length,
        roundStart: e?.start === day.date,
        roundEnd: false,
      }
      open.set(id, seg)
      out.push(seg)
    })
  })
  for (const seg of out) {
    const last = week[seg.to]
    seg.roundEnd = last != null && edges.get(seg.phaseId)?.end === last.date
  }
  return out
}
