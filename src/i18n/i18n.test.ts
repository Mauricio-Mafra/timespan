import { describe, expect, it } from 'vitest'
import {
  formatDay,
  formatDayMonth,
  formatRange,
  monthLabel,
  shortMonth,
  shortMonthYear,
  t,
  weekdayLabels,
} from './i18n'

describe('t', () => {
  it('interpolates {n}', () => {
    expect(t('pt-BR', 'phase.defaultName', { n: 3 })).toBe('Fase 3')
    expect(t('fr', 'task.defaultName', { n: 2 })).toBe('Tâche 2')
  })
  it('returns messages without vars', () => {
    expect(t('es', 'milestone.defaultName')).toBe('Hito')
  })
})

describe('monthLabel', () => {
  it('is capitalized per locale', () => {
    expect(monthLabel(2026, 8, 'pt-BR')).toBe('Setembro 2026')
    expect(monthLabel(2026, 8, 'en')).toBe('September 2026')
    expect(monthLabel(2026, 8, 'es')).toBe('Septiembre 2026')
    expect(monthLabel(2026, 8, 'fr')).toBe('Septembre 2026')
  })
})

describe('weekdayLabels', () => {
  it('pt-BR Sunday-first', () => {
    expect(weekdayLabels('pt-BR')).toEqual(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'])
  })
  it('en Sunday-first', () => {
    expect(weekdayLabels('en')[0]).toBe('Sun')
  })
  it('has no trailing dots (fr)', () => {
    const l = weekdayLabels('fr')
    expect(l).toHaveLength(7)
    for (const x of l) expect(x.endsWith('.')).toBe(false)
  })
})

describe('formatDayMonth / formatRange', () => {
  it('formats per locale', () => {
    expect(formatDayMonth('2026-09-14', 'pt-BR')).toBe('14 de setembro')
    expect(formatDayMonth('2026-09-14', 'es')).toBe('14 de septiembre')
    expect(formatDayMonth('2026-09-14', 'fr')).toBe('14 septembre')
    expect(formatDayMonth('2026-09-14', 'en')).toBe('September 14')
  })
  it('range without years in the same year', () => {
    expect(formatRange('2026-09-14', '2026-09-25', 'en')).toBe('September 14 – September 25')
  })
  it('appends years when they differ', () => {
    expect(formatRange('2026-12-20', '2027-01-05', 'en')).toBe(
      'December 20, 2026 – January 5, 2027',
    )
    expect(formatRange('2026-12-20', '2027-01-05', 'pt-BR')).toBe(
      '20 de dezembro de 2026 – 5 de janeiro de 2027',
    )
  })
  it('returns empty string on invalid dates', () => {
    expect(formatDayMonth('', 'en')).toBe('')
    expect(formatDayMonth('2026-02-30', 'en')).toBe('')
    expect(formatRange('2026-09-14', 'nope', 'en')).toBe('')
  })
})

describe('shortMonth', () => {
  it('is the capitalized month without the year', () => {
    expect(shortMonth(8, 'en')).toBe('Sep')
    expect(shortMonth(8, 'pt-BR')).toBe('Set')
    expect(shortMonthYear(2026, 8, 'en')).toBe('Sep 2026')
  })
})

describe('shortMonthYear', () => {
  it('is capitalized with no trailing dot', () => {
    expect(shortMonthYear(2026, 9, 'pt-BR')).toBe('Out 2026')
    expect(shortMonthYear(2027, 0, 'en')).toBe('Jan 2027')
    expect(shortMonthYear(2026, 9, 'en')).toBe('Oct 2026')
    expect(shortMonthYear(2026, 9, 'es')).toBe('Oct 2026')
    expect(shortMonthYear(2026, 9, 'fr')).toBe('Oct 2026')
  })
})

describe('formatDay', () => {
  it('formats with and without year, per locale', () => {
    expect(formatDay('2027-01-01', 'pt-BR', true)).toBe('1 de janeiro de 2027')
    expect(formatDay('2027-01-01', 'en', true)).toBe('January 1, 2027')
    expect(formatDay('2027-01-01', 'pt-BR', false)).toBe('1 de janeiro')
  })
  it('returns empty string for invalid dates', () => {
    expect(formatDay('', 'en', true)).toBe('')
    expect(formatDay('2026-02-30', 'pt-BR', false)).toBe('')
  })
})
