import { Fragment, type Ref, useId } from 'react'
import { t } from '../../i18n/i18n'
import { textColorFor } from '../../model/palette'
import type { Locale, Schedule } from '../../model/types'
import { Diamond } from '../shared/Diamond'
import { ResizeArrow } from '../shared/ResizeArrow'
import { BORDER, FONT, INK, MARGIN, MUTED, NAVY, TITLE_BAND, W } from '../shared/theme'
import { weekSegments } from './highlighter'
import { type CalendarDay, computeCalendar, type LegendEntry } from './layout'
import {
  LEGEND_LABEL_SIZE,
  LEGEND_RANGE_SIZE,
  LEGEND_TEXT_X,
  legendMetrics,
  truncateToWidth,
} from './textMetrics'
import { useCalendarDrag } from './useCalendarDrag'

const GUTTER = 16
function cardWidth(cols: number): number {
  return (W - 2 * MARGIN - (cols - 1) * GUTTER) / cols
}
// Cards are drawn in the 4-column base geometry, then scaled to fit the chosen columns.
const BASE_COLS = 4
const CARD_W = cardWidth(BASE_COLS)
const HEADER_H = 36
const WEEKDAY_H = 28
const PAD = 8
const GAP = 4
const PITCH_X = (CARD_W - 2 * PAD) / 7
const TILE_W = PITCH_X - GAP
const TILE_H = 30
const PITCH_Y = TILE_H + GAP
// Days with a milestone shift their digits left and down so the corner diamond clears them.
const MILESTONE_SHIFT = 4
const MILESTONE_DROP = 3
const MILESTONE_R = 6
const BAND_OPACITY = 0.45

// A rectangle whose left and/or right ends are fully rounded (radius = h / 2).
function bandPath(x0: number, x1: number, y: number, h: number, rl: boolean, rr: boolean): string {
  const r = h / 2
  const l = rl ? r : 0
  const rt = rr ? r : 0
  return (
    `M${x0 + l} ${y}H${x1 - rt}` +
    (rr ? `A${r} ${r} 0 0 1 ${x1 - rt} ${y + h}` : `V${y + h}`) +
    `H${x0 + l}` +
    (rl ? `A${r} ${r} 0 0 1 ${x0 + l} ${y}` : `V${y}`) +
    'Z'
  )
}

function Tile({
  day,
  x,
  y,
  uid,
  highlight,
  highlighter,
}: {
  day: CalendarDay
  x: number
  y: number
  uid: string
  highlight: boolean
  highlighter: boolean
}) {
  const colors = day.phaseColors
  const clipId = `${uid}-${day.date}`
  const first = colors[0]
  const numColor = colors.some((c) => textColorFor(c) === '#FFFFFF') ? '#FFFFFF' : INK
  const halo = numColor === '#FFFFFF' ? '#1A1A1A' : '#FFFFFF'
  const bandH = TILE_H / Math.max(colors.length, 1)
  const shifted = day.milestones.length > 0
  if (highlighter) {
    const ids = day.phaseIds.length > 0 ? day.phaseIds : [undefined]
    const laneH = TILE_H / ids.length
    return (
      <g data-date={day.date}>
        <text
          x={x + TILE_W / 2 - (shifted ? MILESTONE_SHIFT : 0)}
          y={y + TILE_H / 2 + 4.5 + (shifted ? MILESTONE_DROP : 0)}
          textAnchor="middle"
          pointerEvents="none"
          fontFamily={FONT}
          fontSize={13}
          fontWeight={first ? 700 : 400}
          fill={INK}
        >
          {day.day}
        </text>
        {ids.map((id, i) => (
          <rect
            key={id ?? 'none'}
            data-hit=""
            data-export="omit"
            data-phase-id={id}
            x={x}
            y={y + i * laneH}
            width={TILE_W}
            height={laneH}
            fill="transparent"
          />
        ))}
        {shifted && (
          <g data-milestone-id={day.milestoneIds[0]}>
            <Diamond
              cx={x + TILE_W - MILESTONE_R - 1}
              cy={y + MILESTONE_R + 1}
              r={MILESTONE_R}
              fill="#FFFFFF"
              stroke={NAVY}
            />
          </g>
        )}
        {highlight && (
          <rect
            data-export="omit"
            x={x}
            y={y}
            width={TILE_W}
            height={TILE_H}
            rx={6}
            fill="none"
            stroke={NAVY}
            strokeWidth={2}
            pointerEvents="none"
          />
        )}
      </g>
    )
  }
  return (
    <g data-date={day.date}>
      {first ? (
        <>
          <clipPath id={clipId}>
            <rect x={x} y={y} width={TILE_W} height={TILE_H} rx={6} />
          </clipPath>
          <g clipPath={`url(#${clipId})`}>
            {colors.map((c, i) => (
              <rect
                // biome-ignore lint/suspicious/noArrayIndexKey: stripes are positional, in phase order
                key={i}
                data-fill={c}
                data-phase-id={day.phaseIds[i]}
                x={x}
                y={y + i * bandH}
                width={TILE_W}
                height={bandH}
                fill={c}
              />
            ))}
          </g>
        </>
      ) : (
        <rect
          x={x + 0.5}
          y={y + 0.5}
          width={TILE_W - 1}
          height={TILE_H - 1}
          rx={6}
          fill="#FFFFFF"
          stroke={BORDER}
        />
      )}
      <text
        x={x + TILE_W / 2 - (day.milestones.length > 0 ? MILESTONE_SHIFT : 0)}
        y={y + TILE_H / 2 + 4.5 + (day.milestones.length > 0 ? MILESTONE_DROP : 0)}
        textAnchor="middle"
        pointerEvents="none"
        fontFamily={FONT}
        fontSize={13}
        fontWeight={first ? 700 : 400}
        fill={numColor}
        stroke={first ? halo : undefined}
        strokeWidth={first ? 2.5 : undefined}
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        {day.day}
      </text>
      {day.milestones.length > 0 && (
        <g data-milestone-id={day.milestoneIds[0]}>
          <Diamond
            cx={x + TILE_W - MILESTONE_R - 1}
            cy={y + MILESTONE_R + 1}
            r={MILESTONE_R}
            fill="#FFFFFF"
            stroke={NAVY}
          />
        </g>
      )}
      {highlight && (
        <rect
          data-export="omit"
          x={x}
          y={y}
          width={TILE_W}
          height={TILE_H}
          rx={6}
          fill="none"
          stroke={NAVY}
          strokeWidth={2}
          pointerEvents="none"
        />
      )}
    </g>
  )
}

