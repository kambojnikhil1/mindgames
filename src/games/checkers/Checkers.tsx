import { useEffect, useMemo, useRef, useState } from 'react'
import { ResizeHandle, formatTime, pill, playSound, useClock, useFinish, useGameSettings } from '../../platform/sdk'
import { useDuel, type Opponent, type Seat } from '../../platform/duel'
import { DuelLobby, DuelResult, NetPanel, PlayerBar, opponentName, useMyName } from '../../platform/DuelLobby'
import Piece from './Piece'
import { RULES, VARIANTS, owner, type Variant } from './engine'
import { BOARDS, CHECKERS_DEFAULTS, PIECES } from './prefs'

export default function Checkers() {
  const [prefs, set] = useGameSettings('checkers', CHECKERS_DEFAULTS)
  const [game, setGame] = useState<{ opp: Opponent; variant: Variant } | null>(null)
  if (!game) {
    return (
      <DuelLobby game="checkers" emoji="🔴" title="Checkers" intro="Jump over enemy pieces to capture them. Reach the far side to be crowned. Captures are compulsory!" sides={PIECES[prefs.pieces].names}
        // Online rooms always use the classic rules, so both players agree.
        onStart={(opp) => setGame({ opp, variant: opp.kind === 'online' ? 'english' : prefs.variant })}>
        <div className="card">
          <p className="mb-2 font-semibold">Rules</p>
          <div className="flex flex-wrap gap-2">{(Object.keys(VARIANTS) as Variant[]).map((v) => <button key={v} className={pill(prefs.variant === v)} onClick={() => set({ variant: v })}>{VARIANTS[v].label}</button>)}</div>
          <p className="mt-2 text-sm text-slate-400">{VARIANTS[prefs.variant].blurb} Online games use Classic 8×8.</p>
        </div>
      </DuelLobby>
    )
  }
  return <Table key={JSON.stringify(game)} {...game} onMenu={() => setGame(null)} />
}

