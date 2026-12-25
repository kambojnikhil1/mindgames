// The screens drawn over the farm: level map, upgrades, settings, market, and the end of a day.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { formatTime } from '../../platform/sdk'
import { ANIMALS, beast, BEASTS, BADGES, DIFFICULTY, HIRE, MACHINES, SPACE, WILD, WILDS, GOODS, GOOD_KEYS, KINDS, LEVELS, SEASONS, SHELF, SHOPS, SHOP_KEYS, UPGRADES, UPGRADE_KEYS, type Beast, type Difficulty, type Goal, type Good, type Machine, type Mode, type UpgradeKey } from './data'
import { isOpen, nextLevel, totalStars, type FarmPrefs, type FarmSave } from './prefs'
import type { FarmState } from './scene'
import { ERAS, eraOf, machinePoints } from './eras'
import { LANE, STOPS, VILLAGE_RATIO } from './villages'

const DIFFS = Object.keys(DIFFICULTY) as Difficulty[]
const QUALITY: [FarmPrefs['quality'], string][] = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]

export function Panel({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="farm-shade" onClick={onClose}>
      <div className={`farm-panel ${wide ? 'wide' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="farm-head">
          <h2>{title}</h2>
          {onClose && <button className="farm-icon" onClick={onClose} aria-label="Close">✕</button>}
        </div>
        {children}
      </div>
    </div>
  )
}

export function Stars({ n, big }: { n: number; big?: boolean }) {
  return (
    <span className={`farm-stars ${big ? 'big' : ''}`} role="img" aria-label={`${n} of 3 stars`}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''}>★</i>)}
    </span>
  )
}

export const goalIcon = (g: Goal) => (g.kind === 'coins' ? '🪙' : g.kind === 'good' ? GOODS[g.good].icon : g.kind === 'orders' ? '📜' : g.kind === 'catch' ? '🪤' : ANIMALS[g.animal].icon)
const goalText = (g: Goal) => (g.kind === 'coins' ? `Have ${g.n} coins` : g.kind === 'good' ? `Collect ${g.n} ${GOODS[g.good].many}` : g.kind === 'orders' ? `Fill ${g.n} orders` : g.kind === 'catch' ? `Cage ${g.n} wild animals` : `Own ${g.n} ${ANIMALS[g.animal].many}`)

function Chips<T extends string | number>({ items, value, onPick, label }: { items: [T, string][]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="farm-chips" role="group" aria-label={label}>
      {items.map(([k, l]) => <button key={k} aria-pressed={value === k} className={`farm-chip ${value === k ? 'on' : ''}`} onClick={() => onPick(k)}>{l}</button>)}
    </div>
  )
}

const base = `${import.meta.env.BASE_URL}farm/`
export function MapScreen({ save, onLevel, onMode, onUpgrades, onBadges, onSettings, onLeave }: {
  save: FarmSave; onLevel: (i: number) => void; onMode: (m: Mode) => void; onUpgrades: () => void; onBadges: () => void; onSettings: () => void; onLeave: () => void
}) {
  const next = nextLevel(save)
  const [season, setSeason] = useState(Math.min(SEASONS.length - 1, Math.floor(next / 8)))
  const { from, name } = SEASONS[season]
  const cheap = UPGRADE_KEYS.some((k) => save.up[k] < 3 && UPGRADES[k].costs[save.up[k]] <= save.points)
  const era = ERAS[eraOf(save.up)]
  const view = useRef<HTMLDivElement>(null)
  const here = next >= from && next < from + 8 && isOpen(save, next) ? next - from : -1
  // On narrow screens the picture is wider than the screen: start where the player is.
  useLayoutEffect(() => {
    const v = view.current
    if (v) v.scrollLeft = (STOPS[Math.max(0, here)][0] / 100) * v.scrollWidth - v.clientWidth / 2
  }, [season, here])
  // The part of the road already travelled.
  const done = LEVELS.slice(from, from + 8).reduce((a, _, k) => (isOpen(save, from + k) ? k : a), -1)
  const walked = done < 0 ? [] : LANE.filter(([x]) => x <= STOPS[done][0])
  return (
    <div className="farm-map">
      <div className="farm-map-top">
        <button className="farm-icon" onClick={onLeave} aria-label="Leave the farm" title="Leave the farm">←</button>
        <h1>Mind your Farm</h1>
        <button className="farm-pill" onClick={onUpgrades} title="How modern your farm is">{era.icon}<span className="farm-word">{era.name}</span></button>
        <div className="farm-pill">⭐ {totalStars(save)}<span className="opacity-70">/ {LEVELS.length * 3}</span></div>
        <button className="farm-icon up" onClick={onUpgrades} aria-label="Upgrades" title="Upgrades">🔧{cheap && <i />}</button>
        <button className="farm-icon" onClick={onSettings} aria-label="Settings" title="Settings">⚙</button>
      </div>
      <div className="farm-board">
        <div className="farm-seasons" role="group" aria-label="Season">
          {SEASONS.map((s, i) => {
            const stars = LEVELS.slice(s.from, s.from + 8).reduce((a, _, k) => a + (save.best[s.from + k]?.stars ?? 0), 0)
            return <button key={s.name} aria-pressed={season === i} className={`farm-tab ${season === i ? 'on' : ''}`} onClick={() => setSeason(i)}>{isOpen(save, s.from) ? s.icon : '🔒'} {s.name}<small>★ {stars} / 24</small></button>
          })}
        </div>
        <div ref={view} className="farm-village">
          <div className="farm-village-land" style={{ aspectRatio: VILLAGE_RATIO, backgroundImage: `url(${base}village-${season + 1}.webp)` }} role="group" aria-label={`${name}, stages`}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><polyline points={walked.map((p) => p.join()).join(' ')} /></svg>
            <i className="farm-cloud" /><i className="farm-cloud two" />
            {STOPS.map(([x, y], k) => {
              const i = from + k
              const l = LEVELS[i]
              const open = isOpen(save, i)
              return (
                <button key={i} disabled={!open} className={`farm-stop ${k % 2 ? 'up' : ''} ${k === here ? 'next' : ''} ${save.best[i] ? 'won' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => onLevel(i)} aria-label={`Stage ${i + 1}, ${l.name}${open ? '' : ', locked'}`}>
                  <b>{open ? i + 1 : '🔒'}</b>
                  <span>{l.name}{!!save.best[i] && <Stars n={save.best[i].stars} />}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className="farm-map-bottom">
        <button className="farm-btn" onClick={onUpgrades}>🔧 <span>Upgrades<small>🏅 {save.points} points{cheap ? ': buy one!' : ''}</small></span></button>
        <button className="farm-btn plain" onClick={onBadges}>🏆 <span>Badges<small>{save.badges.length} of {BADGES.length}</small></span></button>
        <button className="farm-btn sell" onClick={() => onMode('rush')}>⏱ <span>Market rush<small>{save.rush ? `Best 🪙 ${save.rush}` : 'Earn all you can in 5 minutes'}</small></span></button>
        <button className="farm-btn plain" onClick={() => onMode('free')}>🌻 <span>Free farm<small>No goals, no clock</small></span></button>
      </div>
    </div>
  )
}

export function LevelScreen({ i, best, difficulty, onDifficulty, onStart, onClose }: { i: number; best?: { stars: number }; difficulty: Difficulty; onDifficulty: (d: Difficulty) => void; onStart: () => void; onClose: () => void }) {
  const l = LEVELS[i]
  const d = DIFFICULTY[difficulty]
  return (
    <Panel title={`${i + 1}. ${l.name}`} onClose={onClose}>
      <ul className="farm-list">{l.goals.map((g, k) => <li key={k}><span className="text-2xl">{goalIcon(g)}</span>{goalText(g)}</li>)}</ul>
      {l.hint && <p className="farm-hint">{l.hint}</p>}
      {l.tech && <p className="farm-hint">Lent to you today: {(Object.keys(l.tech) as Machine[]).map((m) => `${UPGRADES[m].icon} ${UPGRADES[m].name.toLowerCase()}`).join(', ')}</p>}
      <div className="farm-times">
        <span><Stars n={3} /> under {formatTime(l.time[0] * 1000)}</span>
        <span><Stars n={2} /> under {formatTime(l.time[1] * 1000)}</span>
        {!!d.limit && <span>⏱ limit {formatTime(Math.round(l.time[2] * d.limit) * 1000)}</span>}
      </div>
      <Chips label="Difficulty" items={DIFFS.map((k) => [k, DIFFICULTY[k].name])} value={difficulty} onPick={onDifficulty} />
      <p className="farm-note">{d.note}. {d.points === 1 ? 'Normal points.' : `Points ×${d.points}.`}{best ? ` Your best: ${best.stars} of 3 stars.` : ''}</p>
      <button className="farm-btn center" autoFocus onClick={onStart}>Start the day</button>
    </Panel>
  )
}

const FARM_KEYS = UPGRADE_KEYS.filter((k) => !(MACHINES as string[]).includes(k))
/** Upgrades and machines, on the map and in the middle of a day. `day`: what the farm has today. */
export function UpgradeScreen({ save, day, off, onBuy, onHire, onOff, onClose }: { save: FarmSave; day: FarmState | null; off: Machine[]; onBuy: (k: UpgradeKey) => void; onHire: (m: Machine) => void; onOff: (m: Machine) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'farm' | 'machines'>('farm')
  const era = eraOf(save.up)
  const have = machinePoints(save.up)
  const following = ERAS[era + 1]
  const card = (k: UpgradeKey, extra?: ReactNode) => {
    const u = UPGRADES[k]
    const at = save.up[k]
    const cost = u.costs[at]
    return (
      <div key={k} className="farm-upgrade">
        <span className="text-3xl">{u.icon}</span>
        <div>
          <b>{u.name}</b>
          <span className="farm-dots" role="img" aria-label={`Step ${at} of 3`}>{[1, 2, 3].map((i) => <i key={i} className={i <= at ? 'on' : ''} />)}</span>
          <p>{u.effect[at]}{at < 3 && <> → <b>{u.effect[at + 1]}</b></>}</p>
          {extra}
        </div>
        {at < 3 ? <button className="farm-btn small" disabled={cost > save.points} onClick={() => onBuy(k)} aria-label={`${u.name}, step ${at + 1}, ${cost} points`}>🏅 {cost}</button> : <span className="farm-full-up">Full</span>}
      </div>
    )
  }
  return (
    <Panel title="Upgrades" onClose={onClose} wide>
      <Chips label="Kind of upgrade" items={[['farm', '🏡 Farm'], ['machines', '🤖 Machines and helpers']]} value={tab} onPick={setTab} />
      <p className="farm-note">You have 🏅 <b>{save.points}</b> points{day && <> and 🪙 <b>{day.coins}</b> coins today</>}. Points come from winning stages. What you buy is yours on every stage.</p>
      {tab === 'farm' ? <div className="farm-upgrades">{FARM_KEYS.map((k) => card(k))}</div> : (
        <>
          <div className="farm-eras">
            {ERAS.map((e, i) => <span key={e.name} className={i <= era ? 'on' : ''}>{e.icon}<b>{e.name}</b></span>)}
          </div>
          <p className="farm-note">{following ? `${following.from - have} more machine step${following.from - have === 1 ? '' : 's'} to become a ${following.name.toLowerCase()}.` : 'Your farm runs itself. You are the planner now!'}</p>
          <div className="farm-upgrades">
            {MACHINES.map((m) => {
              const now = day ? day.up[m] : save.up[m]
              const lent = day && now > save.up[m]
              return card(m, (
                <span className="farm-machine">
                  {now > 0 && <button className={`farm-switch ${off.includes(m) ? '' : 'on'}`} role="switch" aria-checked={!off.includes(m)} aria-label={UPGRADES[m].name} onClick={() => onOff(m)}><i />{off.includes(m) ? 'Off' : 'On'}</button>}
                  {lent && <em>{day.hired.includes(m) ? 'Hired for today' : 'Lent to you today'}</em>}
                  {day && !now && <button className="farm-chip" disabled={day.coins < HIRE[m]} onClick={() => onHire(m)}>Hire for today · 🪙 {HIRE[m]}</button>}
                </span>
              ))
            })}
          </div>
          {!day && <p className="farm-note">No points yet? During a day you can hire any helper with coins.</p>}
        </>
      )}
    </Panel>
  )
}

export function SettingsScreen({ prefs, set, inLevel, muted, onReset, onClose }: { prefs: FarmPrefs; set: (p: Partial<FarmPrefs>) => void; inLevel: boolean; muted: boolean; onReset: () => void; onClose: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <Panel title="Settings" onClose={onClose}>
      {muted && <p className="farm-hint">Sounds are switched off for the whole site. Turn them on in the site’s settings to hear the farm.</p>}
      {([['effects', '🔊 Effects'], ['ambience', '🐦 Birds and wind'], ['music', '🎵 Music']] as const).map(([k, l]) => (
        <label key={k} className="farm-slider"><span>{l}</span><input type="range" min={0} max={100} step={5} value={prefs[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} /><b>{prefs[k]}</b></label>
      ))}
      <div className="farm-field"><p>Game speed</p><Chips label="Game speed" items={[[1, '1×'], [2, '2×'], [3, '3×']]} value={prefs.speed} onPick={(speed) => set({ speed })} /></div>
      {!inLevel && <div className="farm-field"><p>Difficulty</p><Chips label="Difficulty" items={DIFFS.map((k) => [k, DIFFICULTY[k].name])} value={prefs.difficulty} onPick={(difficulty) => set({ difficulty })} /><p className="farm-note">{DIFFICULTY[prefs.difficulty].note}</p></div>}
      {!inLevel && <div className="farm-field"><p>Graphics</p><Chips label="Graphics" items={QUALITY} value={prefs.quality} onPick={(quality) => set({ quality })} /><p className="farm-note">Choose Medium or Low if the farm does not move smoothly.</p></div>}
      {inLevel && <p className="farm-note">Difficulty and graphics can be changed on the village map.</p>}
      {!inLevel && (sure
        ? <div className="farm-two"><button className="farm-btn danger center" onClick={() => { onReset(); setSure(false) }}>Erase everything</button><button className="farm-btn plain center" onClick={() => setSure(false)}>Keep it</button></div>
        : <button className="farm-btn plain center" onClick={() => setSure(true)}>Start over from stage 1</button>)}
    </Panel>
  )
}

/** The most valuable goods first, until the truck is full. */
export function bestLoad(st: FarmState): Record<Good, number> {
  const load = Object.fromEntries(GOOD_KEYS.map((g) => [g, 0])) as Record<Good, number>
  let room = st.truckSize
  for (const g of [...GOOD_KEYS].sort((a, b) => st.price[b] - st.price[a])) {
    load[g] = Math.min(room, st.store[g])
    room -= load[g]
  }
  return load
}

/** Loading the truck like a bill: how many, for how much each, what each line makes, and the total. */
export function MarketScreen({ st, onSell, onClose }: { st: FarmState; onSell: (l: Record<Good, number>, h: Partial<Record<Beast, number>>) => void; onClose: () => void }) {
  const best = () => {
    // Caged animals first, then the most valuable goods.
    let room = st.truckSize
    const herd: Partial<Record<Beast, number>> = {}
    for (const w of [...WILDS].sort((a, b) => st.worth[b] / SPACE[b] - st.worth[a] / SPACE[a])) {
      const n = Math.min(st.pens[w], Math.floor(room / SPACE[w]))
      herd[w] = n
      room -= n * SPACE[w]
    }
    return { load: bestLoad({ ...st, truckSize: room }), herd }
  }
  const [{ load, herd }, setAll] = useState(best)
  const have = (b: Beast) => (b in WILD ? st.pens[b as keyof typeof WILD] : st.counts[b as keyof typeof ANIMALS])
  const count = (b: Beast) => herd[b] ?? 0
  const goodsN = GOOD_KEYS.reduce((a, g) => a + load[g], 0)
  const goodsV = GOOD_KEYS.reduce((a, g) => a + load[g] * st.price[g], 0)
  const beastsN = BEASTS.reduce((a, b) => a + count(b), 0)
  const beastsV = BEASTS.reduce((a, b) => a + count(b) * st.worth[b], 0)
  const used = goodsN + BEASTS.reduce((a, b) => a + count(b) * SPACE[b], 0)
  const room = st.truckSize - used
  const away = st.trip >= 0
  const goods = GOOD_KEYS.filter((g) => st.store[g] > 0)
  const herds = BEASTS.filter((b) => have(b) > 0)
  const put = (g: Good, n: number) => setAll((a) => ({ ...a, load: { ...a.load, [g]: Math.max(0, Math.min(n, st.store[g], room + a.load[g])) } }))
  const lead = (b: Beast, n: number) => setAll((a) => ({ ...a, herd: { ...a.herd, [b]: Math.max(0, Math.min(n, have(b), (a.herd[b] ?? 0) + Math.floor(room / SPACE[b]))) } }))
  const row = (key: string, icon: string, name: string, price: number, n: number, max: number, set: (n: number) => void, fits: boolean, note?: ReactNode) => (
    <div key={key} className={`farm-bill ${n ? 'on' : ''}`}>
      <span className="farm-bill-icon">{icon}</span>
      <span className="farm-bill-name"><b>{name}</b><small>{max} {key in GOODS ? 'in store' : key in WILD ? 'caged' : 'on the farm'}{note}</small></span>
      <span className="farm-step">
        <button className="farm-icon" onClick={() => set(n - 1)} disabled={!n} aria-label={`Fewer ${name}`}>−</button>
        <b>{n}</b>
        <button className="farm-icon" onClick={() => set(n + 1)} disabled={n >= max || !fits} aria-label={`More ${name}`}>+</button>
        <button className="farm-chip" onClick={() => set(n ? 0 : max)} aria-label={n ? `No ${name}` : `All ${name}`}>{n ? 'None' : 'All'}</button>
      </span>
      <span className="farm-each">× 🪙 {price}</span>
      <b className="farm-sum">🪙 {(n * price).toLocaleString()}</b>
    </div>
  )
  return (
    <Panel title="Load the truck" onClose={onClose} wide>
      {away && <p className="farm-hint">The truck is at the market. You can load it when it is back.</p>}
      <div className="farm-meter"><span>Truck <b>{used} / {st.truckSize}</b></span><span className="farm-bar"><i style={{ width: `${(used / st.truckSize) * 100}%` }} /></span>
        <button className="farm-chip" onClick={() => setAll(best)}>Best load</button>
      </div>
      <p className="farm-group">📦 Goods</p>
      {!goods.length && <p className="farm-note">The store is empty. Collect something first.</p>}
      <div className="farm-rows">{goods.map((g) => row(g, GOODS[g].icon, GOODS[g].many, st.price[g], load[g], st.store[g], (n) => put(g, n), room > 0, st.wanted === g && <b className="farm-up"> · wanted!</b>))}</div>
      {herds.length > 0 && <p className="farm-group">🐾 Animals</p>}
      <div className="farm-rows">{herds.map((b) => row(b, beast(b).icon, beast(b).many, st.worth[b], count(b), have(b), (n) => lead(b, n), room >= SPACE[b], SPACE[b] > 1 && ` · takes ${SPACE[b]} places`))}</div>
      {!WILDS.some((w) => st.pens[w]) && <p className="farm-note">Tap a wild animal until it is caged, then tap the cage: it shows up here to sell.</p>}
      <div className="farm-total">
        <span>Goods <b>{goodsN}</b> · 🪙 {goodsV.toLocaleString()}</span>
        <span>Animals <b>{beastsN}</b> · 🪙 {beastsV.toLocaleString()}</span>
        <strong>Total 🪙 {(goodsV + beastsV).toLocaleString()}</strong>
        <button className="farm-btn sell center" autoFocus disabled={away || !used} onClick={() => onSell(load, herd)}>🚚 Send to market</button>
      </div>
    </Panel>
  )
}

export interface Result { won: boolean; mode: Mode; level: number; stars: number; time: number; points: number; earned: number; record: boolean; badges: typeof BADGES }
export function EndScreen({ r, onNext, onAgain, onMap, onUpgrades }: { r: Result; onNext: (() => void) | null; onAgain: () => void; onMap: () => void; onUpgrades: () => void }) {
  const rush = r.mode === 'rush'
  return (
    <Panel title={rush ? 'The market is closed' : r.won ? 'Day complete!' : 'The day is over'}>
      {r.won && !rush && <Stars n={r.stars} big />}
      <p>
        {rush ? <>You earned <b>🪙 {r.earned}</b>.{r.record && ' That is your best rush!'}</>
          : r.won ? <>{LEVELS[r.level].name} done in {formatTime(r.time * 1000)}.{r.record && r.stars < 3 && ' Faster means more stars.'}</>
            : 'You ran out of time. Water early, buy animals soon, and keep the truck moving. Easy has no time limit.'}
      </p>
      {r.badges.map((b) => <p key={b.key} className="farm-hint">{b.icon} New badge: <b>{b.name}</b>. {b.text}. 🏅 +{b.points}</p>)}
      {r.points > 0 && <p className="farm-points">🏅 +{r.points} points</p>}
      {onNext && <button className="farm-btn center" autoFocus onClick={onNext}>Next stage</button>}
      <div className="farm-two">
        <button className={`farm-btn center ${onNext ? 'plain' : ''}`} onClick={onAgain}>Play again</button>
        <button className="farm-btn plain center" onClick={onMap}>Village map</button>
      </div>
      <button className="farm-btn plain center" onClick={onUpgrades}>🔧 Upgrades</button>
    </Panel>
  )
}


/** Everything about the store: what is on the shelves, what it is worth and good for, orders, and more shelves. */
export function StoreScreen({ st, onServe, onShelf, onMarket, onClose }: { st: FarmState; onServe: (id: number) => void; onShelf: () => void; onMarket: () => void; onClose: () => void }) {
  const full = st.used / st.capacity
  const worth = GOOD_KEYS.reduce((a, g) => a + st.store[g] * st.price[g], 0) + WILDS.reduce((a, w) => a + st.pens[w] * st.worth[w], 0)
  const use = (g: Good) => {
    const shop = SHOP_KEYS.find((s) => SHOPS[s].from === g && st.shops[s] !== 'none')
    if (shop) return `${SHOPS[shop].name} makes ${GOODS[SHOPS[shop].to].many} ${GOODS[SHOPS[shop].to].icon}${st.shops[shop] === 'plot' ? ' (not built yet)' : ''}`
    const from = SHOP_KEYS.find((s) => SHOPS[s].to === g)
    const kind = KINDS.find((k) => ANIMALS[k].gives === g)
    return from ? `Made in the ${SHOPS[from].name.toLowerCase()}` : kind ? `From your ${ANIMALS[kind].many}` : ''
  }
  return (
    <Panel title="Farm store" onClose={onClose} wide>
      <div className="farm-store-top">
        <div className="farm-meter"><span>Shelves <b>{st.used} / {st.capacity}</b></span><span className={`farm-bar ${full > 0.9 ? 'hot' : ''}`}><i style={{ width: `${Math.min(100, full * 100)}%` }} /></span></div>
        <div className="farm-meter"><span>Worth at market</span><b>🪙 {worth.toLocaleString()}</b></div>
        <button className="farm-btn small" disabled={st.coins < st.shelfPrice} onClick={onShelf}>+{SHELF} shelves · 🪙 {st.shelfPrice}</button>
      </div>
      {st.orders.length > 0 && (
        <div className="farm-orders">
          {st.orders.map((o) => {
            const ok = o.wants.every(([g, n]) => st.store[g] >= n)
            return (
              <div key={o.id} className="farm-order">
                <b>{o.who}</b>
                <span className="farm-wants">{o.wants.map(([g, n]) => <span key={g} className={st.store[g] >= n ? 'ok' : ''}>{GOODS[g].icon} {Math.min(n, st.store[g])}/{n}</span>)}</span>
                <span className="farm-bar"><i style={{ width: `${Math.max(0, o.left / o.time) * 100}%` }} /></span>
                <button className="farm-btn small" disabled={!ok} onClick={() => onServe(o.id)}>{ok ? 'Hand over' : 'Not yet'} · 🪙 {o.pay}</button>
              </div>
            )
          })}
        </div>
      )}
      <div className="farm-shelf">
        {st.goods.map((g) => (
          <div key={g} className={`farm-cubby ${st.store[g] ? '' : 'none'}`} title={use(g)}>
            <span className="farm-heap" aria-hidden>{Array.from({ length: Math.min(12, st.store[g]) }, (_, i) => <i key={i}>{GOODS[g].icon}</i>)}{!st.store[g] && <i>{GOODS[g].icon}</i>}</span>
            <span className="farm-label"><b>{st.store[g]} {st.store[g] === 1 ? GOODS[g].name.toLowerCase() : GOODS[g].many}</b><small>🪙 {st.price[g]} each{st.wanted === g && ' ▲'}</small><strong>🪙 {(st.store[g] * st.price[g]).toLocaleString()}</strong></span>
            <small className="farm-use">{use(g)}</small>
          </div>
        ))}
        {WILDS.filter((w) => st.pens[w]).map((w) => (
          <div key={w} className="farm-cubby cage">
            <span className="farm-heap" aria-hidden>{Array.from({ length: Math.min(6, st.pens[w]) }, (_, i) => <i key={i}>{WILD[w].icon}</i>)}</span>
            <span className="farm-label"><b>{st.pens[w]} {st.pens[w] === 1 ? WILD[w].name : WILD[w].many}</b><small>🪙 {st.worth[w]} each</small><strong>🪙 {(st.pens[w] * st.worth[w]).toLocaleString()}</strong></span>
            <small className="farm-use">Caged. Sell from the truck</small>
          </div>
        ))}
      </div>
      <button className="farm-btn sell center" onClick={onMarket}>🚚 {st.trip >= 0 ? 'The truck is on its way' : 'Load the truck'}</button>
    </Panel>
  )
}

export function BadgeScreen({ save, onClose }: { save: FarmSave; onClose: () => void }) {
  return (
    <Panel title="Badges" onClose={onClose} wide>
      <div className="farm-goods">
        {BADGES.map((b) => {
          const have = save.badges.includes(b.key)
          const n = Math.min(b.n, save.stats[b.stat])
          return (
            <div key={b.key} className={`farm-good ${have ? 'won' : ''}`}>
              <span className="farm-good-icon">{b.icon}</span>
              <div>
                <b>{b.name}</b> <span className="farm-price">🏅 {b.points}</span>
                <p>{b.text}</p>
                {have ? <p className="farm-up">Earned</p> : <><span className="farm-bar"><i style={{ width: `${(n / b.n) * 100}%` }} /></span><p>{n.toLocaleString()} of {b.n.toLocaleString()}</p></>}
              </div>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}
