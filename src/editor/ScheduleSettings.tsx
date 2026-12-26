import { useId, useMemo } from 'react'
import { t } from '../i18n/i18n'
import { parseDay } from '../model/dates'
import type { Locale, YearMonth } from '../model/types'
import { renderableSchedule } from '../model/validate'
import { selectActive, selectLocale, useStore } from '../store/store'

const MIN_YEAR = 1900
const MAX_YEAR = 2199

function splitYm(v: YearMonth | null): { year: number; month: number } | null {
  if (!v) return null
  return { year: Number(v.slice(0, 4)), month: Number(v.slice(5, 7)) }
}

const toYm = (year: number, month: number): YearMonth =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`

function RangeField({
  idBase,
  label,
  locale,
  value,
  defaultYear,
  years,
  onChange,
}: {
  idBase: string
  label: string
  locale: Locale
  value: YearMonth | null
  defaultYear: number
  years: number[]
  onChange(v: YearMonth | null): void
}) {
  const parts = splitYm(value)
  const monthNames = useMemo(() => {
    const f = new Intl.DateTimeFormat(locale, { month: 'long' })
    return Array.from({ length: 12 }, (_, i) => f.format(new Date(2000, i, 1)))
  }, [locale])
  const options = parts && !years.includes(parts.year) ? [...years, parts.year].sort() : years
  return (
    <div className="field-row range">
      <div className="field">
        <label htmlFor={`${idBase}-m`}>{label}</label>
        <select
          id={`${idBase}-m`}
          value={parts ? String(parts.month) : ''}
          onChange={(e) => {
            const m = Number(e.target.value)
            onChange(e.target.value === '' ? null : toYm(parts?.year ?? defaultYear, m))
          }}
        >
          <option value="">{t(locale, 'settings.automatic')}</option>
          {monthNames.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <select
          id={`${idBase}-y`}
          aria-label={`${label}, ${t(locale, 'settings.year')}`}
          disabled={!parts}
          value={parts ? String(parts.year) : ''}
          onChange={(e) => parts && onChange(toYm(Number(e.target.value), parts.month))}
        >
          {!parts && <option value="" />}
          {options.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

export default function ScheduleSettings() {
  const id = useId()
  const title = useStore((s) => selectActive(s).title)
  const locale = useStore(selectLocale)
  const updateSettings = useStore((s) => s.updateSettings)
  const calendar = useStore((s) => selectActive(s).calendar)
  const updateCalendar = useStore((s) => s.updateCalendar)
  const gantt = useStore((s) => selectActive(s).gantt)
  const updateGantt = useStore((s) => s.updateGantt)
  const schedule = useStore(selectActive)
  const { firstYear, lastYear } = useMemo(() => {
    const r = renderableSchedule(schedule)
    const days = [
      ...r.phases.flatMap((p) => [p.start, p.end, ...p.tasks.flatMap((k) => [k.start, k.end])]),
      ...r.milestones.map((m) => m.date),
    ]
      .map(parseDay)
      .filter((d): d is Date => d !== null)
      .map((d) => d.getFullYear())
    const now = new Date().getFullYear()
    return {
      firstYear: days.length ? Math.min(...days) : now,
      lastYear: days.length ? Math.max(...days) : now,
    }
  }, [schedule])
  const years = useMemo(() => {
    const lo = Math.max(MIN_YEAR, firstYear - 5)
    const hi = Math.min(MAX_YEAR, lastYear + 5)
    return Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i)
  }, [firstYear, lastYear])
  const reversed =
    calendar.from !== null && calendar.until !== null && calendar.from > calendar.until

  return (
    <fieldset className="card settings">
      <legend className="card-title">{t(locale, 'settings.title')}</legend>
      <div className="field">
        <label htmlFor={`${id}-title`}>{t(locale, 'settings.titleField')}</label>
        <input
          id={`${id}-title`}
          type="text"
          value={title}
          onChange={(e) => updateSettings({ title: e.target.value })}
        />
      </div>
      <fieldset className="settings-group">
        <legend>{t(locale, 'settings.calendar')}</legend>
        <div className="field-row">
          <div className="field">
            <label htmlFor={`${id}-style`}>{t(locale, 'settings.dayStyle')}</label>
            <select
              id={`${id}-style`}
              value={calendar.dayStyle}
              onChange={(e) =>
                updateCalendar({
                  dayStyle: e.target.value === 'highlighter' ? 'highlighter' : 'squares',
                })
              }
            >
              <option value="squares">{t(locale, 'settings.squares')}</option>
              <option value="highlighter">{t(locale, 'settings.highlighter')}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-mpr`}>{t(locale, 'settings.monthsPerRow')}</label>
            <select
              id={`${id}-mpr`}
              value={calendar.monthsPerRow}
              onChange={(e) =>
                updateCalendar({ monthsPerRow: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6 })
              }
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
        <RangeField
          idBase={`${id}-from`}
          label={t(locale, 'settings.showFrom')}
          locale={locale}
          value={calendar.from}
          defaultYear={firstYear}
          years={years}
          onChange={(from) => updateCalendar({ from })}
        />
        <RangeField
          idBase={`${id}-until`}
          label={t(locale, 'settings.showUntil')}
          locale={locale}
          value={calendar.until}
          defaultYear={lastYear}
          years={years}
          onChange={(until) => updateCalendar({ until })}
        />
        <div aria-live="polite">
          {reversed && (
            <p role="note" className="hint">
              {t(locale, 'settings.rangeReversed')}
            </p>
          )}
        </div>
      </fieldset>
      <fieldset className="settings-group">
        <legend>{t(locale, 'settings.gantt')}</legend>
        <div className="field">
          <label htmlFor={`${id}-weeklabels`}>{t(locale, 'settings.weekLabels')}</label>
          <select
            id={`${id}-weeklabels`}
            value={gantt.weekLabels}
            onChange={(e) =>
              updateGantt({ weekLabels: e.target.value === 'project' ? 'project' : 'month' })
            }
          >
            <option value="month">{t(locale, 'settings.weekOfMonth')}</option>
            <option value="project">{t(locale, 'settings.projectWeek')}</option>
          </select>
        </div>
      </fieldset>
    </fieldset>
  )
}
