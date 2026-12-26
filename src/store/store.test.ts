import { afterEach, describe, expect, it, vi } from 'vitest'
import { todayISO } from '../model/dates'
import { PALETTE } from '../model/palette'
import { sampleSchedule } from '../model/samples'
import type { AppData } from './persistence'
import { createAppStore, freshData, selectActive, selectLocale } from './store'

function fresh() {
  const s = sampleSchedule('en')
  s.id = 'a'
  s.phases = []
  s.milestones = []
  const d: AppData = { version: 1, schedules: { a: s }, order: ['a'], activeId: 'a', locale: 'en' }
  return createAppStore(d)
}

describe('phases', () => {
  it('addPhase twice: second starts the day after the first ends', () => {
    const store = fresh()
    const id1 = store.getState().addPhase()
    const id2 = store.getState().addPhase()
    const [p1, p2] = selectActive(store.getState()).phases
    expect(p1?.id).toBe(id1)
    expect(p2?.id).toBe(id2)
    expect(p1?.end).toBe(p1 ? addDay(p1.start, 13) : '')
    expect(p2?.start).toBe(p1 ? addDay(p1.end, 1) : '')
    expect(p1?.name).toBe('Phase 1')
    expect(p2?.name).toBe('Phase 2')
    expect(p1?.start).toBe(todayISO())
  })
  it('addPhase with a range uses it', () => {
    const store = fresh()
    store.getState().addPhase()
    const id = store.getState().addPhase({ start: '2026-09-01', end: '2026-09-03' })
    const p = selectActive(store.getState()).phases[1]
    expect(p?.id).toBe(id)
    expect([p?.start, p?.end]).toEqual(['2026-09-01', '2026-09-03'])
    expect(p?.name).toBe('Phase 2')
    expect(p?.color).toBe(PALETTE[1])
  })
  it('does not throw when the last phase has an invalid end', () => {
    const store = fresh()
    const id = store.getState().addPhase()
    store.getState().updatePhase(id, { end: '' })
    expect(() => store.getState().addPhase()).not.toThrow()
    expect(selectActive(store.getState()).phases[1]?.start).toBe(todayISO())
  })
  it('movePhase reorders and ignores out-of-range moves', () => {
    const store = fresh()
    const a = store.getState().addPhase()
    const b = store.getState().addPhase()
    store.getState().movePhase(a, 1)
    expect(selectActive(store.getState()).phases.map((p) => p.id)).toEqual([b, a])
    store.getState().movePhase(a, 1)
    expect(selectActive(store.getState()).phases.map((p) => p.id)).toEqual([b, a])
  })
  it('removePhase and updatePhase bump updatedAt', () => {
    const store = fresh()
    const before = selectActive(store.getState()).updatedAt
    const id = store.getState().addPhase()
    expect(selectActive(store.getState()).updatedAt).not.toBe(before)
    store.getState().updatePhase(id, { name: 'X' })
    expect(selectActive(store.getState()).phases[0]?.name).toBe('X')
    store.getState().removePhase(id)
    expect(selectActive(store.getState()).phases).toEqual([])
  })
})

describe('shiftPhase', () => {
  it('shiftPhase moves the phase and all its tasks', () => {
    const store = fresh()
    const id = store.getState().addPhase({ start: '2026-09-10', end: '2026-09-20' })
    const t1 = store.getState().addTask(id)
    const t2 = store.getState().addTask(id)
    store.getState().updateTask(id, t1, { start: '2026-09-08', end: '2026-09-12' })
    store.getState().updateTask(id, t2, { start: '2026-09-15', end: '2026-09-25' })
    let changes = 0
    const unsub = store.subscribe(() => changes++)
    store.getState().shiftPhase(id, 3)
    expect(changes).toBe(1)
    const p = selectActive(store.getState()).phases[0]
    expect([p?.start, p?.end]).toEqual(['2026-09-13', '2026-09-23'])
    expect(p?.tasks.map((t) => [t.start, t.end])).toEqual([
      ['2026-09-11', '2026-09-15'],
      ['2026-09-18', '2026-09-28'],
    ])
    store.getState().shiftPhase(id, 0)
    store.getState().shiftPhase('nope', 2)
    expect(changes).toBe(1)
    unsub()
  })
})

