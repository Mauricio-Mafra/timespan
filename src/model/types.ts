export type ISODate = string // 'YYYY-MM-DD', calendar dates, no time zone
export type YearMonth = string // 'YYYY-MM', years 1900-2199
export type DayStyle = 'squares' | 'highlighter'
export type Locale = 'pt-BR' | 'en' | 'es' | 'fr'

export interface CalendarSettings {
  dayStyle: DayStyle
  monthsPerRow: 1 | 2 | 3 | 4 | 5 | 6
  from: YearMonth | null
  until: YearMonth | null
}

export type WeekLabels = 'month' | 'project'

export interface GanttSettings {
  weekLabels: WeekLabels
}

export interface Schedule {
  version: 1
  id: string
  title: string
  phases: Phase[] // ordered as the user ordered them
  milestones: Milestone[]
  calendar: CalendarSettings
  gantt: GanttSettings
  updatedAt: string // ISO timestamp
}

export interface Phase {
  id: string
  name: string
  start: ISODate
  end: ISODate // inclusive
  color: string // from preset palette or custom hex
  tasks: Task[] // may be empty
}

export interface Task {
  id: string
  name: string
  start: ISODate
  end: ISODate
}

export interface Milestone {
  id: string
  name: string
  date: ISODate
}
