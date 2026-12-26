import { type KeyboardEvent, useId, useMemo, useRef, useState } from 'react'
import { t } from '../i18n/i18n'
import { exceedsMaxSpan, renderableSchedule } from '../model/validate'
import { selectActive, selectLocale, useStore } from '../store/store'
import CalendarView from '../views/calendar/CalendarView'
import GanttView from '../views/gantt/GanttView'
import ExportButtons from './ExportButtons'

const VIEWS = ['calendar', 'gantt'] as const
type View = (typeof VIEWS)[number]

export default function PreviewPane() {
  const id = useId()
  const active = useStore(selectActive)
  const locale = useStore(selectLocale)
  const [view, setView] = useState<View>('calendar')
  const svgRef = useRef<SVGSVGElement>(null)
  const schedule = useMemo(() => renderableSchedule(active), [active])
  const hasItems = schedule.phases.length > 0 || schedule.milestones.length > 0
  const tooLong = hasItems && exceedsMaxSpan(schedule)
  const hasRange = active.calendar.from !== null || active.calendar.until !== null
  const empty = view === 'calendar' ? (!hasItems && !hasRange) || tooLong : !hasItems || tooLong

  const tabId = (v: View) => `${id}-tab-${v}`
  const panelId = `${id}-panel`

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const step = e.key === 'ArrowRight' ? 1 : -1
    const next = VIEWS[(VIEWS.indexOf(view) + step + VIEWS.length) % VIEWS.length]
    setView(next)
    document.getElementById(tabId(next))?.focus()
  }

  return (
    <div className="preview card">
      <div className="preview-toolbar">
        <div
          role="tablist"
          aria-label={t(locale, 'preview.tabs')}
          className="preview-tabs"
          onKeyDown={onKeyDown}
        >
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              id={tabId(v)}
              aria-selected={view === v}
              aria-controls={panelId}
              tabIndex={view === v ? 0 : -1}
              className="preview-tab"
              onClick={() => setView(v)}
            >
              {t(locale, v === 'calendar' ? 'preview.calendar' : 'preview.gantt')}
            </button>
          ))}
        </div>
        <ExportButtons
          svgRef={svgRef}
          view={view}
          title={active.title}
          locale={locale}
          disabled={empty}
        />
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(view)} className="preview-panel">
        {empty ? (
          <p className="preview-empty">
            {t(locale, tooLong ? 'preview.tooLong' : 'preview.empty')}
          </p>
        ) : view === 'calendar' ? (
          <CalendarView schedule={schedule} locale={locale} interactive ref={svgRef} />
        ) : (
          <GanttView schedule={schedule} locale={locale} interactive ref={svgRef} />
        )}
      </div>
    </div>
  )
}
