import { useCallback, useEffect, useRef, useState } from 'react'
import { BG, ResultCard, ShareButton, StartScreen, StatRow, localBest, pill, playSound, useClock, useFinish, useGameSave, useGameSettings } from '../../platform/sdk'
import { ask, choices, type Level, type Question } from './engine'
import { MATH_DEFAULTS, SCENES } from './prefs'

const LEVELS: Level[] = [
  { key: 'starter', emoji: '🐣', label: 'Starter', sub: '+ and − up to 10', ops: '+-', max: 10, bg: BG.green },
  { key: 'easy', emoji: '🙂', label: 'Easy', sub: '+ − up to 50, small ×', ops: '+-+-×', max: 50, bg: BG.blue },
  { key: 'medium', emoji: '🎯', label: 'Medium', sub: '+ − × ÷', ops: '+-×÷?', max: 100, bg: BG.orange },
  { key: 'hard', emoji: '🔥', label: 'Hard', sub: 'Squares, %, two steps', ops: '+-×÷²%*?', max: 200, bg: BG.red },
  { key: 'tables', emoji: '✖️', label: 'Times tables', sub: 'Pick 2 to 12', ops: '×', max: 100, bg: BG.violet },
  { key: 'zen', emoji: '🧘', label: 'No clock', sub: '20 questions, no hurry', ops: '+-×÷', max: 60, bg: BG.slate },
]
interface Save { weak: Record<string, { text: string; answer: number; n: number }> }
interface Round { level: Level; table?: number; q: Question; opts: number[]; ok: number; bad: number; streak: number; top: number; score: number; missed: Question[]; over: boolean; practice: boolean; asked: number }