describe('tasks', () => {
  it('addTask defaults to the phase start + 4 days', () => {
    const store = fresh()
    const p = store.getState().addPhase()
    const t = store.getState().addTask(p)
    const phase = selectActive(store.getState()).phases[0]
    expect(phase?.tasks[0]).toMatchObject({
      id: t,
      start: phase?.start,
      end: addDay(phase?.start ?? '', 4),
    })
  })
  it('addTask does not throw when the phase start is invalid', () => {
    const store = fresh()
    const p = store.getState().addPhase()
    store.getState().updatePhase(p, { start: '2026-' })
    expect(() => store.getState().addTask(p)).not.toThrow()
  })
  it('removeTask removes only that task', () => {
    const store = fresh()
    const p = store.getState().addPhase()
    const t1 = store.getState().addTask(p)
    const t2 = store.getState().addTask(p)
    store.getState().removeTask(p, t1)
    expect(selectActive(store.getState()).phases[0]?.tasks.map((t) => t.id)).toEqual([t2])
  })
  it('updateTask and moveTask work', () => {
    const store = fresh()
    const p = store.getState().addPhase()
    const t1 = store.getState().addTask(p)
    const t2 = store.getState().addTask(p)
    store.getState().updateTask(p, t1, { name: 'N' })
    store.getState().moveTask(p, t1, 1)
    const tasks = selectActive(store.getState()).phases[0]?.tasks
    expect(tasks?.map((t) => t.id)).toEqual([t2, t1])
    expect(tasks?.[1]?.name).toBe('N')
  })
})

describe('milestones', () => {
  it('defaults to the last phase end, else today', () => {
    const store = fresh()
    const m0 = store.getState().addMilestone()
    expect(selectActive(store.getState()).milestones[0]?.date).toBe(todayISO())
    store.getState().removeMilestone(m0)
    store.getState().addPhase()
    store.getState().addMilestone()
    const s = selectActive(store.getState())
    expect(s.milestones[0]?.date).toBe(s.phases[0]?.end)
  })
  it('updateMilestone works', () => {
    const store = fresh()
    const m = store.getState().addMilestone()
    store.getState().updateMilestone(m, { name: 'Go' })
    expect(selectActive(store.getState()).milestones[0]?.name).toBe('Go')
  })
})

describe('schedules', () => {
  it('deleteSchedule on the only schedule leaves one fresh sample, active', () => {
    const store = fresh()
    store.getState().deleteSchedule('a')
    const s = store.getState()
    expect(s.order).toHaveLength(1)
    expect(Object.keys(s.schedules)).toHaveLength(1)
    expect(s.activeId).toBe(s.order[0])
    expect(s.activeId).not.toBe('sample-schedule')
    expect(s.activeId).not.toBe('a')
    expect(selectActive(s).phases.length).toBeGreaterThan(0)
  })
  it('deleting the active schedule activates a neighbor', () => {
    const store = fresh()
    const b = store.getState().createSchedule()
    expect(store.getState().activeId).toBe(b)
    store.getState().deleteSchedule(b)
    expect(store.getState().activeId).toBe('a')
    expect(store.getState().order).toEqual(['a'])
  })
  it('duplicateSchedule copies deeply with a new id and becomes active', () => {
    const store = fresh()
    const p = store.getState().addPhase()
    const d = store.getState().duplicateSchedule('a')
    expect(d).not.toBe('a')
    expect(store.getState().activeId).toBe(d)
    expect(store.getState().order).toEqual(['a', d])
    store.getState().updatePhase(p, { name: 'changed' })
    expect(store.getState().schedules[d]?.phases[0]?.name).toBe('changed')
    expect(store.getState().schedules.a?.phases[0]?.name).toBe('Phase 1')
  })
  it('setActive ignores unknown ids', () => {
    const store = fresh()
    store.getState().setActive('zzz')
    expect(store.getState().activeId).toBe('a')
  })
  it('updateSettings patches the active schedule', () => {
    const store = fresh()
    store.getState().updateSettings({ title: 'T' })
    expect(selectActive(store.getState())).toMatchObject({ title: 'T' })
  })
  it('setLocale changes the app language, not the schedules', () => {
    const store = fresh()
    const before = store.getState().schedules
    store.getState().setLocale('fr')
    expect(selectLocale(store.getState())).toBe('fr')
    expect(store.getState().schedules).toBe(before)
    expect('locale' in selectActive(store.getState())).toBe(false)
  })
  it('a new schedule inherits nothing language-related', () => {
    const store = fresh()
    store.getState().setLocale('es')
    const id = store.getState().createSchedule()
    expect('locale' in (store.getState().schedules[id] ?? {})).toBe(false)
  })
  it('deleting the last schedule seeds a sample in the app language', () => {
    const store = fresh()
    store.getState().setLocale('fr')
    store.getState().deleteSchedule('a')
    expect(selectActive(store.getState()).title).toBe(sampleSchedule('fr').title)
  })
  it('importSchedule assigns a new id and becomes active', () => {
    const store = fresh()
    const src = sampleSchedule('en')
    const id = store.getState().importSchedule(src)
    expect(id).not.toBe(src.id)
    expect(store.getState().activeId).toBe(id)
    expect(store.getState().schedules[id]?.id).toBe(id)
    const id2 = store.getState().importSchedule(src)
    expect(id2).not.toBe(id)
  })
})

