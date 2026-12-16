import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

// Solicitar almacenamiento persistente para que el navegador no borre los datos.
if (navigator.storage?.persist) {
  navigator.storage.persisted?.().then((persisted) => {
    if (!persisted) navigator.storage.persist().catch(() => undefined)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