function Table({ opp, variant, onMenu }: { opp: Opponent; variant: Variant; onMenu: () => void }) {
  const [prefs, set] = useGameSettings('checkers', CHECKERS_DEFAULTS)
  const rules = RULES[variant], n = VARIANTS[variant].n
  const name = useMyName()
  const d = useDuel('checkers', rules, opp, name, prefs.speed)
  const [sel, setSel] = useState<number[]>([]) // chosen path so far
  const [tip, setTip] = useState<number[]>([])
  const [best, setBest] = useState(false)
  const [assisted, setAssisted] = useState(false)
  const clock = useClock(d.result === null && (!d.net || d.net.status === 'playing'))
  const finish = useFinish('checkers')
  const { b, turn, last, taken } = d.state
  const look = BOARDS[prefs.board], names = PIECES[prefs.pieces].names
  const flip = d.me === 1
  const paths = useMemo(() => (d.myTurn ? rules.paths(d.state) : []), [d.myTurn, d.state, rules])
  const movable = new Set(paths.map((p) => p[0]))
  const fits = paths.filter((p) => sel.length && sel.every((x, i) => p[i] === x) && p.length > sel.length)
  const targets = new Set(fits.map((p) => p[sel.length]))
  const mustTake = paths.length > 0 && b.length > 0 && paths.some((p) => rules.play(d.state, p.join('-')).taken.length > 0)

  const len = d.history.length
  const before = useRef(0)
  useEffect(() => {
    if (len > before.current) playSound(taken.length ? 'capture' : 'move')
    if (!len) { clock.reset(); setBest(false); setAssisted(false) }
    before.current = len
    setSel([])
    setTip([])
  }, [len]) // eslint-disable-line react-hooks/exhaustive-deps

  const men = (who: Seat) => b.filter((p) => owner(p) === who).length
  const done = useRef(false)
  useEffect(() => {
    if (d.result === null) { done.current = false; return }
    if (done.current) return
    done.current = true
    if (opp.kind === 'bot' && d.result === opp.you && !assisted) finish(`level-${opp.level}`, clock.get()).then(setBest)
    else playSound(d.me === null || d.result === d.me ? 'win' : 'end')
  }, [d.result]) // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (i: number) => {
    if (!d.myTurn) return
    if (targets.has(i)) {
      const path = [...sel, i]
      const match = paths.filter((p) => path.every((x, k) => p[k] === x))
      // One way to finish? Play it. Otherwise keep choosing the next jump.
      if (match.length === 1 || match.some((p) => p.length === path.length)) d.play((match.find((p) => p.length === path.length) ?? match[0]).join('-'))
      else { setSel(path); playSound('capture') }
    } else if (movable.has(i)) setSel(sel[0] === i && sel.length === 1 ? [] : [i])
    else setSel([])
  }
  // Stable identity for each piece so moves glide instead of jumping.
  const ids = useMemo(() => {
    let map = new Map<number, number>()
    d.past[0].b.forEach((p, i) => p && map.set(i, i))
    for (const s of d.past.slice(1)) {
      const next = new Map(map)
      const from = s.last[0], to = s.last[s.last.length - 1]
      const id = next.get(from)!
      next.delete(from)
      for (const t of s.taken) next.delete(t)
      next.set(to, id)
      map = next
    }
    return map
  }, [d.past])

  const pct = 100 / n
  const at = (i: number) => { const r = Math.floor(i / n), c = i % n; return { left: `${(flip ? n - 1 - c : c) * pct}%`, top: `${(flip ? n - 1 - r : r) * pct}%`, width: `${pct}%`, height: `${pct}%` } }
  const bar = (seat: Seat) => <PlayerBar {...opponentName(opp, seat, d, names, name)} active={d.result === null && turn === seat} thinking={d.thinking && turn === seat} score={men(seat)} piece={<span className="h-9 w-9"><Piece p={seat + 1} set={prefs.pieces} /></span>} />
  const seats: [Seat, Seat] = flip ? [0, 1] : [1, 0]
  return (
    <div className="stage-grid">
      <style>{`.ck-p{transition:left .42s cubic-bezier(.4,0,.2,1),top .42s cubic-bezier(.4,0,.2,1)} @keyframes ck-out{to{opacity:0;transform:scale(.3) rotate(40deg)}} .ck-out{animation:ck-out .4s .18s forwards} @keyframes ck-tip{50%{box-shadow:inset 0 0 0 5px #fde047}} .ck-tip{animation:ck-tip .8s 4}`}</style>
      <div className="stage-board">
        <div className="rounded-3xl p-[3%] shadow-2xl" style={{ background: look.frame, boxShadow: '0 24px 50px -16px rgba(0,0,0,.7), inset 0 2px 2px rgba(255,255,255,.25)' }}>
          <div className="relative aspect-square overflow-hidden rounded-md" role="grid" aria-label="Checkers board">
            {b.map((p, i) => {
              const dark = (Math.floor(i / n) + (i % n)) % 2 === 1
              const isLast = last[0] === i || last[last.length - 1] === i
              return (
                <button key={i} role="gridcell" tabIndex={dark ? 0 : -1} onClick={() => tap(i)} className={`absolute flex items-center justify-center ${tip.includes(i) ? 'ck-tip' : ''} ${targets.has(i) || movable.has(i) ? 'cursor-pointer' : 'cursor-default'}`}
                  aria-label={`Row ${Math.floor(i / n) + 1} column ${(i % n) + 1} ${p ? `${names[owner(p) as Seat]}${p > 2 ? ' king' : ''}` : 'empty'}`}
                  style={{ ...at(i), background: dark ? look.dark : look.light, boxShadow: isLast ? 'inset 0 0 0 99px rgba(250,204,21,.32)' : sel.includes(i) ? 'inset 0 0 0 99px rgba(52,211,153,.45)' : undefined }}>
                  {targets.has(i) && prefs.showMoves && <span className="h-[34%] w-[34%] animate-pulse rounded-full bg-emerald-400/80 shadow-lg" />}
                </button>
              )
            })}
            {[...ids].sort((x, y) => x[1] - y[1]).map(([sq, id]) => {
              const shown = sel.length > 1 && sel[0] === sq ? sel[sel.length - 1] : sq
              const can = d.myTurn && movable.has(sq) && prefs.showMoves && !sel.length
              return (
                <span key={id} className="ck-p pointer-events-none absolute p-[1%]" style={{ ...at(shown), zIndex: sq === last[last.length - 1] ? 3 : 2 }}>
                  {can && <span className="absolute inset-[8%] rounded-full ring-2 ring-emerald-300/80" />}
                  <Piece p={b[sq]} set={prefs.pieces} lift={sel[0] === sq} />
                </span>
              )
            })}
            {d.past.length > 1 && taken.map((t) => <span key={`x${len}-${t}`} className="ck-out pointer-events-none absolute p-[1%]" style={{ ...at(t), zIndex: 1 }}><Piece p={d.past[d.past.length - 2].b[t]} set={prefs.pieces} /></span>)}
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-3">
        {bar(seats[0])}
        {bar(seats[1])}
        <NetPanel opp={opp} duel={d} onLeave={onMenu} />
        {d.result !== null ? (
          <DuelResult opp={opp} duel={d} sides={names} best={best} onMenu={onMenu} stats={[['Pieces left', `${men(0)}–${men(1)}`], ['Time', formatTime(clock.ms)]]} />
        ) : (
          <div className="card space-y-3">
            <p className="text-sm text-slate-300">{sel.length > 1 ? 'Keep jumping: choose the next square.' : d.myTurn ? (mustTake ? '⚔️ You can capture, so you must!' : d.me === null ? `${names[turn]} to move.` : 'Your turn: tap a ringed piece.') : 'Waiting for the other player…'}</p>
            <div className="flex flex-wrap gap-2">
              {opp.kind !== 'online' && <button className="btn-ghost" disabled={!d.canUndo} onClick={d.undo}>↶ Undo</button>}
              {opp.kind !== 'online' && <button className="btn-ghost" disabled={!d.myTurn} onClick={() => { const h = d.hint(); if (h) setTip(h.split('-').map(Number)); setAssisted(true) }}>💡 Hint</button>}
              <button className="btn-ghost" onClick={() => set({ showMoves: !prefs.showMoves })}>{prefs.showMoves ? '🙈 Hide help' : '👁 Show help'}</button>
            </div>
            {opp.kind === 'bot' && <p className="text-xs text-slate-500">Wins with a hint don’t count for the leaderboard.</p>}
          </div>
        )}
        <div className="card text-sm text-slate-400"><b className="text-slate-200">{VARIANTS[variant].label}.</b> {VARIANTS[variant].blurb} 50 king moves in a row without a capture is a draw.</div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={onMenu}>← Leave game</button>
      </div>
    </div>
  )
}
