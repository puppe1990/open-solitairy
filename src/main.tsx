import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Offline support is progressive; a failed registration must not break the game.
    })
  })
}

const standaloneNavigator = navigator as Navigator & { standalone?: boolean }
const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches || standaloneNavigator.standalone === true

if (isStandalone) {
  // Locked orientation is progressive: the manifest already asks for portrait, and
  // browsers without Screen Orientation support simply keep following the device.
  void screen.orientation?.lock?.('portrait')?.catch(() => {})
}
