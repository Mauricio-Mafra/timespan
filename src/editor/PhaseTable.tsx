import { useState } from 'react'
import { t } from '../i18n/i18n'
import { PALETTE } from '../model/palette'
import { selectActive, selectLocale, useStore } from '../store/store'
import { describedBy, IssueMessages, RowHeader, useIssues } from './shared'
import TaskTable from './TaskTable'

export default function PhaseTable() {
  const locale = useStore(selectLocale)
  const phases = useStore((s) => selectActive(s).phases)
  const addPhase = useStore((s) => s.addPhase)
  const updatePhase = useStore((s) => s.updatePhase)
  const removePhase = useStore((s) => s.removePhase)
  const movePhase = useStore((s) => s.movePhase)
  const addTask = useStore((s) => s.addTask)
  const issues = useIssues()
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const last = phases.length - 1

  return (
    <section className="card" aria-labelledby="phases-heading">
      <h2 className="card-title" id="phases-heading">
        {t(locale, 'phases.title')}
      </h2>
      {phases.length > 0 && <RowHeader locale={locale} variant="phase" />}
      <ul className="rows">
        {phases.map((p, idx) => {
          const mine = issues.filter((i) => i.itemId === p.id)
          const open = expanded.has(p.id)
          return (
            <li key={p.id} className="row" data-phase-row={p.id}>
              <div className="row-main row-grid row-grid-phase">
                <input
                  type="text"
                  aria-label={t(locale, 'field.phaseName')}
                  value={p.name}
                  onChange={(e) => updatePhase(p.id, { name: e.target.value })}
                  {...describedBy(p.id, mine, 'name')}
                />
                <input
                  type="date"
                  aria-label={t(locale, 'field.start', { name: p.name })}
                  value={p.start}
                  onChange={(e) => updatePhase(p.id, { start: e.target.value })}
                  {...describedBy(p.id, mine, 'start')}
                />
                <input
                  type="date"
                  aria-label={t(locale, 'field.end', { name: p.name })}
                  value={p.end}
                  onChange={(e) => updatePhase(p.id, { end: e.target.value })}
                  {...describedBy(p.id, mine, 'end')}
                />
              </div>
              <div className="row-foot">
                <fieldset className="swatches" aria-label={t(locale, 'col.color')}>
                  {PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className="swatch"
                      style={{ background: c }}
                      aria-pressed={p.color.toLowerCase() === c.toLowerCase()}
                      aria-label={t(locale, 'field.color', { color: c, name: p.name })}
                      onClick={() => updatePhase(p.id, { color: c })}
                    />
                  ))}
                  <input
                    type="color"
                    className="swatch-custom"
                    aria-label={t(locale, 'field.customColor', { name: p.name })}
                    value={p.color}
                    onChange={(e) => updatePhase(p.id, { color: e.target.value })}
                  />
                </fieldset>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-tasks"
                    aria-expanded={open}
                    aria-label={t(locale, 'phase.tasksToggle', {
                      name: p.name,
                      n: p.tasks.length,
                    })}
                    onClick={() => toggle(p.id)}
                  >
                    <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                    {t(locale, 'phase.tasks')}
                    <span className="count">{p.tasks.length}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    disabled={idx === 0}
                    aria-label={t(locale, 'action.moveUp', { name: p.name })}
                    onClick={() => movePhase(p.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    disabled={idx === last}
                    aria-label={t(locale, 'action.moveDown', { name: p.name })}
                    onClick={() => movePhase(p.id, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    aria-label={t(locale, 'phase.delete', { name: p.name })}
                    onClick={() => removePhase(p.id)}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <IssueMessages rowId={p.id} issues={mine} locale={locale} />
              {open && (
                <TaskTable phase={p} locale={locale} issues={issues} onAdd={() => addTask(p.id)} />
              )}
            </li>
          )
        })}
      </ul>
      <button type="button" className="btn btn-primary" onClick={() => addPhase()}>
        {t(locale, 'phases.add')}
      </button>
    </section>
  )
}
