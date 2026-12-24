import { t } from '../i18n/i18n'
import { selectActive, useStore } from '../store/store'
import { describedBy, IssueMessages, RowHeader, useIssues } from './shared'

export default function MilestoneTable() {
  const locale = useStore((s) => selectActive(s).locale)
  const milestones = useStore((s) => selectActive(s).milestones)
  const addMilestone = useStore((s) => s.addMilestone)
  const updateMilestone = useStore((s) => s.updateMilestone)
  const removeMilestone = useStore((s) => s.removeMilestone)
  const issues = useIssues()

  return (
    <section className="card" aria-labelledby="milestones-heading">
      <h2 className="card-title" id="milestones-heading">
        {t(locale, 'milestones.title')}
      </h2>
      {milestones.length > 0 && <RowHeader locale={locale} variant="milestone" />}
      <ul className="rows">
        {milestones.map((m) => {
          const mine = issues.filter((i) => i.itemId === m.id)
          return (
            <li key={m.id} className="row">
              <div className="row-main row-grid row-grid-milestone">
                <input
                  type="text"
                  aria-label={t(locale, 'field.milestoneName')}
                  value={m.name}
                  onChange={(e) => updateMilestone(m.id, { name: e.target.value })}
                  {...describedBy(m.id, mine, 'name')}
                />
                <input
                  type="date"
                  aria-label={t(locale, 'field.date', { name: m.name })}
                  value={m.date}
                  onChange={(e) => updateMilestone(m.id, { date: e.target.value })}
                  {...describedBy(m.id, mine, 'date')}
                />
                <button
                  type="button"
                  className="btn btn-icon btn-danger"
                  aria-label={t(locale, 'milestone.delete', { name: m.name })}
                  onClick={() => removeMilestone(m.id)}
                >
                  ✕
                </button>
              </div>
              <IssueMessages rowId={m.id} issues={mine} locale={locale} />
            </li>
          )
        })}
      </ul>
      <button type="button" className="btn" onClick={() => addMilestone()}>
        {t(locale, 'milestones.add')}
      </button>
    </section>
  )
}