function addDay(s: string, n: number): string {
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y ?? 0, (m ?? 1) - 1, (d ?? 1) + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`
}

describe('localized defaults', () => {
  it('names new phases, tasks and milestones in the app locale', () => {
    const store = fresh()
    store.getState().setLocale('pt-BR')
    store.getState().addPhase()
    store.getState().addPhase()
    const p3 = store.getState().addPhase()
    store.getState().addTask(p3)
    store.getState().addMilestone()
    const s = selectActive(store.getState())
    expect(s.phases[2]?.name).toBe('Fase 3')
    expect(s.phases[2]?.tasks[0]?.name).toBe('Tarefa 1')
    expect(s.milestones[0]?.name).toBe('Marco')
  })
  it('uses French names', () => {
    const store = fresh()
    store.getState().setLocale('fr')
    const p = store.getState().addPhase()
    store.getState().addTask(p)
    store.getState().addMilestone()
    const s = selectActive(store.getState())
    expect(s.phases[0]?.tasks[0]?.name).toBe('Tâche 1')
    expect(s.milestones[0]?.name).toBe('Jalon')
  })
})

describe('initial language', () => {
  afterEach(() => vi.unstubAllGlobals())
  it.each([
    ['pt-PT', 'pt-BR'],
    ['es-MX', 'es'],
    ['fr-CA', 'fr'],
    ['en-GB', 'en'],
    ['de-DE', 'en'],
  ])('fresh data from navigator.language %s uses %s', (lang, expected) => {
    vi.stubGlobal('navigator', { language: lang })
    const d = freshData()
    expect(d.locale).toBe(expected)
    expect(Object.values(d.schedules)[0]?.title).toBe(sampleSchedule(expected as 'en').title)
  })
})

describe('updateCalendar', () => {
  it('changes only the given field in one store update', () => {
    const store = fresh()
    const before = selectActive(store.getState()).calendar
    let n = 0
    store.subscribe(() => n++)
    store.getState().updateCalendar({ monthsPerRow: 2 })
    expect(n).toBe(1)
    expect(selectActive(store.getState()).calendar).toEqual({ ...before, monthsPerRow: 2 })
  })
  it('new schedules get the default calendar', () => {
    const store = fresh()
    store.getState().updateCalendar({ dayStyle: 'highlighter' })
    store.getState().createSchedule()
    expect(selectActive(store.getState()).calendar.dayStyle).toBe('squares')
  })
})

describe('updateGantt', () => {
  it('sets the week label mode on the active schedule', () => {
    const store = fresh()
    store.getState().updateGantt({ weekLabels: 'project' })
    expect(selectActive(store.getState()).gantt.weekLabels).toBe('project')
  })
  it('new schedules get the default gantt settings', () => {
    const store = fresh()
    store.getState().updateGantt({ weekLabels: 'project' })
    store.getState().createSchedule()
    expect(selectActive(store.getState()).gantt).toEqual({ weekLabels: 'month' })
  })
})
