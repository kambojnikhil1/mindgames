// Start screen, player bars and result panel shared by two-player games (see duel.ts).
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { formatTime, localBest } from '../lib/social'
import { BG, BOTS, ResultCard, StartScreen, pill, share } from './kit'
import { newRoomCode, type Duel, type Opponent, type Seat } from './duel'

export function useMyName() {
  const { profile } = useAuth()
  return profile?.username ?? 'Guest'
}

/** Pick a bot, a friend beside you, or an online room. `sides` names seats 0 and 1. */
export function DuelLobby({ game, emoji, title, intro, sides, onStart, children }: { game: string; emoji: string; title: string; intro: string; sides: [string, string]; onStart: (o: Opponent) => void; children?: ReactNode }) {
  const [params, setParams] = useSearchParams()
  const [side, setSide] = useState<Seat | 'random'>(0)
  const [code, setCode] = useState('')
  const room = params.get('room')
  useEffect(() => {
    if (!room) return
    const p = new URLSearchParams(params)
    p.delete('room')
    setParams(p, { replace: true })
    onStart({ kind: 'online', code: room.toUpperCase(), host: false })
  }, [room]) // eslint-disable-line react-hooks/exhaustive-deps
  const bg = [BG.green, BG.blue, BG.orange, BG.violet]
  return (
    <StartScreen
      emoji={emoji} title={title} intro={intro}
      onPick={(k) => (k === 'local' ? onStart({ kind: 'local' }) : k === 'online' ? onStart({ kind: 'online', code: newRoomCode(), host: true }) : onStart({ kind: 'bot', level: Number(k), you: side === 'random' ? ((Math.random() < 0.5 ? 0 : 1) as Seat) : side }))}
      options={[
        ...BOTS.map((b, i) => {
          const best = localBest(game, `level-${b.level}`)
          return { key: String(b.level), emoji: b.avatar, label: `🤖 ${b.name}`, sub: b.label, bg: bg[i], foot: best ? `✓ Beaten in ${formatTime(best.timeMs)}` : undefined }
        }),
        { key: 'local', emoji: '👫', label: 'Two players', sub: 'Same device, take turns', bg: BG.pink },
        { key: 'online', emoji: '🌐', label: 'Play a friend online', sub: 'Share a link', bg: BG.slate },
      ]}
    >
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-400">Against the computer, play as</span>
          {([0, 1, 'random'] as const).map((s) => <button key={s} className={pill(side === s)} onClick={() => setSide(s)}>{s === 'random' ? '🎲 Random' : `${sides[s]}${s === 0 ? ' (first)' : ''}`}</button>)}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim().length >= 4) onStart({ kind: 'online', code: code.trim().toUpperCase(), host: false }) }}>
          <input className="input w-36 uppercase" placeholder="Room code" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, ''))} aria-label="Room code" />
          <button className="btn-ghost">Join</button>
        </form>
      </div>
      {children}
    </StartScreen>
  )
}

export function opponentName(opp: Opponent, seat: Seat, duel: Pick<Duel<unknown>, 'me' | 'net'>, sides: [string, string], myName: string) {
  if (opp.kind === 'local') return { name: sides[seat], avatar: seat ? '🧑' : '👩' }
  if (seat === duel.me) return { name: myName === 'Guest' ? 'You' : myName, avatar: '🙂' }
  if (opp.kind === 'bot') {
    const b = BOTS[opp.level - 1]
    return { name: `${b.name} 🤖`, avatar: b.avatar }
  }
  return { name: duel.net?.name || 'Friend', avatar: '🧑‍🚀' }
}

export function PlayerBar({ name, avatar, active, thinking, score, piece }: { name: string; avatar: string; active: boolean; thinking?: boolean; score: ReactNode; piece: ReactNode }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border px-3 py-2 transition ${active ? 'border-emerald-500 bg-emerald-500/15 shadow-lg' : 'border-slate-800 bg-slate-900/60'}`}>
      <span className={`text-2xl ${active ? 'tile-bob' : ''}`}>{avatar}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{name}{thinking && <span className="ml-2 animate-pulse text-xs font-normal text-slate-400">thinking…</span>}</span>
      {piece}
      <span className="min-w-8 text-right text-2xl font-extrabold tabular-nums">{score}</span>
    </div>
  )
}

/** Waiting room, connection problems, or null while the game can be played. */
export function NetPanel({ opp, duel, onLeave }: { opp: Opponent; duel: Duel<unknown>; onLeave: () => void }) {
  const [msg, setMsg] = useState('')
  const link = useMemo(() => (opp.kind === 'online' ? `${location.origin}${location.pathname}?room=${opp.code}` : ''), [opp])
  if (opp.kind !== 'online' || !duel.net || duel.net.status === 'playing') return null
  const st = duel.net.status
  return (
    <div className="card space-y-3 text-center">
      {st === 'waiting' && (
        <>
          <p className="text-4xl">🌐</p>
          <p className="font-semibold">Send this code to your friend</p>
          <p className="select-all rounded-xl bg-slate-950 py-3 text-3xl font-extrabold tracking-[0.3em] text-emerald-300">{opp.code}</p>
          <button className="btn-primary" onClick={async () => setMsg((await share(link)) === 'failed' ? link : '✓ Link ready to paste')}>🔗 Copy invite link</button>
          {msg && <p className="break-all text-xs text-slate-400">{msg}</p>}
          <p className="animate-pulse text-sm text-slate-400">Waiting for them to join…</p>
        </>
      )}
      {st === 'connecting' && <p className="animate-pulse text-slate-300">Joining room {opp.code}… Your friend must keep the game open.</p>}
      {st === 'left' && <p className="text-slate-300">{duel.net.name || 'Your friend'} left the game.</p>}
      {st === 'full' && <p className="text-slate-300">That room already has two players.</p>}
      {st === 'error' && <p className="text-red-400">Can’t reach the game server. Check your internet and try again.</p>}
      <button className="btn-ghost" onClick={onLeave}>Leave</button>
    </div>
  )
}

export function DuelResult({ opp, duel, sides, best, stats, onMenu }: { opp: Opponent; duel: Duel<unknown>; sides: [string, string]; best: boolean; stats: [string, ReactNode][]; onMenu: () => void }) {
  if (duel.result === null) return null
  const draw = duel.result === 'draw'
  const won = !draw && (duel.me === null || duel.result === duel.me)
  const title = draw ? 'It’s a draw' : duel.me === null ? `${sides[duel.result as Seat]} wins!` : won ? 'You won!' : opp.kind === 'bot' ? `${BOTS[opp.level - 1].name} won this time` : `${duel.net?.name || 'Your friend'} won`
  return (
    <ResultCard emoji={draw ? '🤝' : won ? '🏆' : '💪'} title={title} best={best} stats={stats}>
      <button className="btn-primary" onClick={duel.again}>Play again</button>
      <button className="btn-ghost" onClick={onMenu}>Change opponent</button>
    </ResultCard>
  )
}
