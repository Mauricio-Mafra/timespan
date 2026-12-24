import { t } from '../i18n/i18n'
import type { Locale, Phase } from '../model/types'
import type { Issue } from '../model/validate'
import { useStore } from '../store/store'
import { describedBy, IssueMessages, RowHeader } from './shared'

interface Props {
  phase: Phase
  locale: Locale
  issues: Issue[]
  onAdd: () => void
}

export default function TaskTable({ phase, locale, issues, onAdd }: Props) {
  const updateTask = useStore((s) => s.updateTask)
  const removeTask = useStore((s) => s.removeTask)
  const moveTask = useStore((s) => s.moveTask)
  const last = phase.tasks.length - 1

  return (
    <fieldset className="task-table" aria-label={t(locale, 'tasks.label', { name: phase.name })}>
      {phase.tasks.length > 0 && <RowHeader locale={locale} variant="task" />}
      <ul className="rows">
        {phase.tasks.map((task, idx) => {
          const mine = issues.filter((i) => i.itemId === task.id)
          return (
            <li key={task.id} className="row row-task">
              <div className="row-main row-grid row-grid-task">
                <input
                  type="text"
                  aria-label={t(locale, 'field.taskName')}
                  value={task.name}
                  onChange={(e) => updateTask(phase.id, task.id, { name: e.target.value })}
                  {...describedBy(task.id, mine, 'name')}
                />
                <input
                  type="date"
                  aria-label={t(locale, 'field.start', { name: task.name })}
                  value={task.start}
                  onChange={(e) => updateTask(phase.id, task.id, { start: e.target.value })}
                  {...describedBy(task.id, mine, 'start')}
                />
                <input
                  type="date"
                  aria-label={t(locale, 'field.end', { name: task.name })}
                  value={task.end}
                  onChange={(e) => updateTask(phase.id, task.id, { end: e.target.value })}
                  {...describedBy(task.id, mine, 'end')}
                />
              </div>
              <div className="row-foot">
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-icon"
                    disabled={idx === 0}
                    aria-label={t(locale, 'action.moveUp', { name: task.name })}
                    onClick={() => moveTask(phase.id, task.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    disabled={idx === last}
                    aria-label={t(locale, 'action.moveDown', { name: task.name })}
                    onClick={() => moveTask(phase.id, task.id, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    aria-label={t(locale, 'task.delete', { name: task.name })}
                    onClick={() => removeTask(phase.id, task.id)}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <IssueMessages rowId={task.id} issues={mine} locale={locale} />
            </li>
          )
        })}
      </ul>
      <div className="task-foot">
        <button type="button" className="btn" onClick={onAdd}>
          {t(locale, 'tasks.add')}
        </button>
        <span className="hint">{t(locale, 'tasks.hint')}</span>
      </div>
    </fieldset>
  )
}
