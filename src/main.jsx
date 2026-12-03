import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { LocalStudy } from './App.jsx'
import SharedStudy from './components/SharedStudy.jsx'
import { readInvitation, sharedApi } from './utils/sharedApi.js'

const invitation = readInvitation()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {sharedApi ? <SharedStudy initialInvitation={invitation} /> : <LocalStudy />}
  </StrictMode>,
)
