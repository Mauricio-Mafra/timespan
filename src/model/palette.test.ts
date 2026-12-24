import { describe, expect, it } from 'vitest'
import { PALETTE, textColorFor } from './palette'

describe('textColorFor', () => {
  it('matches the palette table', () => {
    const expected = [
      '#1A1A1A',
      '#FFFFFF',
      '#FFFFFF',
      '#1A1A1A',
      '#1A1A1A',
      '#FFFFFF',
      '#1A1A1A',
      '#1A1A1A',
    ]
    expect(PALETTE.map(textColorFor)).toEqual(expected)
  })
  it('works for custom colors, short hex and garbage', () => {
    expect(textColorFor('#000000')).toBe('#FFFFFF')
    expect(textColorFor('#fff')).toBe('#1A1A1A')
    expect(textColorFor('#abc')).toBe('#1A1A1A')
    expect(textColorFor('garbage')).toBe('#1A1A1A')
    expect(textColorFor('')).toBe('#1A1A1A')
  })
})
