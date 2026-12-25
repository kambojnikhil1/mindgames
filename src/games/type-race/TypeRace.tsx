import { useCallback, useEffect, useRef, useState } from 'react'
import { BG, BOTS, ResultCard, ShareButton, StartScreen, StatRow, localBest, pill, playSound, useClock, useFinish, useGameSave, useGameSettings } from '../../platform/sdk'
import Car from './Car'
import { PACE, TYPE_DEFAULTS } from './prefs'
import { pickText, type TextKind } from './text'

const MODES: { key: string; emoji: string; label: string; sub: string; text: TextKind; secs?: number; bg: string }[] = [
  { key: 'easy', emoji: '🐣', label: 'Short race', sub: 'Simple sentences', text: 'easy', bg: BG.green },
  { key: 'normal', emoji: '🏎️', label: 'Grand race', sub: 'Everyday writing', text: 'normal', bg: BG.blue },
  { key: 'hard', emoji: '🔥', label: 'Pro race', sub: 'Numbers & punctuation', text: 'hard', bg: BG.red },
  { key: 'words60', emoji: '⏱️', label: '60-second test', sub: 'Common words', text: 'words', secs: 60, bg: BG.violet },
  { key: 'words30', emoji: '⚡', label: '30-second burst', sub: 'Common words', text: 'words', secs: 30, bg: BG.orange },
]
interface Save { last: number[]; miss: Record<string, number> }
interface Round { mode: (typeof MODES)[number]; text: string; rivals: { name: string; avatar: string; color: string; wpm: number; wob: number }[]; over: boolean }

