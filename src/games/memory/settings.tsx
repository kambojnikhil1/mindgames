import { MEMORY_PACKS, useTheme } from '../../lib/theme'
import { Section, SurfacePicker, chip } from '../../platform/ui'

export default function MemorySettings() {
  const { prefs, setPrefs } = useTheme()
  return (
    <div className="space-y-6">
      <Section title="Card pack">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(MEMORY_PACKS).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ memoryPack: k })} className={`${chip(prefs.memoryPack === k)} text-left`}>
              <span className="block">{s.label}</span>
              <span className="block truncate text-base">{s.symbols.slice(0, 5).join(' ')}</span>
            </button>
          ))}
        </div>
      </Section>
      <SurfacePicker value={prefs.memorySurface} onChange={(v) => setPrefs({ memorySurface: v })} title="Card backs" card />
    </div>
  )
}

