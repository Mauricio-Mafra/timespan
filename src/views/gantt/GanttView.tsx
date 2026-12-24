import type { Ref } from 'react'
import { formatRange, t } from '../../i18n/i18n'
import type { Schedule } from '../../model/types'
import { truncateToWidth } from '../calendar/textMetrics'
import { Diamond } from '../shared/Diamond'
import { FONT, INK, MARGIN, MUTED, NAVY, TITLE_BAND, W } from '../shared/theme'
import { computeGantt } from './layout'

const CHART_W = W - 2 * MARGIN
const LABEL_W = 260
const ROW_H = 28
const AXIS_H = 48
const PAD = 8
const INDENT = 16
const MONTH_SIZE = 12
const MILESTONE_SIZE = 11
const STRIPE = '#F8FAFC'
const HEADER_BG = '#F4F7FB'
const WEEK_LINE = '#EEF2F7'
const MONTH_LINE = '#DBE4F0'

/** Mix a #RRGGBB color with white; `amount` is the share of white (0..1). */
function tint(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = Number.parseInt(m[1] as string, 16)
  const mix = (c: number) => Math.round(c * (1 - amount) + 255 * amount)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix)
  return `#${[r, g, b].map((c) => (c as number).toString(16).padStart(2, '0')).join('')}`
}

export default function GanttView({
  schedule,
  ref,
}: {
  schedule: Schedule
  ref?: Ref<SVGSVGElement>
}) {
  const g = computeGantt(schedule, {
    width: CHART_W,
    labelWidth: LABEL_W,
    rowHeight: ROW_H,
    axisHeight: AXIS_H,
  })
  const hasTitle = schedule.title.trim() !== ''
  const top = hasTitle ? MARGIN + TITLE_BAND : MARGIN
  const height = Math.ceil(top + g.height + MARGIN)
  const locale = schedule.locale

  const ranges = new Map<string, string>()
  for (const p of schedule.phases) {
    ranges.set(p.id, formatRange(p.start, p.end, locale))
    for (const tk of p.tasks) ranges.set(tk.id, formatRange(tk.start, tk.end, locale))
  }

  const majors = g.ticks.filter((tk) => tk.major)
  const bottom = g.height

  return (
    <svg
      data-testid="gantt-svg"
      role="img"
      aria-label={hasTitle ? schedule.title : t(locale, 'preview.gantt')}
      ref={ref}
      viewBox={`0 0 ${W} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x={0} y={0} width={W} height={height} fill="#FFFFFF" />
      {hasTitle && (
        <text
          x={MARGIN}
          y={MARGIN + 22}
          fontFamily={FONT}
          fontSize={22}
          fontWeight={700}
          fill={NAVY}
        >
          {truncateToWidth(schedule.title, W - 2 * MARGIN, 22, true)}
        </text>
      )}
      <g transform={`translate(${MARGIN} ${top})`}>
        <rect x={0} y={0} width={LABEL_W} height={AXIS_H} fill={HEADER_BG} />
        <rect x={LABEL_W} y={0} width={CHART_W - LABEL_W} height={AXIS_H} fill={NAVY} />
        {g.rows.map((r, i) =>
          i % 2 === 0 ? (
            <rect
              key={`stripe-${r.id}`}
              x={0}
              y={r.y}
              width={CHART_W}
              height={ROW_H}
              fill={STRIPE}
            />
          ) : null,
        )}
        {g.ticks.map((tk) => (
          <line
            key={`grid-${tk.x}-${tk.major}`}
            x1={tk.x}
            x2={tk.x}
            y1={AXIS_H}
            y2={bottom}
            stroke={tk.major ? MONTH_LINE : WEEK_LINE}
            strokeWidth={1}
          />
        ))}
        {majors.map((tk, i) => {
          const next = majors[i + 1]?.x ?? CHART_W
          return (
            <text
              key={`month-${tk.x}`}
              data-month-label=""
              x={tk.x + 4}
              y={19}
              fontFamily={FONT}
              fontSize={MONTH_SIZE}
              fontWeight={700}
              fill="#FFFFFF"
            >
              {truncateToWidth(tk.label, next - tk.x - 8, MONTH_SIZE, true)}
            </text>
          )
        })}
        {g.rows.map((r) => {
          const isPhase = r.kind === 'phase'
          const lx = isPhase ? PAD : PAD + INDENT
          const size = isPhase ? 13 : 12
          const barH = ROW_H * (isPhase ? 0.6 : 0.45)
          return (
            <g key={r.id}>
              <text
                data-label-for={r.id}
                x={lx}
                y={r.y + ROW_H / 2 + 4.5}
                fontFamily={FONT}
                fontSize={size}
                fontWeight={isPhase ? 700 : 400}
                fill={isPhase ? INK : MUTED}
              >
                {truncateToWidth(r.label, LABEL_W - lx - PAD, size, isPhase)}
              </text>
              <rect
                data-row-id={r.id}
                x={r.x}
                y={r.y + (ROW_H - barH) / 2}
                width={r.width}
                height={barH}
                rx={isPhase ? 5 : 4}
                fill={isPhase ? r.color : tint(r.color, 0.45)}
              >
                <title>{ranges.get(r.id) ?? ''}</title>
              </rect>
            </g>
          )
        })}
        {g.milestones.map((m, i) => {
          const prev = g.milestones[i - 1]
          const next = g.milestones[i + 1]
          const fitsRight = m.x + 12 + 60 <= CHART_W
          const anchorEnd = !fitsRight
          const room = anchorEnd
            ? m.x - 12 - Math.max(prev?.x ?? LABEL_W, LABEL_W)
            : Math.min(next?.x ?? CHART_W, CHART_W) - m.x - 12
          return (
            <g key={`${m.date}-${m.label}-${m.x}`}>
              <line
                data-milestone-line=""
                x1={m.x}
                x2={m.x}
                y1={AXIS_H}
                y2={bottom}
                stroke={NAVY}
                strokeOpacity={0.6}
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <text
                data-milestone-label=""
                x={anchorEnd ? m.x - 12 : m.x + 12}
                y={AXIS_H - 10}
                textAnchor={anchorEnd ? 'end' : 'start'}
                fontFamily={FONT}
                fontSize={MILESTONE_SIZE}
                fontWeight={400}
                fill="#FFFFFF"
              >
                {truncateToWidth(m.label, Math.max(room, 24), MILESTONE_SIZE, false)}
              </text>
              <Diamond cx={m.x} cy={AXIS_H} r={7} fill="#FFFFFF" stroke={NAVY} />
            </g>
          )
        })}
      </g>
    </svg>
  )
}