const LEGEND_W = W - 2 * MARGIN

function Legend({ entries, y, uid }: { entries: LegendEntry[]; y: number; uid: string }) {
  const { items, height: h } = legendMetrics(entries, LEGEND_W)
  return (
    <g data-legend="" id={`${uid}-legend`}>
      <rect
        x={MARGIN + 0.5}
        y={y + 0.5}
        width={LEGEND_W - 1}
        height={h - 1}
        rx={10}
        fill="#F4F7FB"
        stroke="#DBE4F0"
        strokeWidth={1}
      />
      {items.map(({ entry: e, x, y: iy, label, range }, i) => {
        const ex = MARGIN + x
        const ey = y + iy
        return (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: legend entries may repeat
            key={`legend-${i}`}
            data-legend-entry={e.kind}
          >
            {e.kind === 'phase' ? (
              <rect x={ex} y={ey} width={24} height={24} rx={6} fill={e.color} />
            ) : (
              <Diamond cx={ex + 12} cy={ey + 11} r={11} fill={NAVY} />
            )}
            <text
              x={ex + LEGEND_TEXT_X}
              y={ey + 11}
              fontFamily={FONT}
              fontSize={LEGEND_LABEL_SIZE}
              fontWeight={700}
              fill={INK}
            >
              {label}
            </text>
            <text
              x={ex + LEGEND_TEXT_X}
              y={ey + 26}
              fontFamily={FONT}
              fontSize={LEGEND_RANGE_SIZE}
              fill={MUTED}
            >
              {range}
            </text>
          </g>
        )
      })}
    </g>
  )
}

