import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/tokens.css'
import './styles/app.css'
import { loadData, STORAGE_KEY, safeStorage, startAutosave } from './store/persistence'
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
  // applying a remote change cannot ping-pong between tabs.
  window.addEventListener('storage', (e) => {
    if (e.storageArea !== storage || e.key !== STORAGE_KEY || !e.newValue) return
    const data = loadData(storage)
    if (data) appStore.setState(data)
  })
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
