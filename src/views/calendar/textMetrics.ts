import type { LegendEntry } from './layout'

/**
 * Conservative per-glyph width estimate (em) for Inter, regular. Bold adds ~7%.
 * Roughly 0.58em on average; spaces and narrow glyphs are smaller, wide ones larger.
 * SVG has no text measurement or auto-ellipsis.
 */
const NARROW = new Set("iljtfrI.,:;'|!()[]–-".split(''))
const WIDE = new Set('mwMW@'.split(''))
function glyphEm(c: string): number {
  if (c === ' ') return 0.3
  if (NARROW.has(c)) return 0.34
  if (WIDE.has(c)) return 0.88
  if (c >= '0' && c <= '9') return 0.6
  if (c >= 'A' && c <= 'Z') return 0.68
  return 0.58
}
const BOLD_FACTOR = 1.07

export function estimateWidth(text: string, fontSize: number, bold: boolean): number {
  let em = 0
  for (const c of text) em += glyphEm(c)
  return em * fontSize * (bold ? BOLD_FACTOR : 1)
}

export function truncateToWidth(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold: boolean,
): string {
  if (estimateWidth(text, fontSize, bold) <= maxWidth) return text
  const chars = [...text]
  let n = chars.length
  while (
    n > 1 &&
    estimateWidth(`${chars.slice(0, n).join('').trimEnd()}…`, fontSize, bold) > maxWidth
  )
    n -= 1
  return `${chars.slice(0, n).join('').trimEnd()}…`
}

export const LEGEND_LABEL_SIZE = 13
export const LEGEND_RANGE_SIZE = 12
/** Cap so one very long name cannot take a whole row. */
export const LEGEND_MAX_TEXT_W = 330
export const LEGEND_PAD = 12
export const LEGEND_GAP = 12
export const LEGEND_ENTRY_H = 40
const LEGEND_CONTENT_H = 30 // drawn height of one entry (two text lines); the rest is row spacing
export const LEGEND_TEXT_X = 30 // swatch (24) + 6

export interface LegendItem {
  entry: LegendEntry
  x: number
  y: number
  label: string
  range: string
  textWidth: number
}
export interface LegendMetrics {
  items: LegendItem[]
  height: number
  /** Max text width any entry may use. */
  maxTextWidth: number
}

/** Entries flow left to right by their own width and wrap only when the row is full. */
export function legendMetrics(entries: LegendEntry[], totalWidth: number): LegendMetrics {
  const inner = totalWidth - 2 * LEGEND_PAD
  const maxTextWidth = Math.min(inner - LEGEND_TEXT_X, LEGEND_MAX_TEXT_W)
  const items: LegendItem[] = []
  let x = 0
  let row = 0
  for (const entry of entries) {
    const label = truncateToWidth(entry.label, maxTextWidth, LEGEND_LABEL_SIZE, true)
    const range = truncateToWidth(entry.range, maxTextWidth, LEGEND_RANGE_SIZE, false)
    const textWidth = Math.max(
      estimateWidth(label, LEGEND_LABEL_SIZE, true),
      estimateWidth(range, LEGEND_RANGE_SIZE, false),
    )
    const w = LEGEND_TEXT_X + textWidth
    if (x > 0 && x + w > inner) {
      row += 1
      x = 0
    }
    items.push({
      entry,
      x: LEGEND_PAD + x,
      y: LEGEND_PAD + row * LEGEND_ENTRY_H,
      label,
      range,
      textWidth,
    })
    x += w + LEGEND_GAP
  }
  const rows = entries.length === 0 ? 0 : row + 1
  return {
    items,
    height:
      rows === 0 ? 0 : rows * LEGEND_ENTRY_H + 2 * LEGEND_PAD - (LEGEND_ENTRY_H - LEGEND_CONTENT_H),
    maxTextWidth,
  }
}
