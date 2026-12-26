import { format } from 'date-fns'
import type { Locale as DateFnsLocale } from 'date-fns/locale'
import { enUS, es as esLocale, fr as frLocale, ptBR as ptBRLocale } from 'date-fns/locale'
import { parseDay } from '../model/dates'
import type { ISODate, Locale } from '../model/types'
import { en, type MessageKey } from './messages/en'
import { es } from './messages/es'
import { fr } from './messages/fr'
import { ptBR } from './messages/pt-BR'

export type { MessageKey }

export const LOCALES: readonly Locale[] = ['pt-BR', 'en', 'es', 'fr']

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v)
}

/** Best supported match for the browser language; falls back to English. */
export function detectLocale(): Locale {
  const lang = typeof navigator === 'undefined' ? '' : (navigator.language ?? '')
  if (lang.toLowerCase().startsWith('pt')) return 'pt-BR'
  const exact = LOCALES.find((l) => l.toLowerCase() === lang.toLowerCase())
  if (exact) return exact
  const base = lang.slice(0, 2).toLowerCase()
  return LOCALES.find((l) => l === base) ?? 'en'
}

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { 'pt-BR': ptBR, en, es, fr }

const DATE_FNS: Record<Locale, DateFnsLocale> = {
  'pt-BR': ptBRLocale,
  en: enUS,
  es: esLocale,
  fr: frLocale,
}

interface Patterns {
  dayMonth: string
  dayMonthYear: string
}

const PATTERNS: Record<Locale, Patterns> = {
  'pt-BR': { dayMonth: "d 'de' MMMM", dayMonthYear: "d 'de' MMMM 'de' yyyy" },
  en: { dayMonth: 'MMMM d', dayMonthYear: 'MMMM d, yyyy' },
  es: { dayMonth: "d 'de' MMMM", dayMonthYear: "d 'de' MMMM 'de' yyyy" },
  fr: { dayMonth: 'd MMMM', dayMonthYear: 'd MMMM yyyy' },
}

export function t(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const msg = MESSAGES[locale][key]
  if (!vars) return msg
  return msg.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function stripDot(s: string): string {
  return s.replace(/\.$/, '')
}

export function monthLabel(year: number, month0: number, locale: Locale): string {
  return capitalize(format(new Date(year, month0, 1), 'LLLL yyyy', { locale: DATE_FNS[locale] }))
}

export function shortMonth(month0: number, locale: Locale): string {
  const m = format(new Date(2000, month0, 1), 'LLL', { locale: DATE_FNS[locale] })
  return capitalize(stripDot(m))
}

export function shortMonthYear(year: number, month0: number, locale: Locale): string {
  return `${shortMonth(month0, locale)} ${year}`
}

// date-fns' pt-BR abbreviation lacks the accent ("sab"), so it is spelled out.
const PT_WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Weekday labels, Sunday first: weeks always start on Sunday. */
export function weekdayLabels(locale: Locale): string[] {
  // 2026-09-06 is a Sunday.
  const out: string[] = []
  for (let i = 0; i < 7; i++) {
    const day = new Date(2026, 8, 6 + i)
    out.push(
      locale === 'pt-BR'
        ? (PT_WEEKDAYS[day.getDay()] as string)
        : capitalize(stripDot(format(day, 'EEE', { locale: DATE_FNS[locale] }))),
    )
  }
  return out
}

export function formatDay(d: ISODate, locale: Locale, withYear: boolean): string {
  const date = parseDay(d)
  if (!date) return ''
  const p = PATTERNS[locale]
  return format(date, withYear ? p.dayMonthYear : p.dayMonth, { locale: DATE_FNS[locale] })
}

export function formatDayMonth(d: ISODate, locale: Locale): string {
  return formatDay(d, locale, false)
}

export function formatRange(a: ISODate, b: ISODate, locale: Locale): string {
  const da = parseDay(a)
  const db = parseDay(b)
  if (!da || !db) return ''
  const withYear = da.getFullYear() !== db.getFullYear()
  return `${formatDay(a, locale, withYear)} – ${formatDay(b, locale, withYear)}`
}
