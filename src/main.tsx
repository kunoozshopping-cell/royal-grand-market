import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'
import './styles.redesign.css'

// After a new deploy, a tab that was opened earlier still asks for the old screen files
// (e.g. ShopScreen-<oldhash>.js), which no longer exist. Vite reports that here: reload once
// so the browser picks up the new version instead of leaving the Buy tab blank.
window.addEventListener('vite:preloadError', () => {
  const key = 'rgm-reload-after-deploy'
  let last = 0
  try {
    last = Number(sessionStorage.getItem(key) || 0)
    sessionStorage.setItem(key, String(Date.now()))
  } catch {
    /* storage blocked: still reload once below */
  }
  if (Date.now() - last > 30000) window.location.reload()
})

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary label="RGM">
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}
