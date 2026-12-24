import { useState, type FormEvent } from 'react'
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
    if (error) setMessage({ type: 'error', text: error.message })
    else if (mode === 'signup') setMessage({ type: 'info', text: 'Check your email to confirm your account.' })
  }

  const google = () => supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: siteUrl(next) } })

  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-4">
        <h1 className="text-2xl font-bold">{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
        <button className="btn-ghost w-full py-2.5" onClick={google}>Continue with Google</button>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />or<div className="h-px flex-1 bg-slate-800" />
        </div>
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
