import { useId } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { t } from '../i18n/i18n'
import { selectActive, useStore } from '../store/store'
import JsonIO from './JsonIO'

export default function ScheduleList() {
  const headingId = useId()
  const locale = useStore((s) => selectActive(s).locale)
  const activeId = useStore((s) => s.activeId)
  const order = useStore((s) => s.order)
  const titles = useStore(useShallow((s) => s.order.map((id) => s.schedules[id]?.title ?? '')))
  const { createSchedule, duplicateSchedule, deleteSchedule, setActive } = useStore(
    useShallow((s) => ({
      createSchedule: s.createSchedule,
      duplicateSchedule: s.duplicateSchedule,
      deleteSchedule: s.deleteSchedule,
      setActive: s.setActive,
    })),
  )
  const label = (title: string) => title.trim() || t(locale, 'schedules.untitled')

  const onDelete = () => {
    const name = label(titles[order.indexOf(activeId)] ?? '')
    if (window.confirm(t(locale, 'schedules.confirmDelete', { name }))) deleteSchedule(activeId)
  }

  return (
    <section className="card schedules" aria-labelledby={headingId}>
      <h2 id={headingId} className="card-title">
        {t(locale, 'schedules.label')}
      </h2>
      <ul className="schedule-list">
        {order.map((id, i) => (
          <li key={id}>
            <button
              type="button"
              className="schedule-item"
              aria-current={id === activeId ? 'true' : undefined}
              aria-label={t(locale, 'schedules.switch', { name: label(titles[i] ?? '') })}
              onClick={() => setActive(id)}
            >
              {label(titles[i] ?? '')}
            </button>
          </li>
        ))}
      </ul>
      <div className="button-row">
        <button type="button" className="btn btn-primary" onClick={() => createSchedule()}>
          {t(locale, 'schedules.create')}
        </button>
        <button type="button" className="btn" onClick={() => duplicateSchedule(activeId)}>
          {t(locale, 'schedules.duplicate')}
        </button>
        <button type="button" className="btn btn-danger" onClick={onDelete}>
          {t(locale, 'schedules.delete')}
        </button>
      </div>
      <JsonIO />
    </section>
  )
}
