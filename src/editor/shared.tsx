import { useMemo } from 'react'
import { t } from '../i18n/i18n'
import type { Locale } from '../model/types'
import { type Issue, validateSchedule } from '../model/validate'
import { selectActive, useStore } from '../store/store'

/** Validation of the active schedule, recomputed only when the schedule changes. */
export function useIssues(): Issue[] {
  const schedule = useStore(selectActive)
  return useMemo(() => validateSchedule(schedule), [schedule])
}

export const issueId = (rowId: string, issue: Issue) =>
  `issue-${rowId}-${issue.field ?? 'item'}-${issue.code}`

/** Id(s) of the messages that describe a field; issues without a field attach to `name`. */
export function describedBy(
  rowId: string,
  issues: Issue[],
  field: NonNullable<Issue['field']>,
): { 'aria-invalid'?: true; 'aria-describedby'?: string } {
  const own = issues.filter((i) => (i.field ?? 'name') === field)
  if (own.length === 0) return {}
  const props: { 'aria-invalid'?: true; 'aria-describedby': string } = {
    'aria-describedby': own.map((i) => issueId(rowId, i)).join(' '),
  }
  if (own.some((i) => i.severity === 'error')) props['aria-invalid'] = true
  return props
}

export function IssueMessages({
  rowId,
  issues,
  locale,
}: {
  rowId: string
  issues: Issue[]
  locale: Locale
}) {
  if (issues.length === 0) return null
  return (
    <div className="row-issues">
      {issues.map((i) => (
        <p
          key={issueId(rowId, i)}
          id={issueId(rowId, i)}
          className={i.severity === 'error' ? 'issue issue-error' : 'issue issue-warning'}
          role={i.severity === 'error' ? 'alert' : 'status'}
        >
          {t(locale, `issue.${i.code}`)}
        </p>
      ))}
    </div>
  )
}

export type RowVariant = 'phase' | 'task' | 'milestone'

/** Header labels sharing the exact grid of the rows they label (class `row-grid-<variant>`). */
export function RowHeader({ locale, variant }: { locale: Locale; variant: RowVariant }) {
  return (
    <div className={`row-head row-grid row-grid-${variant}`} aria-hidden="true">
      <span>{t(locale, 'col.name')}</span>
      {variant === 'milestone' ? (
        <span>{t(locale, 'col.date')}</span>
      ) : (
        <>
          <span>{t(locale, 'col.start')}</span>
          <span>{t(locale, 'col.end')}</span>
        </>
      )}
      {variant === 'milestone' && <span />}
    </div>
  )
}
