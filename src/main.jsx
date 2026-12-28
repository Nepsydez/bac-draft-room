import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.jsx'
import './styles/base.css'
import './styles/pitch.css'
import './styles/room.css'
import './styles/pages.css'
import './styles/print.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Page changes are applied at once, so they can cross-fade. See lib/motion.js. */}
    <HashRouter useTransitions={false}>
      <App />
    </HashRouter>
  </StrictMode>,
)
