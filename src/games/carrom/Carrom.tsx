import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { celebrate, formatTime, localBest, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { logActivity } from '../../lib/training'
import { BASE_X, BASE_Y, MAX_SPEED, STRIKER_R, moving, nearestPlace, placeOk, planShot, rack, respot, setHitSound, step, striker, type Disc, type Kind } from './physics'
import { CARROM_DEFAULTS } from './prefs'
import type { CarromScene, CarromView } from './scene'

type Mode = 'cpu' | 'friends' | 'practice'
type Phase = 'place' | 'moving' | 'cpu' | 'over'
type Queen = { state: 'board' } | { state: 'pending'; p: number } | { state: 'owned'; p: number }

const COLOR_OF: Kind[] = ['white', 'black']
const NAME = (mode: Mode, p: number) => (mode === 'cpu' ? (p ? 'Computer' : 'You') : mode === 'friends' ? `Player ${p + 1}` : 'You')
const FIXED_DT = 1 / 240

export default function Carrom() {
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('carrom', CARROM_DEFAULTS)
  const [mode, setMode] = useState<Mode | null>(null)
  const [turn, setTurn] = useState(0)
  const [phase, setPhase] = useState<Phase>('place')
  const [queen, setQueen] = useState<Queen>({ state: 'board' })
  const [msg, setMsg] = useState('')
  const [shots, setShots] = useState([0, 0])
  const [winner, setWinner] = useState<number | null>(null)
  const [startAt, setStartAt] = useState(0)
  const [view, setView] = useState<CarromView>('player')
  const [, force] = useState(0)
  const [loadErr, setLoadErr] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<CarromScene | null>(null)
  const discs = useRef<Disc[]>(rack())
  const potted = useRef<Disc[]>([])
  const acc = useRef(0)
  const drag = useRef<null | { kind: 'place' | 'aim'; ang: number; power: number }>(null)
  const live = useRef({ phase, turn, mode, queen })
  live.current = { phase, turn, mode, queen } // eslint-disable-line react-hooks/refs

  const counts = () => {
    const c = { white: 0, black: 0, queen: 0 }
    for (const d of discs.current) if (d.pocketed && d.kind !== 'striker') c[d.kind as 'white' | 'black' | 'queen']++
    return c
  }

  const placeStriker = useCallback((p: number) => {
    const s = striker(discs.current)
    s.pocketed = false
    s.vx = s.vy = 0
    s.y = BASE_Y[p]
    s.x = nearestPlace(discs.current, 0, s.y)
  }, [])

  // ---- shot result -------------------------------------------------------
  const settle = useCallback(() => {
    const { turn: p, mode: m, queen: q } = live.current
    if (!m) return
    const shot = potted.current
    potted.current = []
    const strikerIn = shot.some((d) => d.kind === 'striker')
    const all = discs.current
    const c0 = counts()

    if (m === 'practice') {
      if (strikerIn) {
        const back = all.find((d) => d.pocketed && d.kind !== 'striker' && d.kind !== 'queen')
        if (back) respot(all, back)
        setMsg('😬 Striker pocketed: one coin goes back to the centre.')
      } else setMsg(shot.length ? `Nice! ${shot.length} in.` : 'Keep going!')
      const left = all.filter((d) => !d.pocketed && d.kind !== 'striker').length
      if (!left) {
        const ms = Date.now() - startAt
        setWinner(0)
        setPhase('over')
        celebrate(120)
        playSound('win')
        logActivity()
        submitScore(user?.id ?? null, 'carrom', 'practice', ms, shots[0] + 1)
        return
      }
      placeStriker(0)
      setPhase('place')
      return
    }

    const mine = COLOR_OF[p]
    const theirs = COLOR_OF[1 - p]
    const ownIn = shot.filter((d) => d.kind === mine).length
    const queenIn = shot.some((d) => d.kind === 'queen')
    let nextQueen: Queen = q
    let keep = false
    const notes: string[] = []

    if (strikerIn) {
      // Foul: own coins from this shot and one earlier coin go back; the queen too.
      for (const d of shot) if (d.kind === mine || d.kind === 'queen') respot(all, d)
      const earlier = all.find((d) => d.pocketed && d.kind === mine)
      if (earlier) respot(all, earlier)
      if (q.state === 'pending' && q.p === p) {
        const qd = all.find((d) => d.kind === 'queen')!
        if (qd.pocketed) respot(all, qd)
      }
      nextQueen = all.find((d) => d.kind === 'queen')!.pocketed ? q : { state: 'board' }
      notes.push('😬 Foul! The striker went in: a coin goes back to the centre.')
    } else {
      if (q.state === 'pending' && q.p === p) {
        if (ownIn) {
          nextQueen = { state: 'owned', p }
          notes.push('👑 Queen covered! +3')
        } else {
          respot(all, all.find((d) => d.kind === 'queen')!)
          nextQueen = { state: 'board' }
          notes.push('Queen not covered: it goes back to the centre.')
        }
      }
      if (queenIn) {
        if (ownIn) {
          nextQueen = { state: 'owned', p }
          notes.push('👑 Queen and cover in one shot! +3')
        } else {
          nextQueen = { state: 'pending', p }
          notes.push('👑 Queen in! Pocket one of your coins next shot to cover it.')
        }
      }
      keep = ownIn > 0 || queenIn
      if (ownIn) notes.unshift(`✅ ${ownIn} ${mine} coin${ownIn > 1 ? 's' : ''} in.`)
      const oppIn = shot.filter((d) => d.kind === theirs).length
      if (oppIn) notes.push(`Oops: ${oppIn} ${theirs} coin${oppIn > 1 ? 's' : ''} for ${NAME(m, 1 - p)}.`)
    }
    setQueen(nextQueen)

    const c = counts()
    const done = c.white === 9 ? 0 : c.black === 9 ? 1 : null
    if (done !== null) {
      setWinner(done)
      setPhase('over')
      setMsg(`${NAME(m, done)} cleared all ${COLOR_OF[done]} coins!`)
      if (done === 0 && m === 'cpu') {
        celebrate(120)
        playSound('win')
        logActivity()
        submitScore(user?.id ?? null, 'carrom', `vs-${prefs.level}`, Date.now() - startAt, shots[0])
      } else playSound(m === 'friends' ? 'win' : 'miss')
      return
    }
    void c0
    const next = keep ? p : 1 - p
    if (!keep) notes.push(`${NAME(m, next)}’s turn.`)
    else notes.push('Shoot again!')
    setMsg(notes.join(' '))
    placeStriker(next)
    setTurn(next)
    if (m === 'friends' && prefs.flipView) setView(next ? 'opponent' : 'player')
    setPhase(m === 'cpu' && next === 1 ? 'cpu' : 'place')
  }, [placeStriker, startAt, user, shots, prefs.level, prefs.flipView])

  // ---- scene -------------------------------------------------------------
  useEffect(() => {
    if (!mode || !host.current) return
    let dead = false
    import('./scene')
      .then(({ CarromScene }) => {
        if (dead || !host.current) return
        const sc = new CarromScene(host.current, { board: prefs.board })
        sc.discs = discs.current
        scene.current = sc
        sc.onFrame = (dt) => {
          if (live.current.phase !== 'moving') return
          acc.current += dt
          while (acc.current >= FIXED_DT) {
            acc.current -= FIXED_DT
            const dropped = step(discs.current, FIXED_DT)
            if (dropped.length) {
              potted.current.push(...dropped)
              playSound(dropped.some((d) => d.kind === 'striker') ? 'miss' : 'match')
            }
          }
          if (!moving(discs.current)) {
            acc.current = 0
            live.current.phase = 'place' // stop stepping until React catches up
            settle()
          }
        }
        force((x) => x + 1)
      })
      .catch(() => setLoadErr(true))
    return () => {
      dead = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => scene.current?.setLook({ board: prefs.board }), [prefs.board])
  useEffect(() => scene.current?.setView(view), [view])
  useEffect(() => {
    let lastHit = 0
    setHitSound((sp) => {
      const now = performance.now()
      if (sp > 0.35 && now - lastHit > 70) {
        lastHit = now
        playSound('pop')
      }
    })
    return () => {
      setHitSound(null)
    }
  }, [])

  const shoot = useCallback((ang: number, power: number) => {
    const s = striker(discs.current)
    s.vx = Math.cos(ang) * power * MAX_SPEED
    s.vy = Math.sin(ang) * power * MAX_SPEED
    potted.current = []
    scene.current?.setAim(null)
    setShots((sh) => sh.map((v, i) => (i === live.current.turn ? v + 1 : v)))
    setPhase('moving')
    playSound('pop')
  }, [])

  // ---- computer turn -----------------------------------------------------
  useEffect(() => {
    if (phase !== 'cpu') return
    const noise = prefs.level === 'easy' ? 0.09 : 0.035
    const q = live.current.queen
    const targets: Kind[] = ['black']
    if (q.state === 'board' || (q.state === 'pending' && q.p === 1)) targets.push('queen')
    const plan = planShot(discs.current, 1, targets, noise)
    const s = striker(discs.current)
    let t1 = 0
    const t0 = window.setTimeout(() => {
      s.x = plan.x
      scene.current?.setAim({ x: s.x, y: s.y, ang: plan.ang, power: plan.speed / MAX_SPEED })
      t1 = window.setTimeout(() => shoot(plan.ang, Math.min(1, plan.speed / MAX_SPEED)), 750)
    }, 650)
    return () => {
      clearTimeout(t0)
      clearTimeout(t1)
    }
  }, [phase, prefs.level, shoot])

  // ---- pointer controls ----------------------------------------------------
  const myTurn = phase === 'place' && (mode !== 'cpu' || turn === 0)
  const onDown = (e: React.PointerEvent) => {
    const sc = scene.current
    if (!sc || !myTurn) return
    const pt = sc.boardPoint(e)
    if (!pt) return
    const s = striker(discs.current)
    const nearStriker = Math.hypot(pt.x - s.x, pt.y - s.y) < STRIKER_R * 2.2
    const onLine = Math.abs(pt.y - s.y) < 0.12 && Math.abs(pt.x) < BASE_X + 0.1
    drag.current = { kind: !nearStriker && onLine ? 'place' : 'aim', ang: 0, power: 0 }
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    onMove(e)
  }
  const onMove = (e: React.PointerEvent) => {
    const sc = scene.current
    const d = drag.current
    if (!sc || !d) return
    const pt = sc.boardPoint(e)
    if (!pt) return
    const s = striker(discs.current)
    if (d.kind === 'place') {
      const x = Math.max(-BASE_X, Math.min(BASE_X, pt.x))
      if (placeOk(discs.current, x, s.y)) s.x = x
      force((v) => v + 1)
      return
    }
    // Pull back like a slingshot: the shot goes the opposite way.
    const vx = s.x - pt.x
    const vy = s.y - pt.y
    d.power = Math.min(1, Math.hypot(vx, vy) / 0.6)
    d.ang = Math.atan2(vy, vx)
    sc.setAim({ x: s.x, y: s.y, ang: d.ang, power: d.power })
  }
  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (!d || d.kind !== 'aim') return
    if (d.power < 0.05) {
      scene.current?.setAim(null)
      return
    }
    shoot(d.ang, d.power)
  }

  const start = (m: Mode) => {
    discs.current = rack()
    if (scene.current) scene.current.discs = discs.current
    placeStriker(0)
    setMode(m)
    setTurn(0)
    setPhase('place')
    setQueen({ state: 'board' })
    setShots([0, 0])
    setWinner(null)
    setStartAt(Date.now())
    setView('player')
    setMsg(m === 'practice' ? 'Pocket all 19 coins in as few shots as you can.' : 'You play white. Break the pack!')
  }

  if (!mode) {
    const best = localBest('carrom', 'practice')
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold">🎯 Carrom 3D</h1>
          <p className="text-slate-400">Flick the striker, knock your coins into the corner pockets and grab the red queen.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {([
            ['cpu', 'vs Computer', 'You are white', '🤖', 'linear-gradient(135deg,#f59e0b,#b45309)'],
            ['friends', '2 Players', 'Pass and play', '👫', 'linear-gradient(135deg,#ec4899,#7c3aed)'],
            ['practice', 'Practice', best ? `Best: ${best.score} shots` : 'Clear the board solo', '🎯', 'linear-gradient(135deg,#10b981,#0e7490)'],
          ] as const).map(([k, l, h, e, bg]) => (
            <button key={k} onClick={() => start(k)} className="group relative overflow-hidden rounded-3xl p-5 text-left text-white shadow-xl transition hover:-translate-y-1" style={{ background: bg }}>
              <span className="absolute -bottom-3 -right-1 text-7xl opacity-30 transition group-hover:rotate-12 group-hover:scale-110">{e}</span>
              <p className="text-xl font-extrabold">{l}</p>
              <p className="text-sm text-white/85">{h}</p>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-slate-400">Computer:</span>
          {(['easy', 'smart'] as const).map((l) => (
            <button key={l} onClick={() => setPrefs({ level: l })} className={`rounded-full border px-3 py-1 ${prefs.level === l ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-300'}`}>
              {l === 'easy' ? '🙂 Friendly' : '🧠 Sharp shooter'}
            </button>
          ))}
        </div>
        <p className="text-center text-sm"><Link to="/leaderboard?game=carrom" className="text-emerald-400 hover:underline">🏆 Carrom leaderboard</Link></p>
      </div>
    )
  }

  const c = counts()
  const s = striker(discs.current)
  const qText = queen.state === 'board' ? 'on the board' : queen.state === 'pending' ? `in, ${NAME(mode, queen.p)} must cover` : `won by ${NAME(mode, queen.p)}`

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div className="relative overflow-hidden rounded-3xl border border-slate-700 shadow-2xl" style={{ aspectRatio: '1 / 0.85', background: 'radial-gradient(circle at 50% 30%, #3f3f46, #09090b)' }}>
          <div ref={host} className="absolute inset-0" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          {loadErr && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-slate-300">3D graphics could not start on this device. Try another browser.</p>}
          <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/50 px-3 py-1.5 text-sm font-bold text-white backdrop-blur">
            {phase === 'over' ? 'Game over' : phase === 'moving' ? '…' : phase === 'cpu' ? '🤖 Computer is aiming' : `${NAME(mode, turn)}${mode !== 'practice' ? ` · ${COLOR_OF[turn]}` : ''}`}
          </div>
          {myTurn && <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs font-semibold text-white/85 drop-shadow">Slide along the line to place · pull back from the striker and let go to shoot</p>}
        </div>
        {myTurn && (
          <input
            type="range"
            min={-BASE_X}
            max={BASE_X}
            step={0.005}
            value={s.x}
            onChange={(e) => {
              const x = Number(e.target.value)
              if (placeOk(discs.current, x, s.y)) s.x = x
              force((v) => v + 1)
            }}
            className="mt-3 w-full accent-amber-500"
            aria-label="Striker position"
          />
        )}
      </div>

      <div className="space-y-4">
        <div className="card min-h-16 text-sm text-slate-200">{msg}</div>
        {mode === 'practice' ? (
          <div className="card grid grid-cols-3 text-center">
            <div><p className="text-xs text-slate-400">Shots</p><p className="text-2xl font-bold">{shots[0]}</p></div>
            <div><p className="text-xs text-slate-400">Left</p><p className="text-2xl font-bold">{19 - c.white - c.black - c.queen}</p></div>
            <div><p className="text-xs text-slate-400">Time</p><p className="font-mono text-lg font-bold">{formatTime(Date.now() - startAt)}</p></div>
          </div>
        ) : (
          <div className="card space-y-2">
            {[0, 1].map((p) => (
              <div key={p} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${turn === p && phase !== 'over' ? 'bg-slate-800 ring-2 ring-amber-400' : ''}`}>
                <span className="h-6 w-6 rounded-full border-2 border-slate-500 shadow" style={{ background: p ? '#1f1f1f' : '#fffaf0' }} />
                <span className="flex-1 text-sm font-semibold">{NAME(mode, p)}</span>
                <span className="text-sm text-slate-400">{p ? c.black : c.white}/9</span>
                {queen.state === 'owned' && queen.p === p && <span title="Queen">👑</span>}
              </div>
            ))}
            <p className="text-xs text-slate-500">Queen: {qText}</p>
          </div>
        )}
        {phase === 'over' ? (
          <div className="card space-y-3 text-center">
            <p className="text-5xl">{winner === 0 || mode === 'friends' ? '🏆' : '🤖'}</p>
            <h2 className="text-xl font-bold">{mode === 'practice' ? `Board cleared in ${shots[0]} shots!` : `${NAME(mode, winner ?? 0)} win${mode === 'cpu' && winner === 0 ? '' : 's'}!`}</h2>
            <div className="flex justify-center gap-2">
              <button className="btn-primary" onClick={() => start(mode)}>Play again</button>
              <button className="btn-ghost" onClick={() => setMode(null)}>Menu</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(['player', 'top'] as const).map((v) => (
              <button key={v} className={`btn-ghost ${view === v ? 'border-emerald-500 text-emerald-300' : ''}`} onClick={() => setView(v)}>{v === 'player' ? '🎥 Player view' : '🔭 Top view'}</button>
            ))}
            <button className="btn-ghost" onClick={() => confirm('Quit this game?') && setMode(null)}>✖ Quit</button>
          </div>
        )}
        <details className="card text-sm text-slate-400">
          <summary className="cursor-pointer font-semibold text-slate-200">Rules</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Place the striker on your baseline, pull back and release to flick it.</li>
            <li>Pocket your own colour to shoot again. First to pocket all 9 wins.</li>
            <li>The red queen must be <b>covered</b>: pocket one of your coins in the same or next shot.</li>
            <li>Pocketing the striker is a foul: one of your coins returns to the centre.</li>
          </ul>
        </details>
      </div>
    </div>
  )
}
