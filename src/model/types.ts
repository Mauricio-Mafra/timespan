export type ISODate = string // 'YYYY-MM-DD', calendar dates, no time zone
export type Locale = 'pt-BR' | 'en' | 'es' | 'fr'

export interface Schedule {
  version: 1
  id: string
  title: string
  locale: Locale
  weekStartsOn: 1 | 0 // 1 = Monday (default), 0 = Sunday
  phases: Phase[] // ordered as the user ordered them
  milestones: Milestone[]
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