export default function TypeRace() {
  const [prefs, set] = useGameSettings('type-race', TYPE_DEFAULTS)
  const [save, setSave] = useGameSave<Save>('type-race', { last: [], miss: {} })
  const [r, setR] = useState<Round | null>(null)
  const [typed, setTyped] = useState('')
  const [count, setCount] = useState(0)
  const [errs, setErrs] = useState(0)
  const [keys, setKeys] = useState(0)
  const [best, setBest] = useState(false)
  const [res, setRes] = useState<{ wpm: number; acc: number; place: number } | null>(null)
  const [spark, setSpark] = useState<number[]>([])
  const clock = useClock(!!r && !r.over && count === 0)
  const finish = useFinish('type-race')
  const input = useRef<HTMLInputElement>(null)
  const caret = useRef<HTMLSpanElement>(null)

  const avg = save.last.length ? Math.round(save.last.reduce((a, b) => a + b, 0) / save.last.length) : 30
  const start = (key: string) => {
    const mode = MODES.find((m) => m.key === key)!
    const w = prefs.pace === 'match' ? [avg * 0.85, avg, avg * 1.12] : PACE[prefs.pace].wpm
    const colors = ['#0ea5e9', '#f59e0b', '#a855f7', '#22c55e']
    setR({ mode, text: pickText(mode.text), over: false, rivals: mode.secs ? [] : BOTS.slice(0, prefs.rivals).map((b, i) => ({ name: b.name, avatar: b.avatar, color: colors[i] === prefs.car ? '#64748b' : colors[i], wpm: w[i % 3] * (0.93 + Math.random() * 0.14), wob: Math.random() * 6 })) })
    setTyped('')
    setErrs(0)
    setKeys(0)
    setRes(null)
    setBest(false)
    setSpark([])
    setCount(3)
    clock.reset()
    setTimeout(() => input.current?.focus(), 50)
  }
  useEffect(() => {
    if (!count) return
    playSound('move')
    const t = setTimeout(() => { setCount(count - 1); clock.reset(); if (count === 1) input.current?.focus() }, 800)
    return () => clearTimeout(t)
  }, [count, clock])

  const good = r ? [...typed].filter((c, i) => c === r.text[i]).length : 0
  const mins = Math.max(clock.ms, 600) / 60_000
  const wpm = Math.round(good / 5 / mins)
  const rivalAt = useCallback((x: Round['rivals'][number], ms: number, len: number) => Math.min(1, ((x.wpm * 5 * (ms / 60_000)) + Math.sin(ms / 900 + x.wob) * 1.6 * Math.min(1, ms / 3000)) / len), [])

  const end = useCallback((x: Round, text: string, errors: number, presses: number) => {
    const ms = x.mode.secs ? x.mode.secs * 1000 : Math.max(500, clock.get())
    const ok = [...text].filter((c, i) => c === x.text[i]).length
    const w = Math.round(ok / 5 / (ms / 60_000)), acc = Math.round((1 - errors / Math.max(1, presses)) * 100)
    const place = 1 + x.rivals.filter((b) => rivalAt(b, ms, x.text.length) >= 1).length
    setR({ ...x, over: true })
    setRes({ wpm: w, acc, place })
    setSave((s) => ({ ...s, last: [...s.last, w].slice(-12) }))
    // Mashing keys gives a low accuracy; that does not go on the leaderboard.
    if (w >= 3 && acc >= 75) finish(x.mode.key, ms, w, true).then(setBest)
    else playSound('end')
  }, [clock, finish, rivalAt, setSave])

  useEffect(() => { if (r?.mode.secs && !r.over && clock.ms >= r.mode.secs * 1000) end(r, typed, errs, keys) }, [r, clock.ms, typed, errs, keys, end])
  const sec = Math.floor(clock.ms / 1000)
  useEffect(() => { if (r && !r.over && sec > 1) setSpark((s) => [...s, wpm].slice(-60)) }, [sec]) // eslint-disable-line react-hooks/exhaustive-deps
  // Keep the current line in view inside the text box.
  useEffect(() => { const c = caret.current, box = c?.closest<HTMLElement>('[data-box]'); if (c && box) box.scrollTo({ top: Math.max(0, c.offsetTop - box.clientHeight / 2 + 10), behavior: 'smooth' }) }, [typed])

  const change = (v: string) => {
    if (!r || r.over || count) return
    // Phones like to swap in curly quotes and dashes.
    let next = v.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').slice(0, r.text.length)
    // Do not run far ahead of a mistake.
    const firstBad = [...next].findIndex((c, i) => c !== r.text[i])
    if (firstBad >= 0 && next.length > firstBad + 8) next = next.slice(0, firstBad + 8)
    let e = errs, k = keys
    if (next.length > typed.length) {
      for (let i = typed.length; i < next.length; i++) {
        k++
        if (next[i] !== r.text[i]) { e++; const c = r.text[i]; if (c !== ' ') setSave((s) => ({ ...s, miss: { ...s.miss, [c]: (s.miss[c] ?? 0) + 1 } })) }
      }
      if (e > errs) playSound('miss')
      else if (prefs.clicks) playSound('pop')
    }
    setErrs(e)
    setKeys(k)
    setTyped(next)
    if (next === r.text) end(r, next, e, k)
  }

  if (!r) {
    const tricky = Object.entries(save.miss).sort((a, b) => b[1] - a[1]).slice(0, 6)
    return (
      <StartScreen emoji="⌨️" title="Type Race" intro="Type the text to drive your car. Fix mistakes to keep moving. How fast can you go?" onPick={start}
        options={MODES.map((m) => { const b = localBest('type-race', m.key); return { ...m, foot: b?.score ? `Best ${b.score} wpm` : undefined } })}>
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-400">🤖 Computer rivals</span>{(Object.keys(PACE) as (keyof typeof PACE)[]).map((k) => <button key={k} className={pill(prefs.pace === k)} onClick={() => set({ pace: k })}>{PACE[k].label}{k === 'match' ? ` (~${avg})` : ` ${PACE[k].wpm[0]}–${PACE[k].wpm[2]} wpm`}</button>)}</div>
          {save.last.length > 1 && <><StatRow items={[['Average', `${avg} wpm`], ['Last', `${save.last.at(-1)} wpm`], ['Races', save.last.length === 12 ? '12+' : save.last.length]]} /><Spark data={save.last} label="Your recent speeds" /></>}
          {tricky.length > 0 && <p className="text-sm text-slate-400">Keys you miss most: {tricky.map(([c]) => <kbd key={c} className="ml-1 rounded-md border border-slate-600 bg-slate-800 px-2 py-0.5 font-mono text-slate-100">{c}</kbd>)}</p>}
        </div>
      </StartScreen>
    )
  }
  const me = r.mode.secs ? Math.min(1, clock.ms / (r.mode.secs * 1000)) : good / r.text.length
  const lanes = [{ name: 'You', avatar: '🙂', color: prefs.car, at: me, speed: res?.wpm ?? wpm, bot: false }, ...r.rivals.map((b) => ({ ...b, at: rivalAt(b, clock.ms, r.text.length), speed: Math.round(b.wpm), bot: true }))]
  const running = count === 0 && !r.over
  const at = typed.length
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <style>{`@keyframes tr-spin{to{transform:rotate(360deg)}} @keyframes tr-road{to{background-position-x:-60px}} .tr-road{background:repeating-linear-gradient(90deg,rgba(255,255,255,.75) 0 30px,transparent 30px 60px)} .tr-go .tr-road{animation:tr-road .5s linear infinite} @keyframes tr-caret{50%{opacity:0}} .tr-caret{position:absolute;left:-1px;top:.1em;bottom:.1em;width:3px;border-radius:2px;background:var(--a-400);animation:tr-caret 1s step-end infinite} @keyframes tr-cd{from{transform:scale(2.4);opacity:0}} .tr-cd{animation:tr-cd .5s}`}</style>
      <div className={`relative overflow-hidden rounded-3xl shadow-2xl ${running ? 'tr-go' : ''}`} style={{ background: 'linear-gradient(#7dd3fc,#e0f2fe 60px,#65a30d 60px,#4d7c0f 78px,#374151 78px)' }}>
        <div className="flex h-[78px] items-end justify-around px-4 pb-1 text-3xl" aria-hidden><span>🌲</span><span>🏠</span><span>🌳</span><span className="hidden sm:inline">🎡</span><span>🌲</span><span className="hidden sm:inline">🏰</span><span>🌳</span></div>
        <div className="relative pr-7">
          <div className="absolute inset-y-0 right-0 w-6" style={{ background: 'repeating-conic-gradient(#fff 0 25%,#111 0 50%) 0 0/12px 12px' }} />
          {lanes.map((l) => (
            <div key={l.name} className="relative h-14">
              <div className="tr-road absolute inset-x-0 bottom-0 h-[3px] opacity-60" />
              <div className="absolute bottom-1.5 w-20 transition-[left] duration-300 ease-linear sm:w-24" style={{ left: `calc(${l.at} * (100% - 6rem))` }}><Car color={l.color} moving={running} /></div>
              <span className="absolute left-2 top-0.5 rounded-full bg-black/45 px-2 text-[11px] font-semibold text-white">{l.avatar} {l.name}{l.bot && ' 🤖'} · {l.speed} wpm{l.at >= 1 && !r.mode.secs ? ' 🏁' : ''}</span>
            </div>
          ))}
        </div>
        {count > 0 && <div className="absolute inset-0 flex items-center justify-center bg-black/35"><span key={count} className="tr-cd flex h-28 w-28 items-center justify-center rounded-full text-6xl font-extrabold text-white shadow-2xl" style={{ background: ['', '#22c55e', '#f59e0b', '#ef4444'][count] }}>{count}</span></div>}
      </div>
      {res ? (
        <ResultCard emoji={!r.rivals.length ? '⌨️' : ['🥇', '🥈', '🥉', '🏁', '🏁'][res.place - 1]} title={r.rivals.length ? (res.place === 1 ? 'You won the race!' : `You finished ${['', '1st', '2nd', '3rd', '4th', '5th'][res.place]}`) : `${res.wpm} words per minute`} best={best} stats={[['Speed', `${res.wpm} wpm`], ['Accuracy', `${res.acc}%`], ['Mistakes', errs]]}>
          {res.acc < 75 && <p className="w-full text-sm text-amber-300">Accuracy below 75% doesn’t count for the leaderboard. Slow down a little!</p>}
          {spark.length > 4 && <div className="w-full"><Spark data={spark} label="Speed during this race" /></div>}
          <button className="btn-primary" onClick={() => start(r.mode.key)}>Race again</button>
          <button className="btn-ghost" onClick={() => setR(null)}>All modes</button>
          <ShareButton text={`MindGames Type Race: ${res.wpm} wpm at ${res.acc}% accuracy ⌨️🏎️\n${location.origin}${import.meta.env.BASE_URL}type-race`} />
        </ResultCard>
      ) : (
        <>
          <div className="card cursor-text" onClick={() => input.current?.focus()}>
            <div className="mb-2 flex justify-between text-sm font-semibold tabular-nums text-slate-400"><span>{wpm} wpm</span><span>{Math.round((1 - errs / Math.max(1, keys)) * 100)}% accurate</span><span>⏱ {r.mode.secs ? Math.max(0, Math.ceil(r.mode.secs - clock.ms / 1000)) : Math.floor(clock.ms / 1000)}s</span></div>
            <div data-box className={`relative max-h-48 overflow-hidden font-mono leading-relaxed ${prefs.big ? 'text-3xl' : 'text-xl sm:text-2xl'}`} aria-label={r.text}>
              {/* Whole words stay together so lines break where they should. */}
              {r.text.split(/(?<= )/).reduce<{ out: React.ReactNode[]; i: number }>((acc, w) => {
                const s = acc.i
                acc.out.push(<span key={s} className="inline-block whitespace-pre">{[...w].map((c, k) => { const i = s + k; const st = i < at ? (typed[i] === c ? 'text-emerald-400' : 'rounded bg-red-500/80 text-white') : 'text-slate-400'; return <span key={i} ref={i === at ? caret : undefined} className={`relative ${st}`}>{i === at && <span className="tr-caret" />}{c}</span> })}</span>)
                acc.i += w.length
                return acc
              }, { out: [], i: 0 }).out}
            </div>
            <input ref={input} value={typed} onChange={(e) => change(e.target.value)} onPaste={(e) => e.preventDefault()} className="absolute h-px w-px opacity-0" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} aria-label="Type here" />
          </div>
          <div className="flex justify-between text-sm text-slate-500"><button className="hover:text-slate-300" onClick={() => setR(null)}>← Leave race</button><span>Tap the text if the keyboard hides</span></div>
        </>
      )}
    </div>
  )
}

function Spark({ data, label }: { data: number[]; label: string }) {
  const max = Math.max(...data, 10), pts = data.map((v, i) => `${(i / (data.length - 1)) * 300},${58 - (v / max) * 50}`).join(' ')
  return (
    <figure>
      <svg viewBox="0 0 300 62" className="h-16 w-full" preserveAspectRatio="none" role="img" aria-label={`${label}: ${data.join(', ')} words per minute`}>
        <polyline points={`0,62 ${pts} 300,62`} fill="var(--a-500)" opacity=".15" /><polyline points={pts} fill="none" stroke="var(--a-400)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <figcaption className="text-center text-xs text-slate-500">{label} · top {Math.max(...data)} wpm</figcaption>
    </figure>
  )
}
