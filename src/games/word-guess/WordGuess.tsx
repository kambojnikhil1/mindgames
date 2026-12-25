import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BG, ResizeHandle, ResultCard, ShareButton, StartScreen, StatRow, dayKey, dayNumber, pill, playSound, useClock, useFinish, useGameSave, useGameSettings } from '../../platform/sdk'
import { ANSWERS } from './answers'
import { TRIES, answerFor, dictionary, hardModeProblem, judge, keyMarks } from './engine'
import { WORD_DEFAULTS } from './prefs'
import './word.css'

interface Save {
  daily: { day: number; guesses: string[]; done: boolean }
  played: number
  won: number
  streak: number
  bestStreak: number
  lastWinDay: number
  dist: number[]
}
const EMPTY: Save = { daily: { day: 0, guesses: [], done: false }, played: 0, won: 0, streak: 0, bestStreak: 0, lastWinDay: -1, dist: [0, 0, 0, 0, 0, 0] }
interface Round { kind: 'daily' | 'free'; len: number; answer: string; guesses: string[]; hints: number[]; over: boolean; day: number }

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const PRAISE = ['Unbelievable!', 'Genius!', 'Brilliant!', 'Great work!', 'Nice!', 'Phew, just in time!']

export default function WordGuess() {
  const [prefs, setPrefs] = useGameSettings('word-guess', WORD_DEFAULTS)
  const [save, setSave] = useGameSave<Save>('word-guess', EMPTY)
  const [r, setR] = useState<Round | null>(null)
  const [cur, setCur] = useState('')
  const [msg, setMsg] = useState('')
  const [shake, setShake] = useState(0)
  const [live, setLive] = useState(false) // animate only guesses made just now
  const [best, setBest] = useState(false)
  const clock = useClock(!!r && !r.over)
  const finish = useFinish('word-guess')
  const busy = useRef(false)
  const timer = useRef(0)

  const start = (key: string) => {
    setCur('')
    setMsg('')
    setLive(false)
    setBest(false)
    clock.reset()
    if (key === 'daily') {
      const day = dayNumber()
      const d = save.daily.day === day ? save.daily : { day, guesses: [], done: false }
      setR({ kind: 'daily', len: 5, answer: answerFor(5, day), guesses: d.guesses, hints: [], over: d.done, day })
    } else {
      const len = Number(key)
      setR({ kind: 'free', len, answer: ANSWERS[len][Math.floor(Math.random() * ANSWERS[len].length)], guesses: [], hints: [], over: false, day: 0 })
    }
  }
  useEffect(() => { if (r) dictionary(r.len) }, [r?.len]) // eslint-disable-line react-hooks/exhaustive-deps

  const say = (t: string, ms = 1800) => {
    setMsg(t)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(''), ms)
  }

  const submit = useCallback(async () => {
    if (!r || r.over || busy.current) return
    const bad = (t: string) => { say(t); setShake((x) => x + 1); playSound('miss') }
    if (cur.length < r.len) return bad('Not enough letters')
    if (r.guesses.includes(cur)) return bad('You already tried that')
    busy.current = true
    const ok = (await dictionary(r.len)).has(cur)
    busy.current = false
    if (!ok) return bad('Not in the word list')
    const hm = prefs.hard ? hardModeProblem(cur, r.guesses, r.answer) : null
    if (hm) return bad(hm)
    const guesses = [...r.guesses, cur]
    const won = cur === r.answer
    const over = won || guesses.length === TRIES
    setLive(true)
    setCur('')
    setR({ ...r, guesses, over })
    playSound('pop')
    if (r.kind === 'daily') {
      setSave((s) => {
        const n: Save = { ...s, daily: { day: r.day, guesses, done: over } }
        if (!over) return n
        n.played++
        n.streak = won ? (s.lastWinDay === r.day - 1 ? s.streak + 1 : 1) : 0
        if (won) {
          n.won++
          n.lastWinDay = r.day
          n.dist = s.dist.map((v, i) => (i === guesses.length - 1 ? v + 1 : v))
        }
        n.bestStreak = Math.max(s.bestStreak, n.streak)
        return n
      })
    }
    if (over) {
      const t = clock.get()
      setTimeout(() => {
        if (won) {
          say(PRAISE[guesses.length - 1], 3000)
          // Hints cost a guess each on the leaderboard.
          finish(r.kind === 'daily' ? `daily-${dayKey()}` : `free-${r.len}`, t, guesses.length + r.hints.length).then(setBest)
        } else playSound('end')
      }, r.len * 160 + 500)
    }
  }, [r, cur, prefs.hard, clock, finish, setSave])

  const type = useCallback((k: string) => {
    if (!r || r.over) return
    if (k === 'enter') submit()
    else if (k === 'back') setCur((c) => c.slice(0, -1))
    else setCur((c) => (c.length < r.len ? c + k : c))
  }, [r, submit])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return
      if (e.key === 'Enter') { e.preventDefault(); type('enter') }
      else if (e.key === 'Backspace') type('back')
      else if (/^[a-z]$/i.test(e.key)) type(e.key.toLowerCase())
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [type])

  const marks = useMemo(() => (r ? keyMarks(r.guesses, r.answer) : {}), [r])

  if (!r) {
    const today = save.daily.day === dayNumber() ? save.daily : null
    return (
      <StartScreen
        emoji="🔤" title="Word Guess" intro="Find the secret word in six tries. Every guess tells you which letters are right, close or missing."
        onPick={start}
        options={[
          { key: 'daily', emoji: '📅', label: `Daily word #${dayNumber()}`, sub: 'The same word for everyone', bg: BG.green, foot: today?.done ? '✓ Played: see result' : today?.guesses.length ? `${today.guesses.length}/6 so far` : `🔥 Streak ${save.streak}` },
          { key: '4', emoji: '🐣', label: '4 letters', sub: 'Gentle practice', bg: BG.blue },
          { key: '5', emoji: '🎯', label: '5 letters', sub: 'Unlimited words', bg: BG.violet },
          { key: '6', emoji: '🧠', label: '6 letters', sub: 'For word lovers', bg: BG.orange },
        ]}
      >
        <div className="card space-y-3">
          <StatRow items={[['Daily played', save.played], ['Win rate', save.played ? `${Math.round((save.won / save.played) * 100)}%` : '–'], ['Streak', save.streak], ['Best streak', save.bestStreak]]} />
          <Distribution dist={save.dist} />
        </div>
      </StartScreen>
    )
  }

  const won = r.guesses.at(-1) === r.answer
  const status = won ? 'won' : r.over ? 'lost' : 'playing'
  const emoji = { hit: prefs.contrast ? '🟠' : '🟢', near: prefs.contrast ? '🔵' : '🟡', miss: '⚫' }
  const shareText = `MindGames Word ${r.kind === 'daily' ? `#${r.day}` : `(${r.len})`} ${won ? r.guesses.length : 'X'}/${TRIES}${prefs.hard ? '*' : ''}\n\n${r.guesses.map((g) => judge(g, r.answer).map((m) => emoji[m]).join('')).join('\n')}\n\n${location.origin}${import.meta.env.BASE_URL}word-guess`
  const hint = () => {
    const left = [...r.answer].map((_, i) => i).filter((i) => !r.hints.includes(i) && !r.guesses.some((g) => g[i] === r.answer[i]))
    if (!left.length) return
    const i = left[Math.floor(Math.random() * left.length)]
    setR({ ...r, hints: [...r.hints, i] })
    say(`Letter ${i + 1} is ${r.answer[i].toUpperCase()}`, 3000)
  }

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div className={`wg wg-${prefs.tile} ${prefs.contrast ? 'contrast' : ''} relative rounded-3xl border border-slate-800 bg-slate-900/70 p-3 sm:p-5`} style={{ ['--tile' as string]: `calc(var(--board-w, 460px) / ${r.len + 1})` }}>
          <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center" aria-live="polite">
            {msg && <span className="pop rounded-full bg-slate-50 px-4 py-2 font-bold text-slate-950 shadow-xl">{msg}</span>}
          </div>
          <div className="mx-auto grid gap-1.5 sm:gap-2" style={{ maxWidth: `clamp(200px, calc((100vh - 440px) * ${r.len / TRIES}), calc(${r.len} * 4.6rem + var(--board-w, 460px) * 0.12))` }} role="grid" aria-label="Guesses">
            {Array.from({ length: TRIES }, (_, row) => {
              const g = r.guesses[row]
              const active = row === r.guesses.length && !r.over
              const text = g ?? (active ? cur : '')
              const m = g ? judge(g, r.answer) : null
              const fresh = live && row === r.guesses.length - 1
              return (
                <div key={active ? `a${shake}` : row} className={`wg-row grid gap-1.5 sm:gap-2 ${active && shake ? 'shake' : ''} ${won && !live && row === r.guesses.length - 1 ? 'win' : ''}`} style={{ gridTemplateColumns: `repeat(${r.len}, 1fr)` }} role="row">
                  {Array.from({ length: r.len }, (_, i) => (
                    <div key={i} role="gridcell" aria-label={text[i] ? `${text[i]}${m ? `, ${{ hit: 'correct', near: 'wrong place', miss: 'not in word' }[m[i]]}` : ''}` : 'empty'} className={`wg-tile ${m ? `show ${m[i]} ${fresh ? '' : 'still'}` : text[i] ? 'typed' : ''}`} style={{ ['--i' as string]: i }}>
                      {text[i] ?? (active && r.hints.includes(i) ? <span className="opacity-35">{r.answer[i]}</span> : '')}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
          <div className="mt-4 space-y-1.5">
            {ROWS.map((row, i) => (
              <div key={row} className="flex justify-center gap-1 sm:gap-1.5" style={i === 1 ? { paddingInline: '5%' } : undefined}>
                {i === 2 && <button className="wg-key !flex-[1.6] text-xs" onClick={() => type('enter')}>Enter</button>}
                {[...row].map((k) => <button key={k} className={`wg-key ${marks[k] ?? ''}`} onClick={() => type(k)}>{k}</button>)}
                {i === 2 && <button className="wg-key !flex-[1.6] text-lg" onClick={() => type('back')} aria-label="Delete letter">⌫</button>}
              </div>
            ))}
          </div>
          <ResizeHandle />
        </div>
      </div>
      <div className="space-y-4">
        {r.over ? (
          <ResultCard emoji={won ? '🏆' : '📖'} title={won ? `Got it in ${r.guesses.length}!` : 'So close!'} best={best} stats={r.kind === 'daily' ? [['Streak', `🔥 ${save.streak}`], ['Win rate', `${Math.round((save.won / Math.max(1, save.played)) * 100)}%`]] : []}>
            <p className="w-full text-slate-300">The word was <b className="text-xl uppercase tracking-widest text-emerald-300">{r.answer}</b></p>
            <ShareButton text={shareText} />
            <button className="btn-primary" onClick={() => start(r.kind === 'free' ? String(r.len) : '5')}>{r.kind === 'daily' ? 'Practice words' : 'Next word'}</button>
            {r.kind === 'daily' && <p className="w-full text-sm text-slate-400">A new daily word arrives in {hoursLeft()}.</p>}
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            <p className="font-semibold">{r.kind === 'daily' ? `📅 Daily word #${r.day}` : `🎯 ${r.len}-letter word`} <span className="text-slate-400">· try {r.guesses.length + 1} of {TRIES}</span></p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={hint} disabled={r.hints.length >= 2}>💡 Hint ({2 - r.hints.length})</button>
              {r.kind === 'free' && <button className="btn-ghost" onClick={() => { setR({ ...r, over: true }); setLive(false) }}>🏳️ Give up</button>}
              <button className={pill(prefs.hard)} disabled={r.guesses.length > 0} onClick={() => setPrefs({ hard: !prefs.hard })} title="Every clue must be used in later guesses">Hard mode</button>
            </div>
            <p className="text-xs text-slate-500">Each hint counts as one extra guess on the leaderboard.</p>
          </div>
        )}
        {r.kind === 'daily' && status !== 'playing' && <div className="card"><Distribution dist={save.dist} now={won ? r.guesses.length : 0} /></div>}
        <div className="card space-y-2 text-sm text-slate-300">
          {([['hit', 'Right letter, right place'], ['near', 'In the word, wrong place'], ['miss', 'Not in the word']] as const).map(([k, t]) => (
            <p key={k} className={`wg ${prefs.contrast ? 'contrast' : ''} flex items-center gap-2`}><span className="inline-block h-5 w-5 rounded-md" style={{ background: `var(--${k})` }} /> {t}</p>
          ))}
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => setR(null)}>← All modes</button>
      </div>
    </div>
  )
}

function hoursLeft() {
  const ms = 86_400_000 - (Date.now() % 86_400_000)
  return `${Math.floor(ms / 3_600_000)}h ${Math.floor((ms % 3_600_000) / 60_000)}m`
}
function Distribution({ dist, now }: { dist: number[]; now?: number }) {
  const max = Math.max(1, ...dist)
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">Daily guesses</p>
      {dist.map((v, i) => (
        <div key={i} className="mb-1 flex items-center gap-2 text-sm tabular-nums">
          <span className="w-3 text-slate-400">{i + 1}</span>
          <span className={`rounded px-2 text-right font-bold ${now === i + 1 ? 'bg-emerald-500' : 'bg-slate-700'}`} style={{ width: `${8 + (v / max) * 88}%`, color: now === i + 1 ? 'var(--on-accent)' : undefined }}>{v}</span>
        </div>
      ))}
    </div>
  )
}
