import { StrictMode, useCallback, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import IntroSplash from './IntroSplash'
import './styles.css'

function Root() {
  const [showIntro, setShowIntro] = useState(true)
  const hideIntro = useCallback(() => setShowIntro(false), [])

  return (
    <>
      <App />
      {showIntro && <IntroSplash onDone={hideIntro} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker registration failed:', err)
    })
  })
}
