import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { QuickAddWindow } from './components/QuickAddWindow'
import './index.css'
import { initTheme } from './lib/theme'

initTheme()

const isQuickAdd = window.location.hash === '#quickadd'
document.documentElement.classList.toggle('quickadd', isQuickAdd)

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isQuickAdd ? <QuickAddWindow /> : <App />}</StrictMode>,
)
