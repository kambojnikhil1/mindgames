import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { SUPPORT } from '../config'

/** Small "Support" button that opens a dialog with UPI / WhatsApp / Telegram details. */
export default function SupportButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className={`btn border border-pink-500/40 bg-pink-500/10 whitespace-nowrap px-3 py-1.5 text-pink-500 hover:bg-pink-500/20 ${className}`}>
        ❤ Support
      </button>
      {open && createPortal(<SupportDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function SupportDialog({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState<string | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const upiLink = SUPPORT.upiId
    ? `upi://pay?pa=${encodeURIComponent(SUPPORT.upiId)}&pn=${encodeURIComponent(SUPPORT.payeeName)}&cu=INR&tn=${encodeURIComponent('Support MindGames')}`
    : null

  useEffect(() => {
    if (upiLink) import('qrcode').then((q) => q.default.toDataURL(upiLink, { margin: 1, width: 220 })).then(setQr)
  }, [upiLink])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const copy = async (text: string, what: string) => {
    await navigator.clipboard.writeText(text)
    setCopied(what)
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="card w-full max-w-sm space-y-4 bg-slate-900 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Support">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">❤ Support MindGames</h2>
            <p className="text-sm text-slate-400">If this helps you improve, any contribution keeps it growing. Thank you!</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-50" aria-label="Close">✕</button>
        </div>

        <div className="rounded-xl bg-slate-950/60 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">UPI</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="font-mono text-lg">{SUPPORT.upiId || SUPPORT.phoneDisplay}</span>
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => copy(SUPPORT.upiId || SUPPORT.phone.replace(/^91/, ''), 'upi')}>
              {copied === 'upi' ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
          {!SUPPORT.upiId && <p className="mt-1 text-xs text-slate-500">Pay to this mobile number from any UPI app (GPay, PhonePe, Paytm…).</p>}
          {qr && <img src={qr} alt="UPI QR code" className="mx-auto mt-3 rounded-lg bg-white p-1" />}
          {upiLink && (
            <a href={upiLink} className="btn-primary mt-3 w-full">
              Pay with UPI app
            </a>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a href={`https://wa.me/${SUPPORT.phone}`} target="_blank" rel="noreferrer" className="btn border border-green-600/50 bg-green-600/15 text-green-200 hover:bg-green-600/25">
            WhatsApp
          </a>
          <a href={`https://t.me/+${SUPPORT.phone}`} target="_blank" rel="noreferrer" className="btn border border-sky-600/50 bg-sky-600/15 text-sky-200 hover:bg-sky-600/25">
            Telegram
          </a>
        </div>
        <p className="text-center text-xs text-slate-500">Contact: {SUPPORT.phoneDisplay}</p>
      </div>
    </div>
  )
}
