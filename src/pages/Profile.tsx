import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export default function Profile() {
  const { user, profile, loading, refreshProfile } = useAuth()
  const [form, setForm] = useState({ username: '', country: '', bio: '' })
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    if (profile) setForm({ username: profile.username ?? '', country: profile.country ?? '', bio: profile.bio ?? '' })
  }, [profile])

  if (loading) return null
  if (!user || !supabase) return <Navigate to="/login" replace />

  const save = async () => {
    const { error } = await supabase!.from('profiles').update(form).eq('id', user.id)
    setStatus(error ? error.message : 'Saved ✓')
    if (!error) refreshProfile()
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-bold">Profile</h1>
      <div className="card space-y-3">
        <label className="block text-sm">
          Username
          <input className="input mt-1" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </label>
        <label className="block text-sm">
          Country
          <input className="input mt-1" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
        </label>
        <label className="block text-sm">
          Bio
          <textarea className="input mt-1 h-24" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </label>
        {status && <p className="text-sm text-slate-300">{status}</p>}
        <button className="btn-primary w-full" onClick={save}>Save</button>
      </div>
    </div>
  )
}
