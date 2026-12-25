import { useEffect, useRef, useState } from 'react'
import { ResizeHandle, formatTime, playSound, useClock, useFinish, useGameSettings } from '../../platform/sdk'
import { useDuel, type Opponent, type Seat } from '../../platform/duel'
import { DuelLobby, DuelResult, NetPanel, PlayerBar, opponentName, useMyName } from '../../platform/DuelLobby'
import { count, reversi } from './engine'
import { BOARDS, DISCS, REVERSI_DEFAULTS } from './prefs'
import './reversi.css'

export default function Reversi() {
  const [prefs] = useGameSettings('reversi', REVERSI_DEFAULTS)
  const [opp, setOpp] = useState<Opponent | null>(null)
  if (!opp) return <DuelLobby game="reversi" emoji="⚫" title="Reversi" intro="Trap your opponent’s discs between yours to flip them. Most discs at the end wins, and everything can change on the last move." sides={DISCS[prefs.discs].names} onStart={setOpp} />
  return <Table key={JSON.stringify(opp)} opp={opp} onMenu={() => setOpp(null)} />
}

function Table({ opp, onMenu }: { opp: Opponent; onMenu: () => void }) {
  const [prefs, set] = useGameSettings('reversi', REVERSI_DEFAULTS)
  const name = useMyName()
  const d = useDuel('reversi', reversi, opp, name, prefs.speed)
  const [tip, setTip] = useState(-1)
  const [best, setBest] = useState(false)
  const [assisted, setAssisted] = useState(false)
  const clock = useClock(d.result === null && (!d.net || d.net.status === 'playing'))
  const finish = useFinish('reversi')
  const { b, turn, last, flipped, passed } = d.state
  const n = count(b)
  const look = BOARDS[prefs.board], disc = DISCS[prefs.discs]
  const legal = d.myTurn ? new Set(reversi.moves(d.state).map(Number)) : new Set<number>()

  const len = d.history.length
  const prev = useRef(0)
  useEffect(() => {
    if (len > prev.current) playSound(flipped.length > 3 ? 'match' : 'pop')
    if (len === 0) { clock.reset(); setBest(false); setAssisted(false) }
    prev.current = len
    setTip(-1)
  }, [len]) // eslint-disable-line react-hooks/exhaustive-deps

  const done = useRef(false)
  useEffect(() => {
    if (d.result === null) { done.current = false; return }
    if (done.current) return
    done.current = true
    if (opp.kind === 'bot' && d.result === opp.you && !assisted) finish(`level-${opp.level}`, clock.get(), Math.abs(n[0] - n[1]), true).then(setBest)
    else playSound(d.me === null || d.result === d.me ? 'win' : 'end')
  }, [d.result]) // eslint-disable-line react-hooks/exhaustive-deps

  const lr = last >> 3, lc = last & 7
  const bar = (seat: Seat) => {
    const who = opponentName(opp, seat, d, disc.names, name)
    return <PlayerBar {...who} active={d.result === null && turn === seat} thinking={d.thinking && turn === seat} score={n[seat]} piece={<span className="h-7 w-7 rounded-full shadow" style={{ background: seat ? disc.b : disc.a }} />} />
  }
  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div className="rounded-3xl p-[3.2%] shadow-2xl" style={{ background: look.frame, boxShadow: '0 24px 50px -16px rgba(0,0,0,.7), inset 0 2px 2px rgba(255,255,255,.25)' }}>
          <div className="grid grid-cols-8 overflow-hidden rounded-lg" style={{ background: look.line, gap: 2, padding: 2 }} role="grid" aria-label="Reversi board">
            {b.map((v, i) => {
              const ok = legal.has(i)
              const dist = Math.max(Math.abs((i >> 3) - lr), Math.abs((i & 7) - lc))
              return (
                <button key={i} role="gridcell" aria-label={`${'ABCDEFGH'[i & 7]}${(i >> 3) + 1} ${v === -1 ? (ok ? 'playable' : 'empty') : disc.names[v]}`} disabled={!ok} onClick={() => d.play(String(i))}
                  className={`relative flex aspect-square items-center justify-center ${ok ? 'cursor-pointer hover:brightness-110' : 'cursor-default'} ${tip === i ? 'rv-hint' : ''}`} style={{ background: look.cell, perspective: 300 }}>
                  {v !== -1 && (
                    <span className={`rv-disc ${v ? 'b' : 'a'} ${i === last ? 'rv-new' : ''}`} style={{ ['--d' as string]: flipped.includes(i) ? `${dist * 70}ms` : '0ms' }}>
                      <span style={{ background: disc.a, fontSize: 'calc(var(--board-w, 560px) / 20)' }}>{disc.ea}</span>
                      <span style={{ background: disc.b, fontSize: 'calc(var(--board-w, 560px) / 20)' }}>{disc.eb}</span>
                    </span>
                  )}
                  {i === last && <span className="absolute h-[14%] w-[14%] rounded-full bg-red-500 shadow" style={{ transform: 'translateZ(20px)' }} />}
                  {ok && prefs.showMoves && <span className="rv-dot" />}
                </button>
              )
            })}
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-3">
        {bar(1)}
        <div className="flex h-4 overflow-hidden rounded-full border border-slate-700" aria-hidden>
          <div className="transition-all duration-500" style={{ width: `${(n[0] / (n[0] + n[1])) * 100}%`, background: disc.a }} />
          <div className="flex-1" style={{ background: disc.b }} />
        </div>
        {bar(0)}
        <NetPanel opp={opp} duel={d} onLeave={onMenu} />
        {d.result !== null ? (
          <DuelResult opp={opp} duel={d} sides={disc.names} best={best} onMenu={onMenu} stats={[['Score', `${Math.max(...n)}–${Math.min(...n)}`], ['Time', formatTime(clock.ms)]]} />
        ) : (
          <div className="card space-y-3">
            <p className="text-sm text-slate-300">{passed ? `${disc.names[1 - turn]} has no move and passes.` : d.myTurn ? (d.me === null ? `${disc.names[turn]} to move.` : 'Your turn: pick a dotted square.') : 'Waiting for the other player…'}</p>
            <div className="flex flex-wrap gap-2">
              {opp.kind !== 'online' && <button className="btn-ghost" disabled={!d.canUndo} onClick={d.undo}>↶ Undo</button>}
              {opp.kind !== 'online' && <button className="btn-ghost" disabled={!d.myTurn} onClick={() => { setTip(Number(d.hint())); setAssisted(true) }}>💡 Hint</button>}
              <button className="btn-ghost" onClick={() => set({ showMoves: !prefs.showMoves })}>{prefs.showMoves ? '🙈 Hide dots' : '👁 Show dots'}</button>
            </div>
            {opp.kind === 'bot' && <p className="text-xs text-slate-500">Wins with a hint don’t count for the leaderboard.</p>}
          </div>
        )}
        <div className="card text-sm text-slate-400"><b className="text-slate-200">Tip:</b> corner discs can never be flipped. Avoid the squares next to an empty corner!</div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={onMenu}>← Leave game</button>
      </div>
    </div>
  )
}
