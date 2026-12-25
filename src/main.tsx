import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './lib/auth.tsx'
import { ThemeProvider, applyTheme, loadPrefs } from './lib/theme.tsx'
import { registerOffline } from './platform/offline/offline.ts'
import { flushScoreQueue } from './lib/social.ts'

// Supabase sends auth errors (e.g. an expired email link) back as #error=… on any page.
// Show them on the sign-in page, which explains what to do and can resend the email.
{
  const h = new URLSearchParams(window.location.hash.slice(1))
  if (h.get('error_description') || h.get('error_code')) {
    const q = new URLSearchParams({ auth_error: h.get('error_code') ?? h.get('error') ?? 'error', auth_msg: h.get('error_description') ?? '' })
    window.history.replaceState(null, '', `${import.meta.env.BASE_URL}login?${q}`)
  }
}

// Paint the saved theme before React renders, so there is no flash of the default one.
applyTheme(loadPrefs())

// Offline play: service worker, downloaded games, and scores saved while offline.
registerOffline()
window.addEventListener('online', () => void flushScoreQueue())
window.setTimeout(() => void flushScoreQueue(), 5000)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AuthProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
