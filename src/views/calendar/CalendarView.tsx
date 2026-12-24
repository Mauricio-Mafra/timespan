import { type Ref, useId } from 'react'
import { t } from '../../i18n/i18n'
import { textColorFor } from '../../model/palette'
import type { Schedule } from '../../model/types'
import { type CalendarDay, computeCalendar, type LegendEntry } from './layout'

const W = 1123
const MARGIN = 24
const GUTTER = 16
const COLS = 4
const NAVY = '#1B365D'
const MUTED = '#5B6B82'
const BORDER = '#E3E8EF'
const INK = '#1A1A1A'
const CARD_W = (W - 2 * MARGIN - (COLS - 1) * GUTTER) / COLS
const HEADER_H = 36
const WEEKDAY_H = 24
const PAD = 8
const GAP = 4
const PITCH_X = (CARD_W - 2 * PAD) / 7
const TILE_W = PITCH_X - GAP
const TILE_H = 30
const PITCH_Y = TILE_H + GAP
const TITLE_BAND = 40
const LEGEND_ENTRY_H = 44
const LEGEND_PAD = 16

const FONT = 'Inter'

function truncate(text: string, max: number): string {
  const chars = [...text]
  return chars.length <= max ? text : `${chars.slice(0, Math.max(1, max - 1)).join('')}…`
}

function Diamond({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return (
    <path
      data-milestone=""
      d={`M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`}
      fill={fill}
    />
  )
}

function Tile({ day, x, y, uid }: { day: CalendarDay; x: number; y: number; uid: string }) {
  const colors = day.phaseColors
  const clipId = `${uid}-${day.date}`
  const first = colors[0]
  const numColor = first ? textColorFor(first) : INK
  const bandH = TILE_H / Math.max(colors.length, 1)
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
        x={x + TILE_W / 2}
        y={y + TILE_H / 2 + 4}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={12}
        fontWeight={first ? 700 : 400}
        fill={numColor}
      >
        {day.day}
      </text>
      {day.milestones.length > 0 && (
        <Diamond
          cx={x + TILE_W - 7}
          cy={y + 7}
          r={4}
          fill={first && numColor === '#FFFFFF' ? '#FFFFFF' : NAVY}
        />
      )}
    </g>
  )
}

function Legend({ entries, y, uid }: { entries: LegendEntry[]; y: number; uid: string }) {
  const cols = Math.min(Math.max(entries.length, 1), COLS)
  const rows = Math.ceil(entries.length / cols)
  const innerW = W - 2 * MARGIN - 2 * LEGEND_PAD
  const colW = innerW / cols
  const textW = colW - 40
  const labelMax = Math.floor(textW / 7)
  const rangeMax = Math.floor(textW / 6)
  const h = rows * LEGEND_ENTRY_H + 2 * LEGEND_PAD - 8
  return (
    <g data-legend="" id={`${uid}-legend`}>
      <rect
        x={MARGIN + 0.5}
        y={y + 0.5}
        width={W - 2 * MARGIN - 1}
        height={h - 1}
        rx={10}
        fill="#F4F7FB"
        stroke={NAVY}
        strokeWidth={1}
      />
      {entries.map((e, i) => {
        const ex = MARGIN + LEGEND_PAD + (i % cols) * colW
        const ey = y + LEGEND_PAD + Math.floor(i / cols) * LEGEND_ENTRY_H
        return (
          <g key={`${e.kind}-${e.label}-${e.range}`} data-legend-entry={e.kind}>
            {e.kind === 'phase' ? (
              <rect x={ex} y={ey} width={28} height={28} rx={7} fill={e.color} />
            ) : (
              <Diamond cx={ex + 14} cy={ey + 14} r={10} fill={NAVY} />
            )}
            <text
              x={ex + 40}
              y={ey + 12}
              fontFamily={FONT}
              fontSize={12}
              fontWeight={700}
              fill={INK}
            >
              {truncate(e.label, labelMax)}
            </text>
            <text x={ex + 40} y={ey + 28} fontFamily={FONT} fontSize={11} fill={MUTED}>
              {truncate(e.range, rangeMax)}
            </text>
          </g>
        )
      })}
    </g>
  )
}

export default function CalendarView({
  schedule,
  ref,
}: {
  schedule: Schedule
  ref?: Ref<SVGSVGElement>
}) {
  const uid = `cal${useId().replaceAll(':', '')}`
  const layout = computeCalendar(schedule)
  const hasTitle = schedule.title.trim() !== ''
  const top = hasTitle ? MARGIN + TITLE_BAND : MARGIN

  const cardRows: (typeof layout.months)[] = []
  for (let i = 0; i < layout.months.length; i += COLS) {
    cardRows.push(layout.months.slice(i, i + COLS))
  }

  let y = top
  const cards = cardRows.flatMap((row) => {
    const maxWeeks = Math.max(...row.map((m) => m.weeks.length))
    const cardH = HEADER_H + WEEKDAY_H + maxWeeks * PITCH_Y + PAD
    const rowY = y
    y += cardH + GUTTER
    return row.map((m, c) => ({ m, x: MARGIN + c * (CARD_W + GUTTER), y: rowY, h: cardH }))
  })
  const legendY = y
  const legendCols = Math.min(Math.max(layout.legend.length, 1), COLS)
  const legendH =
    layout.legend.length === 0
      ? 0
      : Math.ceil(layout.legend.length / legendCols) * LEGEND_ENTRY_H + 2 * LEGEND_PAD - 8
  const height = Math.ceil(legendH > 0 ? legendY + legendH + MARGIN : y - GUTTER + MARGIN)

  return (
    <svg
      data-testid="calendar-svg"
      role="img"
      aria-label={hasTitle ? schedule.title : t(schedule.locale, 'preview.calendar')}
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
          {truncate(schedule.title, 70)}
        </text>
      )}
      {cards.map(({ m, x, y: cy, h }) => (
        <g key={`${m.year}-${m.month0}`}>
          <rect
            x={x + 0.5}
            y={cy + 0.5}
            width={CARD_W - 1}
            height={h - 1}
            rx={8}
            fill="#FFFFFF"
            stroke={BORDER}
          />
          <path
            d={`M${x} ${cy + HEADER_H}V${cy + 8}A8 8 0 0 1 ${x + 8} ${cy}H${x + CARD_W - 8}A8 8 0 0 1 ${x + CARD_W} ${cy + 8}V${cy + HEADER_H}Z`}
            fill={NAVY}
          />
          <text
            data-month-header=""
            x={x + CARD_W / 2}
            y={cy + HEADER_H / 2 + 5}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={15}
            fontWeight={700}
            fill="#FFFFFF"
          >
            {m.label}
          </text>
          {layout.weekdays.map((wd, i) => (
            <text
              // biome-ignore lint/suspicious/noArrayIndexKey: weekday labels may repeat; position is the identity
              key={`${i}-${wd}`}
              x={x + PAD + i * PITCH_X + TILE_W / 2}
              y={cy + HEADER_H + 16}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={10}
              fontWeight={700}
              fill={MUTED}
            >
              {wd}
            </text>
          ))}
          {m.weeks.map((week, wi) =>
            week.map((d, di) =>
              d ? (
                <Tile
                  key={d.date}
                  day={d}
                  x={x + PAD + di * PITCH_X}
                  y={cy + HEADER_H + WEEKDAY_H + wi * PITCH_Y}
                  uid={uid}
                />
              ) : null,
            ),
          )}
        </g>
      ))}
      {layout.legend.length > 0 && <Legend entries={layout.legend} y={legendY} uid={uid} />}
    </svg>
  )
}
