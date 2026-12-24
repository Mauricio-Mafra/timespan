import { expect, it } from 'vitest'
import { placeMilestoneLabels } from './placeLabels'

it('a single milestone uses only line 0', () => {
  const { placed, lines } = placeMilestoneLabels([{ x: 300, label: 'Launch' }], 1000, 12)
  expect(lines).toBe(1)
  expect(placed[0]?.line).toBe(0)
})
