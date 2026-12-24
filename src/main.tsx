import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/tokens.css'
import './styles/app.css'
import { safeStorage, startAutosave } from './store/persistence'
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
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
