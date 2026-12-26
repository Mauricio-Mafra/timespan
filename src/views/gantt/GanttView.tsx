import { type Ref, useLayoutEffect } from 'react'
import { formatDay, formatRange, t } from '../../i18n/i18n'
import { daysBetween } from '../../model/dates'
import type { Locale, Schedule } from '../../model/types'
import { estimateWidth, truncateToWidth } from '../calendar/textMetrics'
import { shade, tint } from '../shared/color'
import { Diamond } from '../shared/Diamond'
import { ResizeArrow } from '../shared/ResizeArrow'
import { FONT, INK, MARGIN, NAVY, TITLE_BAND, W } from '../shared/theme'
import { computeGantt } from './layout'
import { placeMilestoneLabels } from './placeLabels'
import { useGanttDrag } from './useGanttDrag'

const CHART_W = W - 2 * MARGIN
const LABEL_W = 260
const ROW_H = 32
const MONTH_ROW_H = 28
const WEEK_ROW_H = 20
const AXIS_H = MONTH_ROW_H + WEEK_ROW_H
const WEEK_SIZE = 11
const WEEK_SIZE_SMALL = 9
const LANE_LINE_H = 20
const PAD = 8
const INDENT = 16
const MONTH_SIZE = 13
const MILESTONE_SIZE = 11
const TASK_INK = '#4A5A70'
const WEEK_STRIPE = '#F1F5FA'
const WEEK_ROW_BG = '#E4EBF5'
const HEAD_WEEK_SEP = '#C9D5E6'
const HEAD_WEEK_SEP_MONTH = '#9FB3CF'
const LANE_BG = '#F4F7FB'
const WEEK_LINE = '#EEF2F7'
const MONTH_LINE = '#DBE4F0'
const GHOST_LABEL_SIZE = 12

