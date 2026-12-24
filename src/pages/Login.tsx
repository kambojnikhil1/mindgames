import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { siteUrl } from '../lib/paths'

export default function Login() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const next = params.get('next')?.startsWith('/') ? params.get('next')! : '/'
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const authError = params.get('auth_error')
  const [showResend, setShowResend] = useState(!!authError)
  const [notice] = useState(() =>
    authError === 'otp_expired'
      ? 'That confirmation link has expired or was already used. Enter your email below and press “Resend confirmation email” to get a new one.'
      : authError
        ? params.get('auth_msg') || 'Sign-in did not complete. Please try again.'
        : null,
  )
  // Show "Continue with Google" only when it is switched on in Supabase (Auth → Providers).
  const [googleOn, setGoogleOn] = useState(false)
  useEffect(() => {
    const url = import.meta.env.VITE_SUPABASE_URL
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY
    if (!url || !key) return
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => setGoogleOn(!!s?.external?.google))
      .catch(() => setGoogleOn(false))
  }, [])

  if (user) return <Navigate to={next} replace />
  if (!supabase) {
    return (
      <div className="card mx-auto max-w-md">
        <h1 className="mb-2 text-xl font-bold">Accounts are not set up yet</h1>
        <p className="text-sm text-slate-400">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code> to enable sign-in. You can still play as a guest.
        </p>
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { error } =
      mode === 'signin'
        ? await supabase!.auth.signInWithPassword({ email, password })
        : await supabase!.auth.signUp({
            email,
            password,
            options: { data: { username }, emailRedirectTo: siteUrl(next) },
          })
    setBusy(false)
    if (error && /confirm/i.test(error.message)) setShowResend(true)
    if (error) setMessage({ type: 'error', text: error.message })
    else if (mode === 'signup') setMessage({ type: 'info', text: 'Check your email to confirm your account.' })
  }

  const resend = async () => {
    if (!email) {
      setMessage({ type: 'error', text: 'Enter your email address first.' })
      return
    }
    setBusy(true)
    const { error } = await supabase!.auth.resend({ type: 'signup', email, options: { emailRedirectTo: siteUrl(next) } })
    setBusy(false)
    setMessage(error ? { type: 'error', text: error.message } : { type: 'info', text: 'A new confirmation email is on its way. Open the link within an hour, on this device if you can.' })
  }

  const google = async () => {
    const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: siteUrl(next) } })
    if (error) setMessage({ type: 'error', text: error.message })
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-4">
        <h1 className="text-2xl font-bold">{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
        {notice && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">{notice}</p>}
        {googleOn && (
          <>
            <button className="btn-ghost w-full py-2.5" onClick={google}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
              Continue with Google
            </button>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <div className="h-px flex-1 bg-slate-800" />or<div className="h-px flex-1 bg-slate-800" />
            </div>
          </>
        )}
        <form onSubmit={submit} className="space-y-3">
          {mode === 'signup' && (
            <input className="input" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" title="Letters, numbers and _ only" />
          )}
          <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          {message && <p className={`text-sm ${message.type === 'error' ? 'text-red-400' : 'text-emerald-300'}`}>{message.text}</p>}
          <button className="btn-primary w-full py-2.5" disabled={busy}>
            {busy ? '…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        {showResend && (
          <button className="btn-ghost w-full" onClick={resend} disabled={busy}>📧 Resend confirmation email</button>
        )}
        <p className="text-center text-sm text-slate-400">
          {mode === 'signin' ? 'New here? ' : 'Already have an account? '}
          <button className="text-emerald-400 hover:underline" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
            {mode === 'signin' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  )
}
