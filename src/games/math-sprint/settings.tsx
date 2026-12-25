import { Section, chip, useGameSettings } from '../../platform/sdk'
import { MATH_DEFAULTS, SCENES, type MathPrefs } from './prefs'

export default function MathSettings() {
  const [p, set] = useGameSettings('math-sprint', MATH_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Scene"><div className="grid grid-cols-3 gap-2">{(Object.keys(SCENES) as MathPrefs['scene'][]).map((k) => <button key={k} className={chip(p.scene === k)} onClick={() => set({ scene: k })}><span className="mb-1 flex h-14 items-center justify-center rounded-lg text-2xl" style={{ background: SCENES[k].bg }}>{SCENES[k].hero}</span>{SCENES[k].label}</button>)}</div></Section>
      <Section title="Answer with"><div className="grid grid-cols-2 gap-2"><button className={chip(p.input === 'keypad')} onClick={() => set({ input: 'keypad' })}>🔢 Number pad</button><button className={chip(p.input === 'choices')} onClick={() => set({ input: 'choices' })}>🅰️ Four choices</button></div></Section>
      <Section title="Time" hint="Only 60-second games count for the leaderboard."><div className="grid grid-cols-3 gap-2">{[30, 60, 120].map((s) => <button key={s} className={chip(p.seconds === s)} onClick={() => set({ seconds: s })}>{s} seconds</button>)}</div></Section>
    </div>
  )
}
