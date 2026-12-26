import { NAVY } from './theme'

export const ARROW_R = 9

/**
 * A small badge with a chevron, drawn centred on the edge of a period to show that
 * the edge can be dragged. Interactive preview only: omitted from exports and
 * transparent to the pointer so it never steals a press from the edge under it.
 */
export function ResizeArrow({ cx, cy, dir }: { cx: number; cy: number; dir: 'start' | 'end' }) {
  const s = dir === 'start' ? -1 : 1
  return (
    <g data-export="omit" data-resize-arrow={dir} pointerEvents="none">
      <circle cx={cx} cy={cy} r={ARROW_R} fill="#FFFFFF" stroke={NAVY} strokeWidth={1.5} />
      <path
        d={`M${cx - s * 2} ${cy - 4.5}L${cx + s * 2.5} ${cy}L${cx - s * 2} ${cy + 4.5}`}
        fill="none"
        stroke={NAVY}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  )
}
