import { shade, tint } from './color'

describe('color mixing', () => {
  it('tint lightens a 6-digit hex', () => {
    expect(tint('#000000', 0.5)).toBe('#808080')
    expect(tint('#1B365D', 0.35)).toBe('#6b7c96')
  })
  it('shade darkens toward near-black', () => {
    expect(shade('#FFFFFF', 0.25)).toBe('#c6c6c6')
  })
  it('leaves bad input unchanged', () => {
    expect(tint('red', 0.5)).toBe('red')
    expect(tint('#abc', 0.5)).toBe('#abc')
  })
})
