import { addDays, differenceInCalendarDays, format, isValid, parse } from 'date-fns'
import type { ISODate } from './types'

const FORMAT = 'yyyy-MM-dd'
const SHAPE = /^\d{4}-\d{2}-\d{2}$/

/** Local midnight for a real YYYY-MM-DD date, otherwise null. Only place dates are parsed. */
export function parseDay(s: string): Date | null {
  if (!SHAPE.test(s)) return null
  const d = parse(s, FORMAT, new Date())
  return isValid(d) ? d : null
}

export function toISODay(d: Date): ISODate {
  return format(d, FORMAT)
}

function mustParse(s: ISODate): Date {
  const d = parseDay(s)
  if (!d) throw new Error(`Invalid date: ${s}`)
  return d
}

export function addDaysISO(s: ISODate, n: number): ISODate {
  return toISODay(addDays(mustParse(s), n))
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return differenceInCalendarDays(mustParse(b), mustParse(a))
}

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const n = daysBetween(start, end)
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => addDaysISO(start, i))
}

export function todayISO(): ISODate {
  return toISODay(new Date())
}
