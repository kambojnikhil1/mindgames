import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LIVE_GAMES } from '../platform/registry'
import { ProgressRing } from '../platform/offline/OfflineButton'
import { downloadGame, formatBytes, offlineSupported, removeGame, useInstall, useOfflineIndex, useOfflineState, useOnline } from '../platform/offline/offline'

export default function Offline() {
  const idx = useOfflineIndex()
  const st = useOfflineState()
  const online = useOnline()
  const inst = useInstall()
  const [used, setUsed] = useState<number | null>(null)
  const games = LIVE_GAMES.filter((g) => idx?.games[g.key]?.files.length)
  const ready = games.filter((g) => st.records[g.key])
  const missing = games.filter((g) => !st.records[g.key])
  const missingBytes = missing.reduce((a, g) => a + (idx?.games[g.key]?.bytes ?? 0), 0)

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsed(e.usage ?? null))
  }, [st.records])

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="relative overflow-hidden rounded-3xl p-6 text-white shadow-2xl sm:p-8" style={{ background: 'radial-gradient(120% 120% at 0% 0%, #10b981, #0e7490 45%, #312e81)' }}>
        <div className="offline-float pointer-events-none absolute -right-4 top-2 text-[120px] opacity-25 sm:text-[150px]" aria-hidden>📲</div>
        <h1 className="relative text-3xl font-extrabold sm:text-4xl">Play offline</h1>
        <p className="relative mt-2 max-w-lg text-white/90">Download the games you love and play them anywhere: on a plane, in the car, or when the Wi-Fi drops. Install MindGames as an app to open it from your home screen.</p>
        <p className="relative mt-3 inline-flex items-center gap-2 rounded-full bg-black/25 px-3 py-1 text-sm">
          <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-300' : 'bg-amber-300'}`} /> {online ? 'You are online' : 'You are offline: downloaded games still work'}
        </p>
      </div>

      {!offlineSupported ? (
        <div className="card text-sm text-slate-400">This browser can’t save games for offline play. Try a recent Chrome, Edge, Safari or Firefox.</div>
      ) : (
        <>
          <div className="card flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="text-4xl">🧠</span>
            <div className="flex-1">
              <p className="font-bold">Install the MindGames app</p>
              <p className="text-sm text-slate-400">
                {inst.installed
                  ? 'Installed. Open MindGames from your home screen or app list.'
                  : inst.canPrompt
                    ? 'Adds MindGames to your home screen or desktop, opening in its own window.'
                    : inst.ios
                      ? 'On iPhone or iPad: tap the Share button in Safari, then “Add to Home Screen”.'
                      : 'Use your browser menu: “Install app” or “Add to Home screen”.'}
              </p>
            </div>
            {inst.canPrompt && !inst.installed && <button className="btn-primary" onClick={() => inst.install()}>📲 Install</button>}
          </div>

          <div className="card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold">Games on this device</p>
                <p className="text-sm text-slate-400">{ready.length} of {games.length} downloaded{used != null && ` · ${formatBytes(used)} used`}</p>
              </div>
              {missing.length > 0 && (
                <button className="btn-primary" disabled={!online} onClick={async () => { for (const g of missing) await downloadGame(g.key) }}>
                  ⬇️ Download all ({formatBytes(missingBytes)})
                </button>
              )}
            </div>
            <ul className="divide-y divide-slate-800">
              {games.map((g) => {
                const rec = st.records[g.key]
                const p = st.progress[g.key]
                const err = st.errors[g.key]
                return (
                  <li key={g.key} className="flex items-center gap-3 py-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl" style={{ background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]})` }}>{g.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <Link to={g.path} className="font-semibold hover:underline">{g.name}</Link>
                      <p className="truncate text-xs text-slate-400">
                        {formatBytes(rec?.bytes ?? idx?.games[g.key]?.bytes ?? 0)}
                        {rec ? ' · ready offline' : ''}
                        {g.onlineOnly ? ` · ${g.onlineOnly} need internet` : ''}
                      </p>
                      {err && <p className="text-xs text-rose-400">{err}</p>}
                    </div>
                    {p !== undefined ? (
                      <span className="flex items-center gap-2 text-sm text-emerald-400"><ProgressRing value={p} size={22} />{Math.round(p * 100)}%</span>
                    ) : rec ? (
                      <button className="rounded-full border border-emerald-500/50 px-3 py-1 text-sm text-emerald-300 hover:border-rose-500 hover:text-rose-300" onClick={() => removeGame(g.key)} title="Remove download">✓ Saved</button>
                    ) : (
                      <button className="rounded-full border border-slate-600 px-3 py-1 text-sm hover:border-emerald-500 hover:text-emerald-300 disabled:opacity-40" disabled={!online} onClick={() => downloadGame(g.key)}>⬇️ Get</button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="card text-sm text-slate-400">
            <p className="mb-1 font-semibold text-slate-200">Good to know</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Downloads stay in this browser on this device. Clearing your browser data removes them.</li>
              <li>When we update a game, your download updates itself next time you are online.</li>
              <li>Scores made offline are saved and sent to the leaderboard when you reconnect.</li>
              <li>Signing in, friends and live games against people need the internet.</li>
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