export default function CalendarView({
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
  const uid = `cal${useId().replaceAll(':', '')}`
  const drag = useCalendarDrag(schedule, interactive)
  const layout = computeCalendar(
    schedule,
    locale,
    drag.dragging ? { extraMonths: 1, reach: drag.reach } : {},
  )
  const highlighter = schedule.calendar.dayStyle === 'highlighter'
  const edges = new Map(schedule.phases.map((p) => [p.id, { start: p.start, end: p.end }]))
  const hasTitle = schedule.title.trim() !== ''
  const top = hasTitle ? MARGIN + TITLE_BAND : MARGIN

  const cols = schedule.calendar.monthsPerRow
  const k = cardWidth(cols) / CARD_W
  const cardRows: (typeof layout.months)[] = []
  for (let i = 0; i < layout.months.length; i += cols) {
    cardRows.push(layout.months.slice(i, i + cols))
  }

  let y = top
  const cards = cardRows.flatMap((row) => {
    const maxWeeks = Math.max(...row.map((m) => m.weeks.length))
    const cardH = HEADER_H + WEEKDAY_H + maxWeeks * PITCH_Y + PAD
    const rowY = y
    y += cardH * k + GUTTER
    return row.map((m, c) => ({
      m,
      x: MARGIN + c * (cardWidth(cols) + GUTTER),
      y: rowY,
      h: cardH,
    }))
  })
  const legendY = y
  const hovered = schedule.phases.find((p) => p.id === drag.hoverPhaseId)
  const legendH = legendMetrics(layout.legend, LEGEND_W).height
  const height = Math.ceil(legendH > 0 ? legendY + legendH + MARGIN : y - GUTTER + MARGIN)

  return (
    <svg
      data-testid="calendar-svg"
      role="img"
      aria-label={hasTitle ? schedule.title : t(locale, 'preview.calendar')}
      ref={ref}
      viewBox={`0 0 ${W} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
      className={interactive ? 'calendar-interactive' : undefined}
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
      {cards.map(({ m, x, y: cy, h }) => (
        <g
          key={`${m.year}-${m.month0}`}
          data-month-card=""
          transform={`translate(${x} ${cy})${k === 1 ? '' : ` scale(${k})`}`}
        >
          <rect
            x={0.5}
            y={0.5}
            width={CARD_W - 1}
            height={h - 1}
            rx={8}
            fill="#FFFFFF"
            stroke={BORDER}
          />
          <path
            d={`M0 ${HEADER_H}V8A8 8 0 0 1 8 0H${CARD_W - 8}A8 8 0 0 1 ${CARD_W} 8V${HEADER_H}Z`}
            fill={NAVY}
          />
          <text
            data-month-header=""
            x={CARD_W / 2}
            y={HEADER_H / 2 + 6}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={17}
            fontWeight={700}
            fill="#FFFFFF"
          >
            {m.label}
          </text>
          {layout.weekdays.map((wd, i) => (
            <text
              // biome-ignore lint/suspicious/noArrayIndexKey: weekday labels may repeat; position is the identity
              key={`${i}-${wd}`}
              x={PAD + i * PITCH_X + TILE_W / 2}
              y={HEADER_H + 19}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={12}
              fontWeight={700}
              fill={MUTED}
            >
              {wd}
            </text>
          ))}
          {highlighter &&
            m.weeks.map((week, wi) => {
              const rowY = HEADER_H + WEEKDAY_H + wi * PITCH_Y
              return weekSegments(week, edges).map((sg) => {
                const h = TILE_H / 2 / sg.lanes
                return (
                  <path
                    // biome-ignore lint/suspicious/noArrayIndexKey: week rows are positional
                    key={`band-${wi}-${sg.phaseId}-${sg.from}`}
                    data-band={sg.phaseId}
                    d={bandPath(
                      PAD + sg.from * PITCH_X,
                      PAD + sg.to * PITCH_X + TILE_W,
                      rowY + TILE_H / 4 + sg.lane * h,
                      h,
                      sg.roundStart,
                      sg.roundEnd,
                    )}
                    fill={sg.color}
                    fillOpacity={BAND_OPACITY}
                  />
                )
              })
            })}
          {m.weeks.map((week, wi) =>
            week.map((d, di) =>
              d ? (
                <Tile
                  key={d.date}
                  day={d}
                  x={PAD + di * PITCH_X}
                  y={HEADER_H + WEEKDAY_H + wi * PITCH_Y}
                  uid={uid}
                  highlight={drag.highlight.has(d.date)}
                  highlighter={highlighter}
                />
              ) : null,
            ),
          )}
          {hovered &&
            m.weeks.map((week, wi) =>
              week.map((d, di) => {
                if (!d || (d.date !== hovered.start && d.date !== hovered.end)) return null
                const tx = PAD + di * PITCH_X
                const ty = HEADER_H + WEEKDAY_H + wi * PITCH_Y
                return (
                  <Fragment key={`arrow-${d.date}`}>
                    {d.date === hovered.start && (
                      <ResizeArrow cx={tx} cy={ty + TILE_H / 2} dir="start" />
                    )}
                    {d.date === hovered.end && (
                      <ResizeArrow cx={tx + TILE_W} cy={ty + TILE_H / 2} dir="end" />
                    )}
                  </Fragment>
                )
              }),
            )}
        </g>
      ))}
      {layout.legend.length > 0 && <Legend entries={layout.legend} y={legendY} uid={uid} />}
    </svg>
  )
}
