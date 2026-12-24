import { ACCENTS, BACKGROUNDS, PRESETS, useTheme } from '../lib/theme'
import { celebrate } from '../lib/celebrate'
import { playSound } from '../chess/sound'
import { Section, Toggle, chip } from '../platform/ui'

/** Portal-wide look and feel. Each game's own options live inside that game (⚙ in its bar). */
export function GeneralSettings() {
  const { prefs, setPrefs, choosePreset, mode } = useTheme()
  return (
    <div className="space-y-6">
      <Section title="Mode">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['light', '☀️ Light'],
              ['dark', '🌙 Dark'],
              ['auto', '🖥️ Auto'],
            ] as const
          ).map(([m, l]) => (
            <button key={m} onClick={() => setPrefs({ mode: m })} className={chip(prefs.mode === m)}>
              <span className="text-sm">{l}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Themes" hint="🌈 Rainbow Kids is extra colourful for children. 🎯 Focus is calm and distraction-free.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map((pr) => {
            const acc = ACCENTS[pr.accent].scale
            const bg =
              pr.key === 'rainbow'
                ? 'linear-gradient(120deg, #ff9a9e, #fecf6a, #8ef0a6, #8fd3fe, #c3a6ff)'
                : `linear-gradient(135deg, ${pr.mode === 'dark' ? `oklch(22% ${pr.chroma} ${pr.hue})` : `oklch(97% ${pr.chroma * 0.6} ${pr.hue})`} 55%, ${acc[5]})`
            return (
              <button
                key={pr.key}
                onClick={() => {
                  choosePreset(pr.key)
                  celebrate(30)
                }}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm transition hover:scale-[1.03] ${prefs.preset === pr.key ? 'border-emerald-500 ring-2 ring-emerald-500/40' : 'border-slate-700'}`}
                style={{ background: bg }}
              >
                <span className="text-2xl">{pr.emoji}</span>
                <span className="font-semibold" style={{ color: pr.mode === 'dark' ? '#fff' : '#111827' }}>{pr.label}</span>
              </button>
            )
          })}
        </div>
      </Section>
      <Section title="Accent colour">
        <div className="flex flex-wrap gap-2">
          {Object.entries(ACCENTS).map(([k, a]) => (
            <button
              key={k}
              onClick={() => setPrefs({ accent: k })}
              title={a.label}
              aria-label={a.label}
              className={`h-9 w-9 rounded-full border-2 transition hover:scale-110 ${prefs.accent === k ? 'border-slate-50 ring-2 ring-offset-2 ring-offset-slate-950' : 'border-transparent'}`}
              style={{ background: a.scale[5] }}
            />
          ))}
        </div>
      </Section>
      <Section title="Background">
        <div className="grid grid-cols-3 gap-2">
          {BACKGROUNDS.map((b) => (
            <button key={b.key} onClick={() => setPrefs({ background: b.key })} className={chip(prefs.background === b.key)}>
              {b.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Feel">
        <div className="divide-y divide-slate-800">
          <Toggle k="animations" label="Animations" hint="Moving backgrounds, confetti and effects" />
          <Toggle k="sounds" label="Sounds" hint="Moves, matches, wins" />
          <Toggle k="bigText" label="Bigger text" hint="Easier to read for young players" />
        </div>
        {prefs.sounds && (
          <button className="mt-1 text-xs text-emerald-400 hover:underline" onClick={() => playSound('win')}>🔊 Test sound</button>
        )}
      </Section>
      <p className="text-xs text-slate-500">Showing {mode} mode. Signed in? Your settings follow you to every device.</p>
    </div>
  )
}

