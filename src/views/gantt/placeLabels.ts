import { estimateWidth, truncateToWidth } from '../calendar/textMetrics'

export interface PlacedLabel {
  text: string
  x: number
  anchor: 'start' | 'end'
  line: number
}

const GAP = 6
const OFFSET = 10
const MAX_LINES = 4
const MAX_W = 240

/**
 * Places milestone labels beside their line, on the first lane line where they fit:
 * right of the line, else left, else the next line down. Never leaves [0, chartWidth].
 */
export function placeMilestoneLabels(
  items: { x: number; label: string }[],
  chartWidth: number,
  size: number,
): { placed: PlacedLabel[]; lines: number } {
  const taken: [number, number][][] = Array.from({ length: MAX_LINES }, () => [])
  for (const it of items) {
    // every milestone line is an obstacle, the diamonds additionally on the first line
    for (const l of taken) l.push([it.x - 3, it.x + 3])
    taken[0]?.push([it.x - 9, it.x + 9])
  }
  const free = (line: number, a: number, b: number) =>
    a >= 0 && b <= chartWidth && !(taken[line] ?? []).some(([s, e]) => a < e + GAP && b > s - GAP)

  let lines = 0
  const placed = items.map((it) => {
    const text = truncateToWidth(it.label, MAX_W, size, true)
    const w = estimateWidth(text, size, true)
    for (let line = 0; line < MAX_LINES; line++) {
      const right: [number, number] = [it.x + OFFSET, it.x + OFFSET + w]
      const left: [number, number] = [it.x - OFFSET - w, it.x - OFFSET]
      const side = free(line, ...right) ? 'right' : free(line, ...left) ? 'left' : null
      if (!side) continue
      const box = side === 'right' ? right : left
      taken[line]?.push(box)
      lines = Math.max(lines, line + 1)
      return {
        text,
        x: side === 'right' ? box[0] : box[1],
        anchor: side === 'right' ? ('start' as const) : ('end' as const),
        line,
      }
    }
    // no room anywhere: keep it on the first line, clamped inside the chart
    lines = Math.max(lines, 1)
    const x = Math.max(0, Math.min(it.x + OFFSET, chartWidth - w))
    return { text, x, anchor: 'start' as const, line: 0 }
  })
  return { placed, lines }
}
