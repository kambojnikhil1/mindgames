import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { celebrate, formatTime, submitScore, useAuth, useGameSave, useGameSettings } from '../../platform/sdk'
import { soundsEnabled } from '../../lib/theme'
import { ANIMALS, FREE, GOOD_KEYS, GOODS, KINDS, LEVELS, levelPoints, RUSH, UPGRADES, type Mode, type Stats, type UpgradeKey } from './data'
import type { FarmScene, FarmState } from './scene'
import { FarmSound } from './sound'
import { difficultyOf, FARM_DEFAULTS, NEW_SAVE, readSave, totalPoints, totalStars, withDay, type FarmSave } from './prefs'
import { TripMap } from './TripMap'
import { BadgeScreen, EndScreen, goalIcon, LevelScreen, MapScreen, MarketScreen, Panel, SettingsScreen, Stars, StoreScreen, UpgradeScreen, type Result } from './screens'
import './farm.css'

type Open = { kind: 'level'; i: number } | { kind: 'upgrades' | 'settings' | 'pause' | 'market' | 'store' | 'badges' } | null

export default function Farm() {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<FarmScene | null>(null)
  const sound = useRef<FarmSound | null>(null)
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('farm', FARM_DEFAULTS)
  const [raw, setSave, { clear }] = useGameSave<FarmSave>('farm', NEW_SAVE)
  const save = readSave(raw)
  const [inside, setInside] = useState(false)
  const [round, setRound] = useState(0)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(false)
  /** What is being played; null = the level map. */
  const [game, setGame] = useState<{ mode: Mode; level: number } | null>(null)
  const [st, setSt] = useState<FarmState | null>(null)
  const [open, setOpen] = useState<Open>(null)
  const [end, setEnd] = useState<Result | null>(null)
  const [toast, setToast] = useState('')
  const [isFull, setIsFull] = useState(false)
  const difficulty = difficultyOf(prefs.difficulty)
  const muted = !soundsEnabled()
  const playing = !!game && !end

  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // The game covers the whole page: stop the page behind it from scrolling.
  useEffect(() => {
    if (!inside) return
    const old = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = old
      sound.current?.dispose()
      sound.current = null
    }
  }, [inside])

  const timer = useRef(0)
  const say = useCallback((t: string) => {
    setToast(t)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 2600)
  }, [])

  useEffect(() => {
    if (!inside || !host.current) return
    let dead = false
    let mine: FarmScene | null = null
    import('./scene')
      .then(({ FarmScene }) => {
        if (dead || !host.current) return
        mine = new FarmScene(host.current, prefs.quality)
        mine.onState = setSt
        mine.onToast = say
        mine.onStore = () => setOpen({ kind: 'store' })
        mine.onMarket = () => setOpen({ kind: 'market' })
        mine.sound = sound.current
        return mine.load((p) => !dead && setProgress(p))
      })
      .then(() => {
        if (dead) return
        scene.current = mine
        setReady(true)
      })
      .catch((e) => {
        console.error(e)
        if (!dead) setError(true)
      })
    return () => {
      dead = true
      window.clearTimeout(timer.current)
      mine?.dispose()
      scene.current = null
    }
  }, [inside, round, prefs.quality, say])

  // The day is over: work out stars and points.
  const finish = (won: boolean) => {
    if (!game || !st) return
    const s = scene.current?.result() ?? st
    const { mode, level } = game
    const winner = won && mode === 'level'
    const day: Partial<Stats> = { coins: s.earned, orders: s.served, foxes: s.chased, wins: winner ? 1 : 0, perfect: winner && s.stars === 3 ? 1 : 0 }
    for (const g of GOOD_KEYS) day[g] = s.made[g]
    const done = withDay(save, day)
    const badges = done.fresh
    if (mode === 'rush') {
      const points = Math.round(s.earned / 15)
      setEnd({ won: true, mode, level, stars: 0, time: s.time, points, earned: s.earned, record: s.earned > save.rush, badges })
      setSave({ ...done.save, points: done.save.points + points, rush: Math.max(save.rush, s.earned) })
      if (s.earned) void submitScore(user?.id ?? null, 'farm', 'rush', 300000, s.earned, true)
      return
    }
    if (!won) {
      setSave(done.save)
      setEnd({ won, mode, level, stars: 0, time: s.time, points: 0, earned: s.earned, record: false, badges })
      return
    }
    const worth = levelPoints(level, s.stars, difficulty)
    const old = save.best[level]
    // The first win pays in full. After that: whatever is better than before, or a fifth for the work.
    const points = old ? Math.max(worth - old.points, Math.round(worth / 25) * 5) : worth
    const best = { stars: Math.max(s.stars, old?.stars ?? 0), points: Math.max(worth, old?.points ?? 0) }
    const after = { ...done.save, points: done.save.points + points, best: { ...save.best, [level]: best } }
    setSave(after)
    setEnd({ won, mode, level, stars: s.stars, time: s.time, points, earned: s.earned, record: !old || s.stars > old.stars, badges })
    celebrate(60 + s.stars * 50)
    void submitScore(user?.id ?? null, 'farm', 'campaign', s.time * 1000, totalPoints(after), true)
  }
  const onEnd = useRef(finish)
  useEffect(() => {
    onEnd.current = finish
  })
  useEffect(() => {
    if (ready && scene.current) scene.current.onEnd = (won) => {
      setOpen(null)
      window.setTimeout(() => onEnd.current(won), 700)
    }
  }, [ready])

  useEffect(() => {
    if (scene.current) scene.current.speed = prefs.speed
  }, [prefs.speed, ready])
  useEffect(() => {
    sound.current?.volumes(muted ? { effects: 0, ambience: 0, music: 0 } : { effects: prefs.effects, ambience: prefs.ambience, music: prefs.music })
  }, [prefs.effects, prefs.ambience, prefs.music, muted, inside])
  const tripNow = useCallback(() => scene.current?.tripNow ?? -1, [])
  const stopped = playing && !!open
  useEffect(() => {
    scene.current?.setPaused(stopped)
  }, [stopped])

  // Leaving the tab pauses the day; Escape, P and M open the menu and the market.
  useEffect(() => {
    if (!inside) return
    const hide = () => {
      sound.current?.pause(document.hidden)
      if (document.hidden && playing) setOpen((o) => o ?? { kind: 'pause' })
    }
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return
      if (e.key === 'Escape' || (playing && e.key === 'p')) setOpen((o) => (o ? null : playing ? { kind: 'pause' } : null))
      else if (playing && e.key === 'm') setOpen((o) => o ?? { kind: 'market' })
      else if (playing && e.key === 's') setOpen((o) => o ?? { kind: 'store' })
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('keydown', key)
    }
  }, [inside, playing])

  const goFull = () => document.documentElement.requestFullscreen?.().catch(() => undefined)
  const fresh = () => {
    setReady(false)
    setProgress(0)
    setError(false)
    setGame(null)
    setSt(null)
    setOpen(null)
    setEnd(null)
    setToast('')
  }
  const enter = () => {
    fresh()
    sound.current = new FarmSound(muted ? { effects: 0, ambience: 0, music: 0 } : prefs)
    setInside(true)
    goFull()
  }
  const leave = () => {
    fresh()
    setInside(false)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
  }
  const play = (mode: Mode, level: number) => {
    setOpen(null)
    setEnd(null)
    setToast('')
    setGame({ mode, level })
    scene.current?.begin(mode === 'rush' ? RUSH : mode === 'free' ? FREE : LEVELS[level], mode, difficulty, save.up)
    const hint = mode === 'level' ? LEVELS[level].hint : mode === 'rush' ? 'Earn as many coins as you can in five minutes!' : ''
    if (hint) say(hint)
  }
  const toMap = (then: Open = null) => {
    setGame(null)
    setEnd(null)
    setSt(null)
    setToast('')
    setOpen(then)
    scene.current?.rest()
  }
  const upgrade = (k: UpgradeKey) => {
    const cost = UPGRADES[k].costs[save.up[k]]
    if (cost === undefined || cost > save.points) return
    setSave({ ...save, points: save.points - cost, up: { ...save.up, [k]: save.up[k] + 1 } })
    sound.current?.play('hammer', 0.7)
  }

  if (!inside)
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div style={{ backgroundImage: `linear-gradient(90deg, rgba(20,26,10,.78), rgba(20,26,10,.35) 55%, transparent), url(${import.meta.env.BASE_URL}farm/cover.webp)` }} className="farm-hero relative overflow-hidden rounded-3xl p-6 text-white shadow-2xl sm:p-10">
          <div className="relative z-10 max-w-md">
            <h1 className="text-4xl font-extrabold sm:text-5xl" style={{ fontFamily: 'var(--font-display)' }}>Mind your Farm</h1>
            <p className="mt-2 text-white/90">Raise hens, sheep, cows and pigs, run four workshops, fill the villagers’ orders, and keep the foxes away. {LEVELS.length} levels, or just farm in peace.</p>
            <button className="mt-5 rounded-2xl bg-amber-400 px-6 py-3 text-lg font-extrabold text-amber-950 shadow-lg transition hover:scale-105" onClick={enter}>{totalStars(save) ? 'Back to the farm' : 'Start farming'}</button>
            {totalStars(save) > 0 && <p className="mt-3 text-sm font-semibold text-white/90">⭐ {totalStars(save)} of {LEVELS.length * 3} · 🏅 {save.points} points to spend</p>}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          {[['💧', 'Grow grass', 'Tap the lawn to water it. Fed animals give eggs, wool and milk'], ['🎂', 'Make goods', 'Workshops turn them into cakes, cloth and cheese'], ['🚚', 'Sell', 'The truck brings coins for more animals'], ['🏅', 'Upgrade', 'Points from levels buy a better farm']].map(([e, a, b]) => (
            <div key={a} className="card text-center">
              <p className="text-3xl">{e}</p>
              <p className="font-bold">{a}</p>
              <p className="text-xs text-slate-400">{b}</p>
            </div>
          ))}
        </div>
      </div>
    )

  const level = game && (game.mode === 'rush' ? RUSH : game.mode === 'free' ? FREE : LEVELS[game.level])
  const left = st?.limit ? Math.max(0, st.limit - st.time) : 0
  const starsNow = level && st ? (st.time <= level.time[0] ? 3 : st.time <= level.time[1] ? 2 : 1) : 0
  return createPortal(
    <div className="farm-full" role="application" aria-label="Mind your Farm">
      <div ref={host} className="farm-canvas" />
      {!ready && (
        <div className="farm-loading">
          <p className="text-3xl font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>Mind your Farm</p>
          {error ? (
            <>
              <p>The farm could not be loaded. Check your connection and try again.</p>
              <div className="flex gap-2"><button className="farm-btn" onClick={() => { fresh(); setRound((r) => r + 1) }}>Try again</button><button className="farm-btn plain" onClick={leave}>Leave</button></div>
            </>
          ) : (
            <>
              <div className="farm-bar w-64"><i style={{ width: `${Math.max(4, progress * 100)}%` }} /></div>
              <p className="text-sm text-white/80">Waking up the animals…</p>
            </>
          )}
        </div>
      )}
      {ready && !game && <MapScreen save={save} onLevel={(i) => setOpen({ kind: 'level', i })} onMode={(m) => play(m, 0)} onUpgrades={() => setOpen({ kind: 'upgrades' })} onBadges={() => setOpen({ kind: 'badges' })} onSettings={() => setOpen({ kind: 'settings' })} onLeave={leave} />}
      {ready && game && level && st && (
        <>
          <div className="farm-hud top">
            <button className="farm-icon" onClick={() => setOpen({ kind: 'pause' })} aria-label="Pause" title="Pause">☰</button>
            <div className="farm-pill">🪙 <b>{st.coins}</b></div>
            <div className={`farm-pill ${st.water < 1 ? 'warn' : ''}`} title="Water in the well">💧 {Math.floor(st.water)}<span className="opacity-70">/ {st.maxWater}</span></div>
            <div className={`farm-pill ${left && left < 30 ? 'warn' : ''}`} title={st.limit ? 'Time left' : 'Time'}>⏱ {formatTime((st.limit ? left : st.time) * 1000)}{game.mode === 'level' && <Stars n={starsNow} />}</div>
            {level.goals.map((g, i) => (
              <div key={i} className={`farm-pill ${st.progress[i] >= g.n ? 'done' : ''}`} title="Goal">{goalIcon(g)} {st.progress[i]}<span className="opacity-70">/ {g.n}</span><span className="farm-bar w-10 sm:w-20"><i style={{ width: `${(st.progress[i] / g.n) * 100}%` }} /></span></div>
            ))}
            {game.mode === 'rush' && <div className="farm-pill">Earned 🪙 {st.earned}</div>}
            {st.wanted && <div className="farm-pill" title={`The market pays half as much again for ${GOODS[st.wanted].many}`}>📈 {GOODS[st.wanted].icon} 🪙 {st.price[st.wanted]}</div>}
            {st.orders.length > 0 && <button className="farm-pill order" onClick={() => setOpen({ kind: 'store' })}>📜 {st.orders.length} {st.orders.length === 1 ? 'order' : 'orders'}</button>}
            {st.hungry > 0 && <div className="farm-pill warn">🌱 {st.hungry} hungry</div>}
            {st.foxes > 0 && <div className="farm-pill danger">🦊 Fox!</div>}
          </div>
          <div className="farm-zoom">
            <button className="farm-icon" onClick={() => scene.current?.zoom(0.8)} aria-label="Zoom in">+</button>
            <button className="farm-icon" onClick={() => scene.current?.zoom(1.25)} aria-label="Zoom out">−</button>
            <button className="farm-icon speed" onClick={() => setPrefs({ speed: (prefs.speed % 3) + 1 })} aria-label={`Game speed ${prefs.speed}`} title="Game speed">{prefs.speed}×</button>
          </div>
          <div className="farm-foot">
          {st.trip >= 0 && <TripMap st={st} now={tripNow} big={prefs.bigMap} onSize={() => setPrefs({ bigMap: !prefs.bigMap })} />}
          <div className="farm-hud bottom">
            <div className="farm-buy">
              {KINDS.filter((k) => level.buy.includes(k)).map((k) => (
                <button key={k} className="farm-btn" data-poor={st.coins < ANIMALS[k].price} onClick={() => scene.current?.buy(k)} aria-label={`Buy a ${ANIMALS[k].name} for ${ANIMALS[k].price} coins`}>
                  {ANIMALS[k].icon} <span><i className="farm-word">Buy {ANIMALS[k].name}</i><small>🪙 {ANIMALS[k].price}</small></span><em>{st.counts[k]}</em>
                </button>
              ))}
            </div>
            <div className="farm-buy">
            <button className="farm-btn store" onClick={() => setOpen({ kind: 'store' })} aria-label="Open the store">
              📦 <span><i className="farm-word">Store</i><small>{st.used} / {st.capacity}</small></span>
            </button>
            <button className="farm-btn sell" onClick={() => setOpen({ kind: 'market' })} aria-label="Load the truck">
              🚚 <span><i className="farm-word">{st.trip >= 0 ? 'On its way' : 'Market'}</i><small><i className="farm-word">Truck: </i>{st.truckSize}</small></span>
            </button>
            </div>
          </div>
          </div>
        </>
      )}
      {toast && !open && !end && <div className="farm-toast" role="status">{toast}</div>}
      {ready && open?.kind === 'level' && <LevelScreen i={open.i} best={save.best[open.i]} difficulty={difficulty} onDifficulty={(d) => setPrefs({ difficulty: d })} onStart={() => play('level', open.i)} onClose={() => setOpen(null)} />}
      {ready && open?.kind === 'upgrades' && <UpgradeScreen save={save} onBuy={upgrade} onClose={() => setOpen(null)} />}
      {ready && open?.kind === 'settings' && (
        <SettingsScreen prefs={prefs} inLevel={!!game} muted={muted} onReset={clear} onClose={() => setOpen(game ? { kind: 'pause' } : null)}
          set={(p) => { if (p.quality && p.quality !== prefs.quality) fresh(); setPrefs(p) }} />
      )}
      {ready && open?.kind === 'badges' && <BadgeScreen save={save} onClose={() => setOpen(null)} />}
      {ready && open?.kind === 'store' && st && playing && <StoreScreen st={st} onServe={(id) => scene.current?.serve(id)} onShelf={() => scene.current?.addShelf()} onMarket={() => setOpen({ kind: 'market' })} onClose={() => setOpen(null)} />}
      {ready && open?.kind === 'market' && st && playing && <MarketScreen st={st} onSell={(l) => { scene.current?.sell(l); setOpen(null) }} onClose={() => setOpen(null)} />}
      {ready && open?.kind === 'pause' && level && playing && (
        <Panel title="Paused" onClose={() => setOpen(null)}>
          {game.mode === 'level' && <p className="farm-note">Level {game.level + 1}: {level.name}</p>}
          <ul className="farm-help">
            <li>Tap the lawn to water it. Animals eat the grass and leave eggs, wool or milk. Tap those to collect them.</li>
            <li>Tap a workshop to put goods from your store to work.</li>
            <li>Tap the store to see your goods, fill villagers’ orders and add shelves.</li>
            <li>Tap the truck to sell. Tap foxes to chase them off.</li>
            <li>Drag to turn, scroll or pinch to zoom, right-drag or two fingers to move.</li>
          </ul>
          <button className="farm-btn center" autoFocus onClick={() => setOpen(null)}>Resume</button>
          <div className="farm-two">
            <button className="farm-btn plain center" onClick={() => play(game.mode, game.level)}>Restart</button>
            <button className="farm-btn plain center" onClick={() => setOpen({ kind: 'settings' })}>Settings</button>
            {document.fullscreenEnabled && <button className="farm-btn plain center" onClick={() => (isFull ? document.exitFullscreen() : goFull())}>{isFull ? 'Exit full screen' : 'Full screen'}</button>}
            <button className="farm-btn plain center" onClick={() => toMap()}>Level map</button>
          </div>
        </Panel>
      )}
      {end && game && (
        <EndScreen r={end} onAgain={() => play(game.mode, game.level)} onMap={() => toMap()} onUpgrades={() => toMap({ kind: 'upgrades' })}
          onNext={end.won && game.mode === 'level' && game.level + 1 < LEVELS.length ? () => toMap({ kind: 'level', i: game.level + 1 }) : null} />
      )}
    </div>,
    document.body,
  )
}