export default function GanttView({
  schedule,
  locale,
  interactive = false,
  ref,
}: {
  schedule: Schedule
  locale: Locale
  interactive?: boolean
  ref?: Ref<SVGSVGElement>
}) {
  const drag = useGanttDrag(schedule, interactive, MARGIN, LABEL_W)
  const opts = {
    width: CHART_W,
    labelWidth: LABEL_W,
    rowHeight: ROW_H,
    extraMonths: drag.extraMonths,
  }
  // x positions do not depend on the axis height, so lay out once to place the labels
  const { milestones } = computeGantt(schedule, locale, { ...opts, axisHeight: AXIS_H })
  const { placed, lines } = placeMilestoneLabels(milestones, CHART_W, MILESTONE_SIZE)
  const laneH = lines * LANE_LINE_H + (lines > 0 ? 4 : 0)
  const bodyTop = AXIS_H + laneH
  const g = computeGantt(schedule, locale, { ...opts, axisHeight: bodyTop })
  useLayoutEffect(() => {
    drag.layoutRef.current = g
  })

  const hasTitle = schedule.title.trim() !== ''
  const top = hasTitle ? MARGIN + TITLE_BAND : MARGIN
  const height = Math.ceil(top + g.height + MARGIN)

  // rows are phases then their tasks, so ranges line up with g.rows by index
  const ranges = schedule.phases.flatMap((p) => [
    formatRange(p.start, p.end, locale),
    ...p.tasks.map((tk) => formatRange(tk.start, tk.end, locale)),
  ])

  const projectWeeks = schedule.gantt.weekLabels === 'project'
  const weekPrefix = t(locale, 'gantt.weekPrefix')
  // one (prefix, size) for every label, widest first: the widest label must fit the (equal) week width
  const weekW = g.weeks[0]?.width ?? 0
  const fits = (text: string, sz: number) => estimateWidth(text, sz, true) + 4 <= weekW
  const weekChoice: { prefix: string; size: number } | null = projectWeeks
    ? ([WEEK_SIZE, WEEK_SIZE_SMALL]
        .filter((sz) => fits(String(g.weeks.length), sz))
        .map((size) => ({ prefix: '', size }))[0] ?? null)
    : ([
        { prefix: weekPrefix, size: WEEK_SIZE },
        { prefix: weekPrefix, size: WEEK_SIZE_SMALL },
        { prefix: '', size: WEEK_SIZE },
        { prefix: '', size: WEEK_SIZE_SMALL },
      ].find((c) => fits(`${c.prefix}5`, c.size)) ?? null)
  const bottom = g.height
  const hoverBar = drag.hoverRowId ? g.rows.find((r) => r.id === drag.hoverRowId) : undefined
  const ghost = drag.dragging && drag.proposal ? ghostOf(drag.target, drag.proposal) : null

  function ghostOf(
    target: typeof drag.target,
    proposal: NonNullable<typeof drag.proposal>,
  ): { x: number; w: number; y: number; h: number; label: string; milestone: boolean } | null {
    const xOf = (d: string) => LABEL_W + daysBetween(g.rangeStart, d) * g.dayWidth
    if (proposal.kind === 'milestone') {
      return {
        x: xOf(proposal.date) + g.dayWidth / 2,
        w: 0,
        y: AXIS_H,
        h: bottom - AXIS_H,
        label: formatDay(proposal.date, locale, true),
        milestone: true,
      }
    }
    const i = g.rows.findIndex((r) => r.id === target?.id)
    const r = g.rows[i]
    if (!r) return null
    const barH = ROW_H * (r.kind === 'phase' ? 0.6 : 0.45)
    return {
      x: xOf(proposal.start),
      w: (daysBetween(proposal.start, proposal.end) + 1) * g.dayWidth,
      y: r.y + (ROW_H - barH) / 2,
      h: barH,
      label: formatRange(proposal.start, proposal.end, locale),
      milestone: false,
    }
  }

  return (
    <svg
      data-testid="gantt-svg"
      role="img"
      aria-label={hasTitle ? schedule.title : t(locale, 'preview.gantt')}
      ref={ref}
      viewBox={`0 0 ${W} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
      className={interactive ? 'gantt-interactive' : undefined}
      style={drag.cursor ? { cursor: drag.cursor } : undefined}
      {...(interactive ? drag.handlers : {})}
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
        <rect x={0} y={0} width={CHART_W} height={MONTH_ROW_H} fill={NAVY} />
        <rect x={0} y={MONTH_ROW_H} width={CHART_W} height={WEEK_ROW_H} fill={WEEK_ROW_BG} />
        {laneH > 0 && <rect x={0} y={AXIS_H} width={CHART_W} height={laneH} fill={LANE_BG} />}
        <text
          data-label-header=""
          x={PAD}
          y={MONTH_ROW_H / 2 + 4.5}
          fontFamily={FONT}
          fontSize={13}
          fontWeight={700}
          fill="#FFFFFF"
        >
          {truncateToWidth(t(locale, 'gantt.labelHeader'), LABEL_W - 2 * PAD, 13, true)}
        </text>
        {projectWeeks && (
          <text
            data-week-header=""
            x={PAD}
            y={MONTH_ROW_H + WEEK_ROW_H / 2 + 4}
            fontFamily={FONT}
            fontSize={WEEK_SIZE}
            fontWeight={700}
            fill={NAVY}
          >
            {truncateToWidth(t(locale, 'gantt.week'), LABEL_W - 2 * PAD, WEEK_SIZE, true)}
          </text>
        )}
        {g.weeks.map((w) =>
          w.index % 2 === 0 ? (
            <rect
              key={`stripe-${w.start}`}
              data-week-stripe=""
              x={w.x}
              y={AXIS_H}
              width={w.width}
              height={bottom - AXIS_H}
              fill={WEEK_STRIPE}
            />
          ) : null,
        )}
        {g.weeks.map((w) => (
          <line
            key={`grid-${w.start}`}
            x1={w.x}
            x2={w.x}
            y1={AXIS_H}
            y2={bottom}
            stroke={w.monthStart ? MONTH_LINE : WEEK_LINE}
            strokeWidth={w.monthStart ? 1.5 : 1}
          />
        ))}
        {g.weeks.map((w) =>
          w.monthStart ? null : (
            <line
              key={`wsep-${w.start}`}
              x1={w.x}
              x2={w.x}
              y1={MONTH_ROW_H}
              y2={AXIS_H}
              stroke={HEAD_WEEK_SEP}
            />
          ),
        )}
        <line
          x1={LABEL_W}
          x2={LABEL_W}
          y1={MONTH_ROW_H}
          y2={AXIS_H}
          stroke={HEAD_WEEK_SEP_MONTH}
          strokeWidth={1}
        />
        {g.months.map((m, i) => (
          <g key={`month-${m.x}`}>
            {i > 0 && (
              <>
                <line
                  x1={m.x}
                  x2={m.x}
                  y1={0}
                  y2={MONTH_ROW_H}
                  stroke="#FFFFFF"
                  strokeOpacity={0.33}
                  strokeWidth={1}
                />
                <line
                  x1={m.x}
                  x2={m.x}
                  y1={MONTH_ROW_H}
                  y2={AXIS_H}
                  stroke={HEAD_WEEK_SEP_MONTH}
                  strokeWidth={1}
                />
              </>
            )}
            <text
              data-month-label=""
              x={m.x + m.width / 2}
              y={MONTH_ROW_H / 2 + 4.5}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={MONTH_SIZE}
              fontWeight={700}
              fill="#FFFFFF"
            >
              {truncateToWidth(
                estimateWidth(m.label, MONTH_SIZE, true) + 8 <= m.width ? m.label : m.short,
                m.width - 8,
                MONTH_SIZE,
                true,
              )}
            </text>
          </g>
        ))}
        {weekChoice !== null &&
          g.weeks.map((w) => (
            <text
              key={`wlabel-${w.start}`}
              data-week-label=""
              x={w.x + w.width / 2}
              y={MONTH_ROW_H + WEEK_ROW_H / 2 + 4}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={weekChoice.size}
              fontWeight={700}
              fill={NAVY}
            >
              {projectWeeks ? `${w.index}` : `${weekChoice.prefix}${w.inMonth}`}
            </text>
          ))}
        {g.rows.map((r, i) => {
          const isPhase = r.kind === 'phase'
          const lx = isPhase ? PAD : PAD + INDENT
          const size = isPhase ? 13 : 12
          const barH = ROW_H * (isPhase ? 0.6 : 0.45)
          const shown = truncateToWidth(r.label, LABEL_W - lx - PAD, size, isPhase)
          return (
            <g key={`row-${r.kind}-${r.id}-${r.y}`}>
              <text
                data-label-for={r.id}
                x={lx}
                y={r.y + ROW_H / 2 + 4.5}
                fontFamily={FONT}
                fontSize={size}
                fontWeight={isPhase ? 700 : 400}
                fill={isPhase ? INK : TASK_INK}
              >
                {shown !== r.label && <title>{r.label}</title>}
                {shown}
              </text>
              <rect
                data-row-id={r.id}
                data-row-kind={r.kind}
                data-phase-id={r.phaseId}
                x={r.x}
                y={r.y + (ROW_H - barH) / 2}
                width={r.width}
                height={barH}
                rx={isPhase ? 5 : 4}
                fill={isPhase ? r.color : tint(r.color, 0.35)}
                stroke={shade(r.color, 0.25)}
                strokeWidth={1}
              >
                <title>{ranges[i] ?? ''}</title>
              </rect>
            </g>
          )
        })}
        {g.milestones.map((m, i) => {
          const p = placed[i]
          return (
            <g
              data-milestone-id={m.id}
              // biome-ignore lint/suspicious/noArrayIndexKey: milestones may share date and label
              key={`ms-${i}`}
            >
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
              {interactive && (
                <line
                  data-hit=""
                  data-export="omit"
                  x1={m.x}
                  x2={m.x}
                  y1={AXIS_H}
                  y2={bottom}
                  stroke="transparent"
                  strokeWidth={8}
                />
              )}
              {p && (
                <text
                  data-milestone-label=""
                  x={p.x}
                  y={AXIS_H + 4 + p.line * LANE_LINE_H + 12}
                  textAnchor={p.anchor}
                  fontFamily={FONT}
                  fontSize={MILESTONE_SIZE}
                  fontWeight={700}
                  fill={NAVY}
                >
                  {p.text}
                </text>
              )}
              <Diamond cx={m.x} cy={AXIS_H} r={7} fill="#FFFFFF" stroke={NAVY} title={m.label} />
            </g>
          )
        })}
        {hoverBar && (
          <>
            <ResizeArrow cx={hoverBar.x} cy={hoverBar.y + ROW_H / 2} dir="start" />
            <ResizeArrow cx={hoverBar.x + hoverBar.width} cy={hoverBar.y + ROW_H / 2} dir="end" />
          </>
        )}
        {ghost && <GhostMark ghost={ghost} />}
      </g>
    </svg>
  )
}

interface Ghost {
  x: number
  w: number
  y: number
  h: number
  label: string
  milestone: boolean
}

function GhostMark({ ghost }: { ghost: Ghost }) {
  const textW = estimateWidth(ghost.label, GHOST_LABEL_SIZE, true)
  const centre = ghost.milestone ? ghost.x : ghost.x + ghost.w / 2
  // keep the label inside the chart while it follows the ghost
  const lx = Math.min(Math.max(centre - textW / 2, 2), CHART_W - textW - 2)
  const ly = Math.max(ghost.y - 5, GHOST_LABEL_SIZE + 2)
  return (
    <g>
      {ghost.milestone ? (
        <line
          data-ghost=""
          data-export="omit"
          pointerEvents="none"
          x1={ghost.x}
          x2={ghost.x}
          y1={ghost.y}
          y2={ghost.y + ghost.h}
          stroke={NAVY}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      ) : (
        <rect
          data-ghost=""
          data-export="omit"
          pointerEvents="none"
          x={ghost.x}
          y={ghost.y}
          width={ghost.w}
          height={ghost.h}
          rx={4}
          fill="none"
          stroke={NAVY}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      )}
      <rect
        x={lx - 3}
        y={ly - GHOST_LABEL_SIZE}
        width={textW + 6}
        height={GHOST_LABEL_SIZE + 5}
        rx={3}
        data-export="omit"
        pointerEvents="none"
        fill="#FFFFFF"
        fillOpacity={0.92}
      />
      <text
        data-ghost-label=""
        data-export="omit"
        pointerEvents="none"
        x={lx}
        y={ly}
        fontFamily={FONT}
        fontSize={GHOST_LABEL_SIZE}
        fontWeight={700}
        fill={NAVY}
      >
        {ghost.label}
      </text>
    </g>
  )
}
