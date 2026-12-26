import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleSchedule } from '../model/samples'
import { type AppData, loadData, STORAGE_KEY, safeStorage, startAutosave } from './persistence'
import { createAppStore } from './store'

function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  }
}

function data(): AppData {
  const s = sampleSchedule('en')
  return { version: 1, schedules: { [s.id]: s }, order: [s.id], activeId: s.id, locale: 'en' }
}

describe('loadData', () => {
  it('returns null for an empty store', () => {
    expect(loadData(memoryStorage())).toBeNull()
  })
  it('returns null for invalid JSON', () => {
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, '{')
    expect(loadData(st)).toBeNull()
  })
  it('returns null for a wrong version', () => {
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, '{"version":7}')
    expect(loadData(st)).toBeNull()
  })
  it('returns null when activeId is not in schedules', () => {
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify({ ...data(), activeId: 'nope' }))
    expect(loadData(st)).toBeNull()
  })
  it('returns null when a schedule is malformed', () => {
    const d = data()
    const st = memoryStorage()
    st.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...d, schedules: { [d.activeId]: { id: d.activeId } } }),
    )
    expect(loadData(st)).toBeNull()
  })
  it('repairs an order that references a missing schedule', () => {
    const d = data()
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify({ ...d, order: ['ghost'] }))
    expect(loadData(st)?.order).toEqual([d.activeId])
  })
  it('round-trips valid data', () => {
    const d = data()
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(d))
    expect(loadData(st)).toEqual(d)
  })
  it('keeps fields an older tab dropped from the current state, by schedule id', () => {
    const cur = data()
    const id = cur.activeId
    const calendar = { dayStyle: 'highlighter', monthsPerRow: 2, from: '2026-01', until: null }
    cur.schedules[id] = { ...cur.schedules[id], calendar } as AppData['schedules'][string]
    // An older build saved: no calendar on the schedule, and a newer title.
    const raw = JSON.parse(JSON.stringify(cur))
    delete raw.schedules[id].calendar
    raw.schedules[id].title = 'From old tab'
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(raw))
    const loaded = loadData(st, cur)
    expect(loaded?.schedules[id]?.calendar).toEqual(calendar)
    expect(loaded?.schedules[id]?.title).toBe('From old tab')
  })
  it('keeps a non-default gantt setting when the stored schedule lacks gantt', () => {
    const cur = data()
    const id = cur.activeId
    cur.schedules[id] = {
      ...cur.schedules[id],
      gantt: { weekLabels: 'project' },
    } as AppData['schedules'][string]
    const raw = JSON.parse(JSON.stringify(cur))
    delete raw.schedules[id].gantt
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(raw))
    expect(loadData(st, cur)?.schedules[id]?.gantt).toEqual({ weekLabels: 'project' })
  })
  it('uses defaults for a missing field when the current state lacks that schedule', () => {
    const d = data()
    const raw = JSON.parse(JSON.stringify(d))
    delete raw.schedules[d.activeId].calendar
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(raw))
    const other = { ...d, schedules: {} }
    expect(loadData(st, other)?.schedules[d.activeId]?.calendar.monthsPerRow).toBe(4)
  })
  it('loads older data that still has weekStartsOn, dropping the field', () => {
    const d = data()
    const raw = JSON.parse(JSON.stringify(d))
    raw.schedules[d.activeId].weekStartsOn = 1
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(raw))
    expect(loadData(st)?.schedules[d.activeId]).toEqual(d.schedules[d.activeId])
  })
  it('loads stored schedules lacking calendar with the defaults', () => {
    const d = data()
    const raw = JSON.parse(JSON.stringify(d))
    delete raw.schedules[d.activeId].calendar
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(raw))
    expect(loadData(st)?.schedules[d.activeId]?.calendar).toEqual({
      dayStyle: 'squares',
      monthsPerRow: 4,
      from: null,
      until: null,
    })
  })
  it('migrates old data: the active schedule locale becomes the app locale', () => {
    const d = data()
    const { locale: _l, ...rest } = d
    const old = {
      ...rest,
      schedules: { [d.activeId]: { ...d.schedules[d.activeId], locale: 'fr' } },
    }
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(old))
    const loaded = loadData(st)
    expect(loaded?.locale).toBe('fr')
    expect('locale' in (loaded?.schedules[d.activeId] ?? {})).toBe(false)
  })
  it('migrates old data without any valid locale to the detected one', () => {
    vi.stubGlobal('navigator', { language: 'es-AR' })
    const d = data()
    const { locale: _l, ...rest } = d
    const st = memoryStorage()
    st.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...rest,
        schedules: { [d.activeId]: { ...d.schedules[d.activeId], locale: 'xx' } },
      }),
    )
    expect(loadData(st)?.locale).toBe('es')
    st.setItem(STORAGE_KEY, JSON.stringify(rest))
    expect(loadData(st)?.locale).toBe('es')
    vi.unstubAllGlobals()
  })
  it('keeps a stored top-level locale over a legacy schedule one', () => {
    const d = data()
    const st = memoryStorage()
    st.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...d,
        locale: 'pt-BR',
        schedules: { [d.activeId]: { ...d.schedules[d.activeId], locale: 'fr' } },
      }),
    )
    expect(loadData(st)?.locale).toBe('pt-BR')
  })
  it('setLocale is autosaved', () => {
    vi.useFakeTimers()
    const st = memoryStorage()
    const store = createAppStore(data())
    startAutosave(store, st)
    store.getState().setLocale('es')
    vi.advanceTimersByTime(500)
    const saved = JSON.parse(st.getItem(STORAGE_KEY) ?? '')
    expect(saved.locale).toBe('es')
    expect(saved.version).toBe(1)
    expect(loadData(st)?.locale).toBe('es')
    vi.useRealTimers()
  })
  it('returns null when storage throws', () => {
    const st = memoryStorage()
    st.getItem = () => {
      throw new Error('denied')
    }
    expect(loadData(st)).toBeNull()
  })
})

