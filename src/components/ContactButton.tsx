// 💬 Contact: lets players request a feature, suggest a change or report a bug, by email
// or WhatsApp, with the page and device details attached to bug reports automatically.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { CONTACT, SITE_NAME, SUPPORT } from '../config'
import { LIVE_GAMES, gameForPath } from '../platform/registry'
import { useAuth } from '../lib/auth'

const KINDS = [
  { key: 'feature', icon: '💡', label: 'Feature request', hint: 'A new game, mode or option you would love', placeholder: 'I would love…' },
  { key: 'change', icon: '✏️', label: 'Change', hint: 'Something that should work or look different', placeholder: 'It would be better if…' },
  { key: 'bug', icon: '🐞', label: 'Bug report', hint: 'Something broke or looks wrong', placeholder: 'What happened, and what did you expect?' },
  { key: 'other', icon: '💬', label: 'Other', hint: 'Questions, praise, anything', placeholder: 'Hi!…' },
] as const
type Kind = (typeof KINDS)[number]['key']

export default function ContactButton({ className = '', variant = 'chip' }: { className?: string; variant?: 'chip' | 'primary' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={variant === 'primary' ? `btn-primary ${className}` : `btn whitespace-nowrap border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-sky-400 hover:bg-sky-500/20 ${className}`}
        title="Request a feature, suggest a change or report a bug"
      >
        💬 <span className={variant === 'chip' ? 'hidden sm:inline' : ''}>Contact us</span>
      </button>
      {open && createPortal(<ContactDialog onClose={() => setOpen(false)} />, document.fullscreenElement ?? document.body)}
    </>
  )
}

function ContactDialog({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation()
  const { profile, user } = useAuth()
  const [kind, setKind] = useState<Kind>('feature')
  const [game, setGame] = useState(gameForPath(pathname)?.key ?? '')
  const [msg, setMsg] = useState('')
  const [name, setName] = useState(profile?.username ?? '')
  const [copied, setCopied] = useState(false)
  const k = KINDS.find((x) => x.key === kind)!

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const gameName = LIVE_GAMES.find((g) => g.key === game)?.name
  const subject = `[${SITE_NAME}] ${k.label}${gameName ? ` · ${gameName}` : ''}`
  const body = [
    `${k.icon} ${k.label}${gameName ? ` (${gameName})` : ''}`,
    '',
    msg.trim(),
    '',
    `From: ${name || 'anonymous'}${user ? ` (signed in as ${profile?.username ?? 'player'})` : ''}`,
    ...(kind === 'bug' ? ['', '— Details —', `Page: ${location.href}`, `Screen: ${window.innerWidth}×${window.innerHeight}`, `Browser: ${navigator.userAgent}`] : []),
  ].join('\n')
  const ready = msg.trim().length >= 3

  const copy = async () => {
    await navigator.clipboard.writeText(`${subject}\n\n${body}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="page-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Contact us">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">💬 Contact us</h2>
            <p className="text-sm text-slate-400">Tell us what to build next, what to change, or what went wrong. {CONTACT.replyNote}</p>
          </div>
          <button onClick={onClose} className="text-2xl text-slate-400 hover:text-slate-50" aria-label="Close">×</button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="What is it about?">
          {KINDS.map((x) => (
            <button
              key={x.key}
              role="radio"
              aria-checked={kind === x.key}
              onClick={() => setKind(x.key)}
              className={`rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 ${kind === x.key ? 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/30' : 'border-slate-700 hover:border-slate-500'}`}
            >
              <span className="text-2xl">{x.icon}</span>
              <span className="block text-sm font-semibold">{x.label}</span>
              <span className="block text-[11px] text-slate-400">{x.hint}</span>
            </button>
          ))}
        </div>

        <label className="mb-3 block text-sm">
          <span className="mb-1 block text-slate-300">Which game? <span className="text-slate-500">(optional)</span></span>
          <select className="input" value={game} onChange={(e) => setGame(e.target.value)}>
            <option value="">The whole site / not a game</option>
            {LIVE_GAMES.map((g) => <option key={g.key} value={g.key}>{g.emoji} {g.name}</option>)}
          </select>
        </label>
        <label className="mb-3 block text-sm">
          <span className="mb-1 block text-slate-300">Your message</span>
          <textarea className="input h-32" maxLength={2000} placeholder={k.placeholder} value={msg} onChange={(e) => setMsg(e.target.value)} autoFocus />
        </label>
        <label className="mb-4 block text-sm">
          <span className="mb-1 block text-slate-300">Your name <span className="text-slate-500">(optional)</span></span>
          <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="So we know who to thank" />
        </label>
        {kind === 'bug' && <p className="mb-3 rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-400">🔧 The page address, screen size and browser are added to bug reports so we can reproduce the problem.</p>}

        <div className="grid gap-2 sm:grid-cols-2">
          {CONTACT.email && (
            <a
              className={`btn-primary ${ready ? '' : 'pointer-events-none opacity-50'}`}
              href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
              aria-disabled={!ready}
            >
              ✉️ Send by email
            </a>
          )}
          <a
            className={`btn border border-green-600/50 bg-green-600/15 text-green-500 hover:bg-green-600/25 ${ready ? '' : 'pointer-events-none opacity-50'}`}
            href={`https://wa.me/${SUPPORT.phone}?text=${encodeURIComponent(`${subject}\n\n${body}`)}`}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!ready}
          >
            🟢 Send on WhatsApp
          </a>
          <button className={`btn-ghost ${CONTACT.email ? 'sm:col-span-2' : ''}`} disabled={!ready} onClick={copy}>
            {copied ? 'Copied ✓' : '📋 Copy message'}
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">
          Or message {SUPPORT.phoneDisplay} on <a className="text-sky-400 hover:underline" href={`https://t.me/+${SUPPORT.phone}`} target="_blank" rel="noreferrer">Telegram</a>
          {CONTACT.email && <> · <a className="text-sky-400 hover:underline" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></>}
        </p>
      </div>
    </div>
  )
}
