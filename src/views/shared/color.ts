function mix(hex: string, other: [number, number, number], amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = Number.parseInt(m[1] as string, 16)
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return `#${channels
    .map((c, i) =>
      Math.round(c * (1 - amount) + (other[i] as number) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/** Mix a #RRGGBB color with white; `amount` is the share of white (0..1). Bad input is returned as is. */
export function tint(hex: string, amount: number): string {
  return mix(hex, [255, 255, 255], amount)
}

/** Mix a #RRGGBB color with near-black #1A1A1A; `amount` is the share of black. */
export function shade(hex: string, amount: number): string {
  return mix(hex, [26, 26, 26], amount)
}
