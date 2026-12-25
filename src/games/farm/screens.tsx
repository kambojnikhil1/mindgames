// The screens drawn over the farm: level map, upgrades, settings, market, and the end of a day.
import { useState, type ReactNode } from 'react'
import { formatTime } from '../../platform/sdk'
import { ANIMALS, BADGES, DIFFICULTY, GOODS, GOOD_KEYS, KINDS, LEVELS, SEASONS, SHELF, SHOPS, SHOP_KEYS, UPGRADES, UPGRADE_KEYS, type Difficulty, type Goal, type Good, type Mode, type UpgradeKey } from './data'
import { isOpen, nextLevel, totalStars, type FarmPrefs, type FarmSave } from './prefs'
import type { FarmState } from './scene'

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

export const goalIcon = (g: Goal) => (g.kind === 'coins' ? '🪙' : g.kind === 'good' ? GOODS[g.good].icon : g.kind === 'orders' ? '📜' : ANIMALS[g.animal].icon)
const goalText = (g: Goal) => (g.kind === 'coins' ? `Have ${g.n} coins` : g.kind === 'good' ? `Collect ${g.n} ${GOODS[g.good].many}` : g.kind === 'orders' ? `Fill ${g.n} orders` : `Own ${g.n} ${ANIMALS[g.animal].many}`)

function Chips<T extends string | number>({ items, value, onPick, label }: { items: [T, string][]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="farm-chips" role="group" aria-label={label}>
      {items.map(([k, l]) => <button key={k} aria-pressed={value === k} className={`farm-chip ${value === k ? 'on' : ''}`} onClick={() => onPick(k)}>{l}</button>)}
    </div>
  )
}

