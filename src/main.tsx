import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './preferences.css'

const root = document.getElementById('root')
if (!root) throw new Error('The page is missing its React root.')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
