import '@fontsource/cormorant-garamond/cyrillic-500.css'
import '@fontsource/cormorant-garamond/cyrillic-600.css'
import '@fontsource/cormorant-garamond/cyrillic-500-italic.css'
import '@fontsource/cormorant-garamond/cyrillic-600-italic.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import '@fontsource/cormorant-garamond/latin-600-italic.css'
import '@fontsource/manrope/cyrillic-400.css'
import '@fontsource/manrope/cyrillic-500.css'
import '@fontsource/manrope/cyrillic-600.css'
import '@fontsource/manrope/cyrillic-700.css'
import '@fontsource/manrope/latin-400.css'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/App'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import './index.css'

// iOS standalone (Home Screen) with a translucent status bar reports a viewport
// shorter than the screen, which leaves an empty strip under the tab bar.
// Pin the app height to the physical screen height there.
function fixStandaloneHeight() {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  const standalone = nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.userAgent.includes('Macintosh') && nav.maxTouchPoints > 1)
  if (!standalone || !ios) return
  const apply = () => {
    const portrait = window.matchMedia('(orientation: portrait)').matches
    const long = Math.max(window.screen.width, window.screen.height)
    const short = Math.min(window.screen.width, window.screen.height)
    const height = portrait ? long : short
    if (height > window.innerHeight) document.documentElement.style.setProperty('--app-height', `${height}px`)
    else document.documentElement.style.removeProperty('--app-height')
  }
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', () => setTimeout(apply, 300))
}
fixStandaloneHeight()

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}
