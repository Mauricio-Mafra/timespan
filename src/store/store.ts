import { useStore as useZustand } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { detectLocale, t } from '../i18n/i18n'
import { addDaysISO, parseDay, todayISO } from '../model/dates'
import { PALETTE } from '../model/palette'
import { sampleSchedule } from '../model/samples'
import type {
  CalendarSettings,
  GanttSettings,
  ISODate,
  Locale,
  Milestone,
  Phase,
  Schedule,
  Task,
} from '../model/types'
import { DEFAULT_CALENDAR, DEFAULT_GANTT } from '../model/validate'
import { type AppData, loadData, safeStorage } from './persistence'

export type { AppData } from './persistence'

export interface Actions {
  createSchedule(): string
  duplicateSchedule(id: string): string
  deleteSchedule(id: string): void
  setActive(id: string): void
  setLocale(locale: Locale): void
  updateSettings(patch: Partial<Pick<Schedule, 'title'>>): void
  updateCalendar(patch: Partial<CalendarSettings>): void
  updateGantt(patch: Partial<GanttSettings>): void
  addPhase(range?: { start: ISODate; end: ISODate }): string
  updatePhase(id: string, patch: Partial<Omit<Phase, 'id' | 'tasks'>>): void
  shiftPhase(id: string, days: number): void
  removePhase(id: string): void
  movePhase(id: string, dir: -1 | 1): void
  addTask(phaseId: string): string
  updateTask(phaseId: string, taskId: string, patch: Partial<Omit<Task, 'id'>>): void
  removeTask(phaseId: string, taskId: string): void
  moveTask(phaseId: string, taskId: string, dir: -1 | 1): void
  addMilestone(): string
  updateMilestone(id: string, patch: Partial<Omit<Milestone, 'id'>>): void
  removeMilestone(id: string): void
  importSchedule(s: Schedule): string
}

export type AppState = AppData & Actions

const newId = () => crypto.randomUUID()
const nowISO = () => new Date().toISOString()

function seedSchedule(locale: Locale): Schedule {
  return { ...sampleSchedule(locale), id: newId(), updatedAt: nowISO() }
}

export function freshData(): AppData {
  const locale = detectLocale()
  const s = seedSchedule(locale)
  return { version: 1, schedules: { [s.id]: s }, order: [s.id], activeId: s.id, locale }
}

export const selectLocale = (state: AppData): Locale => state.locale

export const selectActive = (state: AppData): Schedule => {
  const s = state.schedules[state.activeId]
  if (!s) throw new Error('No active schedule')
  return s
}

// A day after/before a possibly half-typed date: fall back to today.
function shiftOrToday(date: string | undefined, n: number): string {
  return date && parseDay(date) ? addDaysISO(date, n) : todayISO()
}

function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir
  if (index < 0 || to < 0 || to >= list.length) return list
  const copy = list.slice()
  const [item] = copy.splice(index, 1)
  copy.splice(to, 0, item as T)
  return copy
}

