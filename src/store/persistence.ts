import { detectLocale, isLocale } from '../i18n/i18n'
import type { Locale, Schedule } from '../model/types'
import { isSchedule, sanitizeSchedule } from '../model/validate'

export interface AppData {
  version: 1
  schedules: Record<string, Schedule>
  order: string[]
  activeId: string
  locale: Locale
}

export const STORAGE_KEY = 'timespan:v1'

function isAppData(v: unknown): v is AppData {
  if (typeof v !== 'object' || v === null) return false
  const d = v as Record<string, unknown>
  if (d.version !== 1 || typeof d.activeId !== 'string') return false
  if (typeof d.schedules !== 'object' || d.schedules === null || Array.isArray(d.schedules))
    return false
  if (!Array.isArray(d.order) || !d.order.every((id) => typeof id === 'string')) return false
  const schedules = d.schedules as Record<string, unknown>
  const ids = Object.keys(schedules)
  return (
    ids.length > 0 &&
    ids.every((id) => {
      const s = schedules[id]
      return isSchedule(s) && s.id === id
    }) &&
    ids.includes(d.activeId)
  )
}

/** Keeps the stored order, minus duplicates and unknown ids, then appends any schedule it missed. */
function repairOrder(order: string[], ids: string[]): string[] {
  const kept = [...new Set(order)].filter((id) => ids.includes(id))
  return [...kept, ...ids.filter((id) => !kept.includes(id))]
}

/**
 * Copies `prev`'s value for every field a stored schedule lacks. A tab running an older
 * version saves schedules without the fields it doesn't know; without this, applying its
 * save would reset those fields to their defaults here.
 */
function keepMissingFields(stored: Schedule, prev: Schedule | undefined): Schedule {
  if (!prev) return stored
  const kept = { ...stored } as Record<string, unknown>
  for (const [k, v] of Object.entries(prev)) if (!(k in kept)) kept[k] = v
  return kept as unknown as Schedule
}

/** Pass `prev` (this tab's state) when applying another tab's save. */
export function loadData(storage: Storage, prev?: AppData): AppData | null {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return null
    const v: unknown = JSON.parse(raw)
    if (!isAppData(v)) return null
    // Older data kept the language per schedule: adopt the active schedule's.
    const legacy = (v.schedules[v.activeId] as { locale?: unknown }).locale
    const stored = (v as { locale?: unknown }).locale
    return {
      version: 1,
      schedules: Object.fromEntries(
        Object.entries(v.schedules).map(([id, s]) => [
          id,
          sanitizeSchedule(keepMissingFields(s, prev?.schedules[id])),
        ]),
      ),
      order: repairOrder(v.order, Object.keys(v.schedules)),
      activeId: v.activeId,
      locale: isLocale(stored) ? stored : isLocale(legacy) ? legacy : detectLocale(),
    }
  } catch {
    return null
  }
}

interface Saveable {
  getState(): AppData
  subscribe(listener: (state: AppData, prev: AppData) => void): () => void
}

export function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export interface Autosave {
  flush(): void
  dispose(): void
}

export function startAutosave(store: Saveable, storage: Storage, delayMs = 500): Autosave {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending = false
  const flush = () => {
    clearTimeout(timer)
    if (!pending) return
    pending = false
    const { version, schedules, order, activeId, locale } = store.getState()
    try {
      const json = JSON.stringify({ version, schedules, order, activeId, locale })
      // Skip identical writes so cross-tab sync cannot echo back and forth.
      if (storage.getItem(STORAGE_KEY) !== json) storage.setItem(STORAGE_KEY, json)
    } catch {
      // Quota exceeded or storage disabled: keep working in memory.
    }
  }
  const unsubscribe = store.subscribe(() => {
    pending = true
    clearTimeout(timer)
    timer = setTimeout(flush, delayMs)
  })
  return {
    flush,
    dispose() {
      unsubscribe()
      flush()
    },
  }
}