export function MapScreen({ save, onLevel, onMode, onUpgrades, onBadges, onSettings, onLeave }: {
  save: FarmSave; onLevel: (i: number) => void; onMode: (m: Mode) => void; onUpgrades: () => void; onBadges: () => void; onSettings: () => void; onLeave: () => void
}) {
  const next = nextLevel(save)
  const [season, setSeason] = useState(Math.min(SEASONS.length - 1, Math.floor(next / 8)))
  const from = SEASONS[season].from
  const cheap = UPGRADE_KEYS.some((k) => save.up[k] < 3 && UPGRADES[k].costs[save.up[k]] <= save.points)
  return (
    <div className="farm-map">
      <div className="farm-map-top">
        <button className="farm-icon" onClick={onLeave} aria-label="Leave the farm" title="Leave the farm">←</button>
        <h1>Mind your Farm</h1>
        <div className="farm-pill">⭐ {totalStars(save)}<span className="opacity-70">/ {LEVELS.length * 3}</span></div>
        <div className="farm-pill" title="Points to spend on upgrades">🏅 {save.points}</div>
        <button className="farm-icon" onClick={onSettings} aria-label="Settings" title="Settings">⚙</button>
      </div>
      <div className="farm-board">
        <div className="farm-seasons" role="group" aria-label="Season">
          {SEASONS.map((s, i) => {
            const stars = LEVELS.slice(s.from, s.from + 8).reduce((a, _, k) => a + (save.best[s.from + k]?.stars ?? 0), 0)
            return <button key={s.name} aria-pressed={season === i} className={`farm-chip ${season === i ? 'on' : ''}`} onClick={() => setSeason(i)}>{isOpen(save, s.from) ? s.icon : '🔒'} {s.name}<small>★ {stars} / 24</small></button>
          })}
        </div>
        <div className="farm-levels">
          {LEVELS.slice(from, from + 8).map((l, k) => {
            const i = from + k
            const open = isOpen(save, i)
            return (
              <button key={i} disabled={!open} className={`farm-level ${i === next && open ? 'next' : ''}`} onClick={() => onLevel(i)} aria-label={`Level ${i + 1}, ${l.name}${open ? '' : ', locked'}`}>
                <b>{open ? i + 1 : '🔒'}</b>
                <span>{l.name}</span>
                <span className="farm-goals">{l.goals.map((g, j) => <em key={j}>{goalIcon(g)} {g.n}</em>)}</span>
                <Stars n={save.best[i]?.stars ?? 0} />
              </button>
            )
          })}
        </div>
      </div>
      <div className="farm-map-bottom">
        <button className="farm-btn" onClick={onUpgrades}>🔧 <span>Upgrades<small>{cheap ? 'You can afford one!' : 'Bought with points'}</small></span></button>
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

export function UpgradeScreen({ save, onBuy, onClose }: { save: FarmSave; onBuy: (k: UpgradeKey) => void; onClose: () => void }) {
  return (
    <Panel title="Upgrades" onClose={onClose} wide>
      <p className="farm-note">You have 🏅 <b>{save.points}</b> points. Win levels to earn more. Upgrades work on every level.</p>
      <div className="farm-upgrades">
        {UPGRADE_KEYS.map((k) => {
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
              </div>
              {at < 3 ? <button className="farm-btn small" disabled={cost > save.points} onClick={() => onBuy(k)}>🏅 {cost}</button> : <span className="farm-full-up">Full</span>}
            </div>
          )
        })}
      </div>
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
      {inLevel && <p className="farm-note">Difficulty and graphics can be changed on the level map.</p>}
      {!inLevel && (sure
        ? <div className="farm-two"><button className="farm-btn danger center" onClick={() => { onReset(); setSure(false) }}>Erase everything</button><button className="farm-btn plain center" onClick={() => setSure(false)}>Keep it</button></div>
        : <button className="farm-btn plain center" onClick={() => setSure(true)}>Start over from level 1</button>)}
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

export function MarketScreen({ st, onSell, onClose }: { st: FarmState; onSell: (l: Record<Good, number>) => void; onClose: () => void }) {
  const [load, setLoad] = useState(() => bestLoad(st))
  const used = GOOD_KEYS.reduce((a, g) => a + load[g], 0)
  const value = GOOD_KEYS.reduce((a, g) => a + load[g] * st.price[g], 0)
  const away = st.trip >= 0
  const rows = GOOD_KEYS.filter((g) => st.store[g] > 0)
  const put = (g: Good, n: number) => setLoad((l) => ({ ...l, [g]: Math.max(0, Math.min(n, st.store[g], st.truckSize - used + l[g])) }))
  return (
    <Panel title="Load the truck" onClose={onClose}>
      {away && <p className="farm-hint">The truck is at the market. You can load it when it is back.</p>}
      {!rows.length && <p className="farm-hint">The store is empty. Collect something first.</p>}
      <div className="farm-rows">
        {rows.map((g) => (
          <div key={g} className="farm-row">
            <span className="text-2xl">{GOODS[g].icon}</span>
            <span className="grow text-left"><b className="capitalize">{GOODS[g].many}</b><small>🪙 {st.price[g]} each{st.wanted === g && <b className="farm-up"> wanted!</b>} · {st.store[g]} in store</small></span>
            <button className="farm-icon" onClick={() => put(g, load[g] - 1)} disabled={!load[g]} aria-label={`Fewer ${GOODS[g].many}`}>−</button>
            <b className="farm-count">{load[g]}</b>
            <button className="farm-icon" onClick={() => put(g, load[g] + 1)} disabled={load[g] >= st.store[g] || used >= st.truckSize} aria-label={`More ${GOODS[g].many}`}>+</button>
            <button className="farm-chip" onClick={() => put(g, load[g] ? 0 : st.store[g])}>{load[g] ? 'None' : 'All'}</button>
          </div>
        ))}
      </div>
      <button className="farm-btn sell center" autoFocus disabled={away || !used} onClick={() => onSell(load)}>🚚 Send {used} of {st.truckSize} for 🪙 {value}</button>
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
      {onNext && <button className="farm-btn center" autoFocus onClick={onNext}>Next level</button>}
      <div className="farm-two">
        <button className={`farm-btn center ${onNext ? 'plain' : ''}`} onClick={onAgain}>Play again</button>
        <button className="farm-btn plain center" onClick={onMap}>Level map</button>
      </div>
      <button className="farm-btn plain center" onClick={onUpgrades}>🔧 Upgrades</button>
    </Panel>
  )
}


/** Everything about the store: what is on the shelves, what it is worth and good for, orders, and more shelves. */
export function StoreScreen({ st, onServe, onShelf, onMarket, onClose }: { st: FarmState; onServe: (id: number) => void; onShelf: () => void; onMarket: () => void; onClose: () => void }) {
  const full = st.used / st.capacity
  const worth = GOOD_KEYS.reduce((a, g) => a + st.store[g] * st.price[g], 0)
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
        <div className="farm-meter"><span>Worth at market</span><b>🪙 {worth}</b></div>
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
      <div className="farm-goods">
        {st.goods.map((g) => (
          <div key={g} className={`farm-good ${st.store[g] ? '' : 'none'}`}>
            <span className="farm-good-icon">{GOODS[g].icon}<em>{st.store[g]}</em></span>
            <div>
              <b className="capitalize">{GOODS[g].many}</b> <span className="farm-price">🪙 {st.price[g]}{st.wanted === g && <b className="farm-up"> ▲ wanted</b>}</span>
              <p>{use(g)}</p>
              <p>{st.made[g]} collected today</p>
            </div>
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
