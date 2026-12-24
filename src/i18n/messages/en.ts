export const en = {
  'app.title': 'timespan',
  'phase.defaultName': 'Phase {n}',
  'task.defaultName': 'Task {n}',
  'milestone.defaultName': 'Milestone',
  'issue.missing-name': 'Name is required',
  'issue.missing-date': 'Date is missing or invalid',
  'issue.end-before-start': 'The end date is before the start date',
  'issue.task-outside-phase': "This task falls outside its phase's dates",
} as const

export type MessageKey = keyof typeof en