export function createAppStore(initial: AppData) {
  return createStore<AppState>()((set, get) => {
    // Applies `fn` to the active schedule and bumps updatedAt.
    const edit = (fn: (s: Schedule) => Schedule) =>
      set((st) => {
        const cur = st.schedules[st.activeId]
        if (!cur) return st
        const next = { ...fn(cur), updatedAt: nowISO() }
        return { schedules: { ...st.schedules, [st.activeId]: next } }
      })
    const active = () => selectActive(get())
    const editPhase = (phaseId: string, fn: (p: Phase) => Phase) =>
      edit((s) => ({ ...s, phases: s.phases.map((p) => (p.id === phaseId ? fn(p) : p)) }))

    const insert = (s: Schedule, after?: string) =>
      set((st) => {
        const order = st.order.slice()
        const at = after ? order.indexOf(after) : -1
        order.splice(at < 0 ? order.length : at + 1, 0, s.id)
        return { schedules: { ...st.schedules, [s.id]: s }, order, activeId: s.id }
      })

    return {
      ...initial,

      createSchedule() {
        const id = newId()
        insert({
          version: 1,
          id,
          title: '',
          phases: [],
          milestones: [],
          calendar: { ...DEFAULT_CALENDAR },
          gantt: { ...DEFAULT_GANTT },
          updatedAt: nowISO(),
        })
        return id
      },
      duplicateSchedule(id) {
        const src = get().schedules[id]
        if (!src) return get().activeId
        const copy: Schedule = { ...structuredClone(src), id: newId(), updatedAt: nowISO() }
        insert(copy, id)
        return copy.id
      },
      deleteSchedule(id) {
        set((st) => {
          if (!st.schedules[id]) return st
          const { [id]: _removed, ...schedules } = st.schedules
          const idx = st.order.indexOf(id)
          const order = st.order.filter((x) => x !== id)
          if (order.length === 0) {
            const s = seedSchedule(st.locale)
            return { schedules: { [s.id]: s }, order: [s.id], activeId: s.id }
          }
          const activeId =
            st.activeId === id ? (order[Math.min(idx, order.length - 1)] as string) : st.activeId
          return { schedules, order, activeId }
        })
      },
      setActive(id) {
        if (get().schedules[id]) set({ activeId: id })
      },
      setLocale(locale) {
        set({ locale })
      },
      updateSettings(patch) {
        edit((s) => ({ ...s, ...patch }))
      },
      updateCalendar(patch) {
        edit((s) => ({ ...s, calendar: { ...s.calendar, ...patch } }))
      },
      updateGantt(patch) {
        edit((s) => ({ ...s, gantt: { ...s.gantt, ...patch } }))
      },

      addPhase(range) {
        const id = newId()
        const s = active()
        const last = s.phases[s.phases.length - 1]
        const start = range?.start ?? shiftOrToday(last?.end, 1)
        const n = s.phases.length + 1
        const phase: Phase = {
          id,
          name: t(get().locale, 'phase.defaultName', { n }),
          start,
          end: range?.end ?? addDaysISO(start, 13),
          color: PALETTE[s.phases.length % PALETTE.length] as string,
          tasks: [],
        }
        edit((x) => ({ ...x, phases: [...x.phases, phase] }))
        return id
      },
      updatePhase(id, patch) {
        editPhase(id, (p) => ({ ...p, ...patch }))
      },
      shiftPhase(id, days) {
        if (days === 0 || !active().phases.some((p) => p.id === id)) return
        // half-typed dates stay as they are
        const shift = (d: ISODate) => (parseDay(d) ? addDaysISO(d, days) : d)
        editPhase(id, (p) => ({
          ...p,
          start: shift(p.start),
          end: shift(p.end),
          tasks: p.tasks.map((t) => ({ ...t, start: shift(t.start), end: shift(t.end) })),
        }))
      },
      removePhase(id) {
        edit((s) => ({ ...s, phases: s.phases.filter((p) => p.id !== id) }))
      },
      movePhase(id, dir) {
        edit((s) => ({
          ...s,
          phases: moveItem(
            s.phases,
            s.phases.findIndex((p) => p.id === id),
            dir,
          ),
        }))
      },

      addTask(phaseId) {
        const id = newId()
        const phase = active().phases.find((p) => p.id === phaseId)
        if (!phase) return id
        const start = parseDay(phase.start) ? phase.start : todayISO()
        const task: Task = {
          id,
          name: t(get().locale, 'task.defaultName', { n: phase.tasks.length + 1 }),
          start,
          end: addDaysISO(start, 4),
        }
        editPhase(phaseId, (p) => ({ ...p, tasks: [...p.tasks, task] }))
        return id
      },
      updateTask(phaseId, taskId, patch) {
        editPhase(phaseId, (p) => ({
          ...p,
          tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
        }))
      },
      removeTask(phaseId, taskId) {
        editPhase(phaseId, (p) => ({ ...p, tasks: p.tasks.filter((t) => t.id !== taskId) }))
      },
      moveTask(phaseId, taskId, dir) {
        editPhase(phaseId, (p) => ({
          ...p,
          tasks: moveItem(
            p.tasks,
            p.tasks.findIndex((t) => t.id === taskId),
            dir,
          ),
        }))
      },

      addMilestone() {
        const id = newId()
        const s = active()
        const last = s.phases[s.phases.length - 1]
        const date = shiftOrToday(last?.end, 0)
        edit((x) => ({
          ...x,
          milestones: [
            ...x.milestones,
            { id, name: t(get().locale, 'milestone.defaultName'), date },
          ],
        }))
        return id
      },
      updateMilestone(id, patch) {
        edit((s) => ({
          ...s,
          milestones: s.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        }))
      },
      removeMilestone(id) {
        edit((s) => ({ ...s, milestones: s.milestones.filter((m) => m.id !== id) }))
      },

      importSchedule(s) {
        const id = newId()
        insert({ ...structuredClone(s), id, updatedAt: nowISO() })
        return id
      },
    }
  })
}

const initialStorage = safeStorage()

export const appStore = createAppStore(
  (initialStorage ? loadData(initialStorage) : null) ?? freshData(),
)

export function useStore<T>(selector: (state: AppState) => T): T {
  return useZustand(appStore, selector)
}
