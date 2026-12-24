import { addDaysISO, daysBetween, eachDay, parseDay } from './dates'

test('parseDay is local midnight, not UTC', () => {
  const d = parseDay('2026-09-14') as Date
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 8, 14, 0])
})
test('parseDay rejects invalid input', () => {
  for (const s of ['', '2026-02-30', '14/09/2026', '2026-9-1']) expect(parseDay(s)).toBeNull()
})
test('eachDay is inclusive across a year boundary', () => {
  expect(eachDay('2026-12-30', '2027-01-02')).toEqual([
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ])
})
test('daysBetween and addDaysISO', () => {
  expect(daysBetween('2026-09-14', '2026-09-25')).toBe(11)
  expect(addDaysISO('2026-10-31', 1)).toBe('2026-11-01')
})