describe('startAutosave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('writes once after 500 ms for three rapid edits', () => {
    const st = memoryStorage()
    const spy = vi.spyOn(st, 'setItem')
    const store = createAppStore(data())
    startAutosave(store, st)
    store.getState().updateSettings({ title: 'a' })
    store.getState().updateSettings({ title: 'ab' })
    store.getState().updateSettings({ title: 'abc' })
    vi.advanceTimersByTime(499)
    expect(spy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(spy).toHaveBeenCalledTimes(1)
    const saved = JSON.parse(st.getItem(STORAGE_KEY) ?? '')
    expect(saved.schedules[saved.activeId].title).toBe('abc')
    expect(saved.setActive).toBeUndefined()
  })

  it('dispose flushes a pending edit and stops further writes', () => {
    const st = memoryStorage()
    const spy = vi.spyOn(st, 'setItem')
    const store = createAppStore(data())
    const auto = startAutosave(store, st)
    store.getState().updateSettings({ title: 'x' })
    auto.dispose()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(JSON.parse(st.getItem(STORAGE_KEY) ?? '').schedules[data().activeId].title).toBe('x')
    store.getState().updateSettings({ title: 'y' })
    vi.advanceTimersByTime(1000)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('flush writes immediately once and the timer does not write again', () => {
    const st = memoryStorage()
    const spy = vi.spyOn(st, 'setItem')
    const store = createAppStore(data())
    const auto = startAutosave(store, st)
    store.getState().updateSettings({ title: 'x' })
    auto.flush()
    expect(spy).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('flush and dispose do not write when nothing is pending', () => {
    const st = memoryStorage()
    const spy = vi.spyOn(st, 'setItem')
    const auto = startAutosave(createAppStore(data()), st)
    auto.flush()
    auto.dispose()
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not throw when storage is full', () => {
    const st = memoryStorage()
    st.setItem = () => {
      throw new Error('quota')
    }
    const store = createAppStore(data())
    startAutosave(store, st)
    store.getState().updateSettings({ title: 'x' })
    expect(() => vi.advanceTimersByTime(500)).not.toThrow()
  })
})

describe('safeStorage', () => {
  afterEach(() => vi.restoreAllMocks())
  it('returns null when the localStorage getter throws', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(safeStorage()).toBeNull()
  })
  it('returns the storage when available', () => {
    expect(safeStorage()).toBe(globalThis.localStorage)
  })
})

describe('loadData hardening', () => {
  it('repairs an order with duplicates instead of discarding the data', () => {
    const d = data()
    const s2 = { ...sampleSchedule('en'), id: 'other' }
    const bad = { ...d, schedules: { ...d.schedules, other: s2 }, order: [d.activeId, d.activeId] }
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(bad))
    const loaded = loadData(st)
    expect(loaded?.order).toEqual([d.activeId, 'other'])
    expect(Object.keys(loaded?.schedules ?? {})).toHaveLength(2)
  })
  it('sanitizes stored schedules', () => {
    const d = data()
    const s = d.schedules[d.activeId] as unknown as Record<string, unknown>
    s.extra = 1
    ;((s.phases as Record<string, unknown>[])[0] as Record<string, unknown>).color = 'nope'
    const st = memoryStorage()
    st.setItem(STORAGE_KEY, JSON.stringify(d))
    const loaded = loadData(st)
    const ls = loaded?.schedules[d.activeId]
    expect(ls).not.toHaveProperty('extra')
    expect(ls?.phases[0]?.color).toMatch(/^#[0-9A-F]{6}$/)
  })
})
