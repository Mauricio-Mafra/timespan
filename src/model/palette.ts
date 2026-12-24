// Phase colors. Text color for day numbers (contrast measured vs #1A1A1A / #FFFFFF):
// light blue dark 11.1 | royal blue white 6.4 | purple white 4.1 (bold) | green dark 5.7
// orange dark 8.4 | red white 4.4 | teal dark 5.9 | pink dark 5.5
export const PALETTE: readonly string[] = [
  '#A8D4F5',
  '#0F5BBF',
  '#8B6BD1',
  '#4CA65A',
  '#F2A33A',
  '#D6453D',
  '#2BA6A0',
  '#E0679A',
]

const DARK = '#1A1A1A'
const WHITE = '#FFFFFF'

function luminance(hex: string): number | null {
  let h = hex.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, (c) => c + c)
  if (!/^[0-9a-f]{6}$/i.test(h)) return null
  const lin = (i: number) => {
    const c = Number.parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4)
}

/** Dark or white text, whichever has the higher WCAG contrast on `hex` (white favored on near ties); dark if unparseable. */
export function textColorFor(hex: string): '#1A1A1A' | '#FFFFFF' {
  const l = luminance(hex)
  if (l === null) return DARK
  const contrast = (other: number) => (Math.max(l, other) + 0.05) / (Math.min(l, other) + 0.05)
  // White gets a 5% edge: purple (white 4.10 vs dark 4.24) is specified as white-bold in the table above.
  const white = contrast(luminance(WHITE) as number)
  const dark = contrast(luminance(DARK) as number)
  return white * 1.05 >= dark ? WHITE : DARK
}