export default function MathSprint() {
  const [prefs, set] = useGameSettings('math-sprint', MATH_DEFAULTS)
  const [save, setSave] = useGameSave<Save>('math-sprint', { weak: {} })
  const [table, setTable] = useState(7)
  const [r, setR] = useState<Round | null>(null)
  const [count, setCount] = useState(0)
  const [val, setVal] = useState('')
  const [fx, setFx] = useState<{ k: number; good: boolean; text: string }>({ k: 0, good: true, text: '' })
  const [best, setBest] = useState(false)
  const clock = useClock(!!r && !r.over && count === 0)
  const finish = useFinish('math-sprint')
  const ref = useRef<Round | null>(null)
  const typed = useRef('')
  const put = (v: string) => { typed.current = v; setVal(v) }
  useEffect(() => { ref.current = r }, [r])
  const limit = prefs.seconds * 1000
  const untimed = r?.practice || r?.level.key === 'zen'

  const nextQ = useCallback((x: Omit<Round, 'q' | 'opts'>, last?: string) => {
    let q: Question
    if (x.practice) { const w = Object.values(save.weak); const p = w[x.asked % w.length]; q = { ...p, key: p.text } }
    else do q = ask(x.level.ops, x.level.max, Math.min(1, x.ok / 25), x.table); while (q.key === last)
    return { q, opts: choices(q.answer) }
  }, [save.weak])

  const start = (key: string, practice = false) => {
    const level = LEVELS.find((l) => l.key === key)!
    const base = { level, table: key === 'tables' ? table : undefined, ok: 0, bad: 0, streak: 0, top: 0, score: 0, missed: [], over: false, practice, asked: 0 }
    setR({ ...base, ...nextQ(base) })
    put('')
    setBest(false)
    setCount(practice || key === 'zen' ? 0 : 3)
    clock.reset()
  }
  useEffect(() => {
    if (!count) return
    playSound('move')
    const t = setTimeout(() => { setCount(count - 1); clock.reset() }, 700)
    return () => clearTimeout(t)
  }, [count, clock])

  const end = useCallback((x: Round) => {
    const done = { ...x, over: true }
    ref.current = done
    setR(done)
    if (x.practice) return playSound('win')
    if (x.ok === 0) return playSound('end')
    // Only the standard 60-second game is ranked, so scores are comparable.
    if (x.level.key === 'zen') finish('zen', clock.get(), x.ok, true).then(setBest)
    else if (limit === 60_000) finish(x.level.key, 60_000, x.score, true).then(setBest)
    else playSound('win')
  }, [clock, finish, limit])
  useEffect(() => { if (r && !r.over && !untimed && clock.ms >= limit) end(r) }, [r, clock.ms, limit, end, untimed])

  const answer = useCallback((n: number) => {
    const x = ref.current
    if (!x || x.over || count) return
    const good = n === x.q.answer
    const streak = good ? x.streak + 1 : 0
    const mult = 1 + Math.min(4, Math.floor(streak / 5))
    const next: Round = { ...x, ok: x.ok + (good ? 1 : 0), bad: x.bad + (good ? 0 : 1), streak, top: Math.max(x.top, streak), score: Math.max(0, x.score + (good ? 10 * mult : -5)), missed: good ? x.missed : [...x.missed, x.q], asked: x.asked + 1 }
    playSound(good ? (streak % 5 === 0 ? 'match' : 'pop') : 'miss')
    setFx((f) => ({ k: f.k + 1, good, text: good ? `+${10 * mult}` : `${x.q.text.replace('▢', '?')} → ${x.q.answer}` }))
    put('')
    setSave((s) => {
      const weak = { ...s.weak }
      if (!good) weak[x.q.text] = { text: x.q.text, answer: x.q.answer, n: 2 }
      else if (weak[x.q.text] && --(weak[x.q.text] = { ...weak[x.q.text] }).n <= 0) delete weak[x.q.text]
      const keys = Object.keys(weak)
      if (keys.length > 40) delete weak[keys[0]]
      return { weak }
    })
    const total = x.practice ? 10 : x.level.key === 'zen' ? 20 : Infinity
    if (next.asked >= total) return end(next)
    ref.current = { ...next, ...nextQ(next, x.q.key) }
    setR(ref.current)
  }, [count, end, nextQ, setSave])

  const type = useCallback((k: string) => {
    const x = ref.current
    if (!x || x.over || count) return
    const n = k === 'back' ? typed.current.slice(0, -1) : (typed.current + k).slice(0, 5)
    // Answers count as soon as enough digits are typed.
    if (k !== 'back' && n.length >= String(x.q.answer).length) return answer(Number(n))
    put(n)
  }, [answer, count])
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || e.ctrlKey || e.metaKey) return
      const x = ref.current
      if (!x || x.over) return
      if (/^\d$/.test(e.key)) { if (prefs.input === 'choices') { const o = x.opts[Number(e.key) - 1]; if (o !== undefined) answer(o) } else type(e.key) }
      else if (e.key === 'Backspace') type('back')
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [type, answer, prefs.input])

  const weakN = Object.keys(save.weak).length
  if (!r) {
    return (
      <StartScreen emoji="➗" title="Math Sprint" intro="Answer as many as you can before time runs out. Five right in a row raises your multiplier, up to ×5." onPick={(k) => start(k)}
        options={LEVELS.map((l) => { const b = localBest('math-sprint', l.key); return { ...l, sub: l.key === 'tables' ? `Table of ${table}` : l.sub, foot: b?.score ? `Best ${b.score}` : undefined } })}>
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="w-24 text-slate-400">Table</span>{Array.from({ length: 11 }, (_, i) => i + 2).map((n) => <button key={n} className={pill(table === n)} onClick={() => setTable(n)}>{n}</button>)}</div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="w-24 text-slate-400">Answer with</span><button className={pill(prefs.input === 'keypad')} onClick={() => set({ input: 'keypad' })}>🔢 Number pad</button><button className={pill(prefs.input === 'choices')} onClick={() => set({ input: 'choices' })}>🅰️ Four choices</button></div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="w-24 text-slate-400">Time</span>{[30, 60, 120].map((s) => <button key={s} className={pill(prefs.seconds === s)} onClick={() => set({ seconds: s })}>{s}s</button>)}<span className="text-xs text-slate-500">60s games count for the leaderboard.</span></div>
          {weakN >= 3 && <button className="btn-primary" onClick={() => start('easy', true)}>🎯 Practise your {weakN} tricky sums</button>}
        </div>
      </StartScreen>
    )
  }
  const sc = SCENES[prefs.scene]
  const left = Math.max(0, limit - clock.ms)
  const total = r.practice ? 10 : 20
  const pos = untimed ? r.asked / total : Math.min(1, r.score / Math.max(300, localBest('math-sprint', r.level.key)?.score ?? 0))
  const mult = 1 + Math.min(4, Math.floor(r.streak / 5))
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <style>{`@keyframes ms-q{from{transform:translateY(24px) scale(.9);opacity:0}} .ms-q{animation:ms-q .16s ease-out} @keyframes ms-up{to{transform:translateY(-60px);opacity:0}} .ms-up{animation:ms-up .8s forwards} @keyframes ms-shake{25%,75%{transform:translateX(-8px)}50%{transform:translateX(8px)}} .ms-shake{animation:ms-shake .3s} @keyframes ms-cd{from{transform:scale(2.4);opacity:0}} .ms-cd{animation:ms-cd .5s}`}</style>
      <div className="relative overflow-hidden rounded-3xl p-4 text-white shadow-2xl sm:p-6" style={{ background: sc.bg }}>
        {Array.from({ length: 14 }, (_, i) => <span key={i} className="tile-float pointer-events-none absolute text-sm opacity-60" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-i * 1.1}s`, animationDuration: `${7 + (i % 4)}s` }}>{sc.trail}</span>)}
        <div className="relative flex items-center justify-between text-lg font-extrabold tabular-nums">
          <span>{untimed ? `${r.asked} / ${total}` : `⏱ ${Math.ceil(left / 1000)}s`}</span>
          <span className={`rounded-full px-3 py-0.5 transition ${mult > 1 ? 'scale-110 bg-amber-400 text-slate-950' : 'bg-black/30'}`}>×{mult}</span>
          <span>{r.score} pts</span>
        </div>
        <div className="relative mt-3 h-9 rounded-full bg-black/30"><span className="absolute top-1/2 -translate-y-1/2 text-3xl transition-all duration-300" style={{ left: `calc(${pos * 88}% )` }}><span className="inline-block" style={{ transform: prefs.scene === 'space' ? 'rotate(45deg)' : 'scaleX(-1)' }}>{sc.hero}</span></span><span className="absolute right-1 top-1/2 -translate-y-1/2 text-2xl">{sc.goal}</span></div>
        {!untimed && <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-black/30"><div className={`h-full rounded-full ${left < 10_000 ? 'bg-red-400' : 'bg-white/90'}`} style={{ width: `${(left / limit) * 100}%`, transition: 'width .25s linear' }} /></div>}
        <div className="relative flex min-h-44 flex-col items-center justify-center text-center">
          {count > 0 ? <p key={count} className="ms-cd text-8xl font-extrabold">{count}</p> : r.over ? <p className="pop text-6xl">🏁</p> : (
            <div key={`q${r.asked}`} className="ms-q">
              <p className="text-5xl font-extrabold tabular-nums drop-shadow-lg sm:text-7xl" style={{ fontFamily: 'var(--font-display)' }}>{r.q.text.replace('▢', val || '▢')}</p>
              {prefs.input === 'keypad' && !r.q.text.includes('▢') && <p className="mt-2 text-4xl font-extrabold tabular-nums text-amber-300">= {val || <span className="animate-pulse opacity-70">?</span>}</p>}
            </div>
          )}
          {fx.text && !r.over && <p key={`fx${fx.k}`} className={`ms-up absolute top-2 rounded-full px-3 py-1 font-extrabold ${fx.good ? 'bg-emerald-500' : 'bg-red-500'}`}>{fx.text}</p>}
        </div>
      </div>
      {r.over ? (
        <ResultCard emoji={r.practice ? '💪' : r.ok > 25 ? '🏆' : '🎉'} title={r.practice ? 'Practice done!' : untimed ? 'Nicely done!' : 'Time’s up!'} best={best} stats={[['Score', r.score], ['Correct', r.ok], ['Accuracy', `${Math.round((r.ok / Math.max(1, r.ok + r.bad)) * 100)}%`], ['Best streak', r.top]]}>
          {r.missed.length > 0 && <div className="w-full rounded-xl bg-slate-800/60 p-3 text-left text-sm"><p className="mb-1 font-semibold">Look at these again</p><div className="flex flex-wrap gap-2">{r.missed.slice(0, 12).map((q, i) => <span key={i} className="rounded-lg bg-slate-900 px-2 py-1 tabular-nums">{q.text.replace('▢', '?')} <b className="text-emerald-300">{q.answer}</b></span>)}</div></div>}
          <button className="btn-primary" onClick={() => start(r.level.key)}>Play again</button>
          <button className="btn-ghost" onClick={() => setR(null)}>Levels</button>
          <ShareButton text={`MindGames Math Sprint (${r.level.label}): ${r.score} points, ${r.ok} right ➗\n${location.origin}${import.meta.env.BASE_URL}math-sprint`} />
        </ResultCard>
      ) : prefs.input === 'choices' ? (
        <div className="grid grid-cols-2 gap-3">{r.opts.map((o, i) => <button key={`${r.asked}-${i}`} disabled={count > 0} className="card py-6 text-3xl font-extrabold tabular-nums transition hover:-translate-y-0.5 hover:border-emerald-500 active:scale-95" onClick={() => answer(o)}>{o}</button>)}</div>
      ) : (
        <div className="mx-auto grid max-w-sm touch-manipulation grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'].map((k, i) => (k ? <button key={i} disabled={count > 0} aria-label={k === 'back' ? 'Delete' : k} className="rounded-2xl border border-slate-700 bg-slate-800 py-3.5 text-2xl font-extrabold shadow-[inset_0_-4px_0_rgba(0,0,0,.25)] transition hover:bg-slate-700 active:translate-y-0.5" onClick={() => type(k)}>{k === 'back' ? '⌫' : k}</button> : <span key={i} />))}
        </div>
      )}
      {!r.over && <div className="flex justify-between text-sm text-slate-500"><button className="hover:text-slate-300" onClick={() => setR(null)}>← Stop</button>{r.practice && <span>Get each one right twice to clear it</span>}</div>}
      {r.over && <StatRow items={[['Tricky sums saved', weakN]]} />}
    </div>
  )
}
