import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { celebrate, formatTime, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { logActivity } from '../../lib/training'
import { COLORS, FINISH, applyMove, baseCell, cellOf, chooseMove, gameOver, legalMoves, newGame, nextTurn, pathOf, type LudoState, type PlayerKind } from './engine'
import { LUDO_DEFAULTS } from './prefs'
import type { LudoScene } from './scene'
import './ludo.css'

const SAVE_KEY = 'mindgames.ludo.current'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const PRESETS: { label: string; hint: string; kinds: PlayerKind[]; emoji: string; bg: string }[] = [
  { label: 'vs 1 computer', hint: 'Quick duel', kinds: ['cpu', 'off', 'human', 'off'], emoji: '🤖', bg: 'linear-gradient(135deg,#ef4444,#facc15)' },
  { label: 'vs 3 computers', hint: 'The full board', kinds: ['cpu', 'cpu', 'cpu', 'human'], emoji: '🎲', bg: 'linear-gradient(135deg,#3b82f6,#22c55e)' },
  { label: '2 friends', hint: 'Pass and play', kinds: ['human', 'off', 'human', 'off'], emoji: '👫', bg: 'linear-gradient(135deg,#f97316,#db2777)' },
  { label: '4 friends', hint: 'Family game night', kinds: ['human', 'human', 'human', 'human'], emoji: '👨‍👩‍👧‍👦', bg: 'linear-gradient(135deg,#8b5cf6,#0ea5e9)' },
]

function loadSaved(): { s: LudoState; started: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
    return v && !gameOver(v.s) ? v : null
  } catch {
    return null
  }
}

const cellsFor = (s: LudoState) => s.tokens.map((row, p) => row.map((pr, t) => (s.kinds[p] === 'off' ? null : cellOf(p, t, pr))))

