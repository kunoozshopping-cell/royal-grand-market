import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'
import './styles.redesign.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary label="RGM">
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
