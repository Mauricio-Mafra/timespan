import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/tokens.css'
import './styles/app.css'
import {
  type AppData,
  loadData,
  STORAGE_KEY,
  safeStorage,
  startAutosave,
} from './store/persistence'
import { appStore } from './store/store'

const root = document.getElementById('root')
if (!root) throw new Error('Root element not found')

const storage = safeStorage()
if (storage) {
  const autosave = startAutosave(appStore, storage)
  window.addEventListener('pagehide', autosave.flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') autosave.flush()
  })
  // Last writer wins across tabs. Autosave skips writes identical to what is stored, so
  // applying a remote change cannot ping-pong between tabs. Each tab keeps its own active
  // schedule while that schedule still exists; the language is shared.
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== storage || e.key !== STORAGE_KEY || !e.newValue) return
    const cur = appStore.getState()
    // Passing cur keeps settings an older version's tab doesn't know about.
    const data = loadData(storage, cur)
    if (!data) return
    // Skip when only activeId differs; otherwise two tabs on different schedules would
    // keep rewriting each other's activeId.
    const same = (a: Pick<AppData, 'schedules' | 'order' | 'locale'>) =>
      JSON.stringify([a.schedules, a.order, a.locale])
    if (same(cur) === same(data)) return
    appStore.setState(cur.activeId in data.schedules ? { ...data, activeId: cur.activeId } : data)
  })
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