export default function Ludo() {
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('ludo', LUDO_DEFAULTS)
  const [saved] = useState(loadSaved)
  const [s, setS] = useState<LudoState | null>(saved?.s ?? null)
  const [kinds, setKinds] = useState<PlayerKind[]>(['cpu', 'cpu', 'cpu', 'human'])
  const [busy, setBusy] = useState(false)
  const [choices, setChoices] = useState<number[]>([])
  const [roll, setRoll] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [started, setStarted] = useState(saved?.started ?? 0)
  const [done, setDone] = useState<{ ms: number } | null>(null)
  const [loadErr, setLoadErr] = useState(false)
  const [ready, setReady] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<LudoScene | null>(null)
  const sRef = useRef(s)
  sRef.current = s // eslint-disable-line react-hooks/refs

  // Build the 3D scene once a game is on.
  const playing = !!s
  useEffect(() => {
    if (!playing || !host.current) return
    let dead = false
    import('./scene')
      .then(({ LudoScene }) => {
        if (dead || !host.current) return
        const sc = new LudoScene(host.current, { table: prefs.table, spin: false })
        scene.current = sc
        const cur = sRef.current!
        sc.layout(cellsFor(cur))
        const me = cur.kinds.indexOf('human')
        sc.faceSeat(me >= 0 ? me : 3)
        setBusy(false)
        setReady(true)
      })
      .catch(() => setLoadErr(true))
    return () => {
      dead = true
      scene.current?.dispose()
      scene.current = null
      setReady(false)
    }
  }, [playing]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => scene.current?.setLook({ table: prefs.table, spin: false }), [prefs.table])
  useEffect(() => {
    if (s && !gameOver(s)) localStorage.setItem(SAVE_KEY, JSON.stringify({ s, started }))
  }, [s, started])

  const start = (k: PlayerKind[]) => {
    if (k.filter((x) => x !== 'off').length < 2) return
    const g = newGame(k)
    setS(g)
    setStarted(Date.now())
    setDone(null)
    setRoll(null)
    setChoices([])
    setMsg(`${COLORS[g.turn].name} starts. Roll a 6 to bring a token out!`)
  }

  const endIfOver = useCallback(
    (next: LudoState) => {
      if (!gameOver(next)) return false
      const ms = Date.now() - started
      setDone({ ms })
      localStorage.removeItem(SAVE_KEY)
      const humans = next.kinds.filter((k) => k === 'human').length
      const humanWon = next.kinds[next.ranking[0]] === 'human'
      if (humanWon) {
        celebrate(130)
        playSound('win')
      }
      if (humans === 1 && humanWon) {
        logActivity()
        submitScore(user?.id ?? null, 'ludo', `vs${next.kinds.filter((k) => k === 'cpu').length}`, ms)
      }
      return true
    },
    [started, user],
  )

  // Move a token: hop along, knock out rivals, then hand over the turn.
  const doMove = useCallback(
    async (cur: LudoState, t: number, r: number) => {
      const sc = scene.current
      setBusy(true)
      setChoices([])
      sc?.setMovable([])
      const p = cur.turn
      const from = cur.tokens[p][t]
      await sc?.hop(p, t, pathOf(p, t, from, from < 0 ? 1 : r), prefs.speed)
      const res = applyMove(cur, t, r)
      playSound(res.captured.length ? 'match' : res.finished ? 'win' : 'pop')
      for (const c of res.captured) await sc?.sendHome(c.p, c.t, baseCell(c.p, c.t))
      await sc?.layout(cellsFor(res.state), true)
      let next = res.state
      if (next.ranking.length > cur.ranking.length) setMsg(`🏁 ${COLORS[p].name} got all four home!`)
      else if (res.captured.length) setMsg(`💥 ${COLORS[p].name} captured ${res.captured.map((c) => COLORS[c.p].name).join(' and ')}! Roll again.`)
      else if (res.finished) setMsg(`⭐ ${COLORS[p].name} token reached home! Roll again.`)
      else if (res.extraTurn) setMsg(`🎲 A six! ${COLORS[p].name} rolls again.`)
      else setMsg(`${COLORS[next.turn].name}’s turn.`)
      if (res.extraTurn) next = { ...next, sixes: r === 6 ? cur.sixes + 1 : 0 }
      setRoll(null)
      setS(next)
      endIfOver(next)
      setBusy(false)
    },
    [prefs.speed, endIfOver],
  )

  const doRoll = useCallback(async () => {
    const cur = sRef.current
    if (!cur || busy || roll !== null || gameOver(cur)) return
    setBusy(true)
    const r = 1 + Math.floor(Math.random() * 6)
    playSound('pop')
    await scene.current?.roll(r, cur.turn)
    setRoll(r)
    const name = COLORS[cur.turn].name
    if (r === 6 && cur.sixes >= 2) {
      setMsg(`😬 Three sixes in a row: ${name} loses the turn.`)
      await sleep(1100)
      setRoll(null)
      setS(nextTurn(cur))
      setBusy(false)
      return
    }
    const moves = legalMoves(cur, r)
    if (!moves.length) {
      setMsg(`${name} rolled ${r}: no moves.`)
      playSound('miss')
      await sleep(1000)
      setRoll(null)
      const next = nextTurn(cur)
      setS(next)
      setMsg(`${COLORS[next.turn].name}’s turn.`)
      setBusy(false)
      return
    }
    if (cur.kinds[cur.turn] === 'cpu') {
      setMsg(`${name} rolled ${r}.`)
      await sleep(450 / prefs.speed)
      await doMove(cur, chooseMove(cur, r, prefs.level), r)
      return
    }
    // Human: one choice (or all tokens on the same square) moves by itself.
    const distinct = new Set(moves.map((t) => cur.tokens[cur.turn][t]))
    if (prefs.autoMove && (moves.length === 1 || distinct.size === 1)) {
      setMsg(`You rolled ${r}.`)
      await sleep(300)
      await doMove(cur, moves[0], r)
      return
    }
    setChoices(moves)
    scene.current?.setMovable(moves.map((t) => ({ p: cur.turn, t })))
    setMsg(`${name} rolled ${r}: tap a glowing token.`)
    setBusy(false)
  }, [busy, roll, prefs.speed, prefs.level, prefs.autoMove, doMove])

  // Wire clicks from the 3D scene.
  useEffect(() => {
    const sc = scene.current
    if (!sc) return
    sc.onDiceClick = () => sRef.current && sRef.current.kinds[sRef.current.turn] === 'human' && doRoll()
    sc.onTokenClick = (p, t) => {
      const cur = sRef.current
      if (!cur || busy || roll === null || p !== cur.turn || !choices.includes(t)) return
      doMove(cur, t, roll)
    }
  })

  // Computer players roll by themselves.
  useEffect(() => {
    if (!s || busy || roll !== null || done || gameOver(s) || s.kinds[s.turn] !== 'cpu' || !ready) return
    const id = window.setTimeout(doRoll, 650 / prefs.speed)
    return () => clearTimeout(id)
  }, [s, busy, roll, done, doRoll, prefs.speed, ready])

  // Space / Enter rolls.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && sRef.current?.kinds[sRef.current.turn] === 'human' && (e.target as HTMLElement).tagName !== 'BUTTON') {
        e.preventDefault()
        doRoll()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [doRoll])

  if (!s) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold">🎲 Ludo 3D</h1>
          <p className="text-slate-400">Race your four tokens around the board and home. Roll a 6 to come out, land on rivals to send them back!</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {PRESETS.map((pr) => (
            <button key={pr.label} onClick={() => start(pr.kinds)} className="group relative overflow-hidden rounded-3xl p-5 text-left text-white shadow-xl transition hover:-translate-y-1" style={{ background: pr.bg }}>
              <span className="absolute -bottom-3 -right-1 text-7xl opacity-30 transition group-hover:rotate-12 group-hover:scale-110">{pr.emoji}</span>
              <p className="text-xl font-extrabold">{pr.label}</p>
              <p className="text-sm text-white/85">{pr.hint}</p>
            </button>
          ))}
        </div>
        <div className="card">
          <p className="mb-3 font-semibold">Or set up each colour</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COLORS.map((c, p) => (
              <div key={c.key} className="rounded-2xl border border-slate-700 p-3">
                <p className="mb-2 flex items-center gap-2 font-semibold"><span className="h-4 w-4 rounded-full" style={{ background: c.hex }} />{c.name}</p>
                <div className="flex flex-col gap-1">
                  {(['human', 'cpu', 'off'] as const).map((k) => (
                    <button key={k} onClick={() => setKinds(kinds.map((x, i) => (i === p ? k : x)))} className={`rounded-lg px-2 py-1 text-left text-sm ${kinds[p] === k ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:bg-slate-800'}`}>
                      {k === 'human' ? '🙂 Player' : k === 'cpu' ? '🤖 Computer' : '— Off'}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className="btn-primary" disabled={kinds.filter((k) => k !== 'off').length < 2} onClick={() => start(kinds)}>Start game</button>
            <span className="text-sm text-slate-400">Computer:</span>
            {(['easy', 'smart'] as const).map((l) => (
              <button key={l} onClick={() => setPrefs({ level: l })} className={`rounded-full border px-3 py-1 text-sm ${prefs.level === l ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-300'}`}>
                {l === 'easy' ? '🙂 Friendly' : '🧠 Smart'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-center text-sm"><Link to="/leaderboard?game=ludo" className="text-emerald-400 hover:underline">🏆 Ludo leaderboard</Link></p>
      </div>
    )
  }

  const turnColor = COLORS[s.turn]
  const humanTurn = s.kinds[s.turn] === 'human' && !done
  const canRoll = humanTurn && !busy && roll === null

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div className="relative overflow-hidden rounded-3xl border border-slate-700 shadow-2xl" style={{ aspectRatio: '1 / 0.82', background: 'radial-gradient(circle at 50% 30%, #334155, #0f172a)' }}>
          <div ref={host} className="absolute inset-0" />
          {loadErr && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-slate-300">3D graphics could not start on this device. Try another browser.</p>}
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-sm font-bold text-white backdrop-blur">
            <span className="h-3 w-3 animate-pulse rounded-full" style={{ background: turnColor.hex }} />
            {done ? 'Game over' : `${turnColor.name}${s.kinds[s.turn] === 'cpu' ? ' (computer)' : ''}`}
          </div>
          {roll !== null && (
            <div key={`${s.turn}-${roll}-${choices.length}`} className="pop pointer-events-none absolute right-3 top-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl font-extrabold text-slate-900 shadow-xl">{roll}</div>
          )}
          {canRoll && (
            <button onClick={doRoll} className="ludo-roll absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full px-8 py-3 text-lg font-extrabold text-white shadow-2xl" style={{ background: `linear-gradient(135deg, ${turnColor.hex}, ${turnColor.dark})` }}>
              🎲 Roll
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">Drag to turn the board · scroll or pinch to zoom · Space to roll</p>
      </div>

      <div className="space-y-4">
        <div className="card">
          <p className="min-h-10 text-sm text-slate-200">{msg}</p>
        </div>
        <div className="card space-y-2">
          {COLORS.map((c, p) =>
            s.kinds[p] === 'off' ? null : (
              <div key={c.key} className={`flex items-center gap-3 rounded-xl px-3 py-2 transition ${s.turn === p && !done ? 'bg-slate-800 ring-2' : ''}`} style={{ ['--tw-ring-color' as string]: c.hex }}>
                <span className="h-5 w-5 rounded-full shadow" style={{ background: c.hex }} />
                <span className="flex-1 text-sm font-semibold">{c.name} <span className="font-normal text-slate-400">{s.kinds[p] === 'cpu' ? '🤖' : '🙂'}</span></span>
                <span className="flex gap-1">
                  {s.tokens[p].map((pr, t) => (
                    <span key={t} className="h-2.5 w-2.5 rounded-full" style={{ background: pr === FINISH ? c.hex : pr >= 0 ? `color-mix(in oklab, ${c.hex} 45%, transparent)` : 'var(--s-700)' }} title={pr === FINISH ? 'Home' : pr >= 0 ? 'On the board' : 'In base'} />
                  ))}
                </span>
                {s.ranking.includes(p) && <span className="text-lg">{['🥇', '🥈', '🥉'][s.ranking.indexOf(p)] ?? '🏁'}</span>}
              </div>
            ),
          )}
        </div>
        {done ? (
          <div className="card space-y-3 text-center">
            <p className="text-5xl">🏆</p>
            <h2 className="text-xl font-bold">{COLORS[s.ranking[0]].name} wins!</h2>
            <p className="text-sm text-slate-400">Game time {formatTime(done.ms)}</p>
            <div className="flex justify-center gap-2">
              <button className="btn-primary" onClick={() => start(s.kinds)}>Play again</button>
              <button className="btn-ghost" onClick={() => setS(null)}>Change players</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => scene.current?.faceSeat(Math.max(0, s.kinds.indexOf('human')))}>🎥 Reset view</button>
            <button className="btn-ghost" onClick={() => confirm('Quit this game?') && (localStorage.removeItem(SAVE_KEY), setS(null))}>✖ Quit</button>
          </div>
        )}
        <details className="card text-sm text-slate-400">
          <summary className="cursor-pointer font-semibold text-slate-200">Rules</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Roll a <b>6</b> to move a token out of your base onto your start square.</li>
            <li>Move clockwise by the number rolled. Land on a rival to send it back to base.</li>
            <li>★ squares and start squares are safe: no captures there.</li>
            <li>A 6, a capture or reaching home gives another roll. Three 6s in a row lose the turn.</li>
            <li>Enter your coloured lane and reach the centre with an exact roll. Get all four home to win.</li>
          </ul>
        </details>
      </div>
    </div>
  )
}
