import { BOARDS, PIECE_SETS, PIECE_STYLES, useTheme } from '../../lib/theme'
import { Section, Switch, Toggle, chip } from '../../platform/ui'
import { useChessPrefs } from './prefs'

function BoardSwatch({ k }: { k: string }) {
  const b = BOARDS[k]
  const sq = (light: boolean) => {
    const bg = light ? b.light : b.dark
    return bg.endsWith(' fixed') ? bg.slice(0, -6) : bg
  }
  return (
    <span className="mb-1 block rounded p-[5%]" style={{ background: b.frame ?? 'transparent' }}>
      <span className="grid aspect-square grid-cols-4 overflow-hidden rounded-sm">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} style={{ background: sq((Math.floor(i / 4) + i) % 2 === 0) }} />
        ))}
      </span>
    </span>
  )
}

export default function ChessSettings() {
  const { prefs, setPrefs } = useTheme()
  const [cp, setCp] = useChessPrefs()
  const groups = ['Materials', 'Colours', 'Kids'] as const
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <Section key={g} title={g === 'Materials' ? '♟ Board: materials' : g === 'Colours' ? '♟ Board: colours' : '♟ Board: for kids'}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Object.entries(BOARDS)
              .filter(([, b]) => b.group === g)
              .map(([k, b]) => (
                <button key={k} onClick={() => setPrefs({ board: k })} className={chip(prefs.board === k)}>
                  <BoardSwatch k={k} />
                  {b.label}
                </button>
              ))}
          </div>
        </Section>
      ))}
      <Section title="♞ Piece style" hint="Flat 2D, shaded 3D, crystal glass, silver and gold metal, carved wood or neon.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(PIECE_STYLES).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ pieceStyle: k })} className={`${chip(prefs.pieceStyle === k)} text-left`}>
              <span className="block text-sm font-semibold">{s.label}</span>
              <span className="block text-[11px] text-slate-400">{s.hint}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="🎨 Piece colours" hint={['metal', 'wood'].includes(prefs.pieceStyle) ? 'Metal and wood pieces use their own colours.' : undefined}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(PIECE_SETS).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ pieces: k })} className={`${chip(prefs.pieces === k)} flex items-center gap-2`}>
              <span className="flex gap-0.5">
                <span className="h-4 w-4 rounded-full border border-slate-500" style={{ background: s.white ?? '#ffffff' }} />
                <span className="h-4 w-4 rounded-full border border-slate-500" style={{ background: s.black ?? '#000000' }} />
              </span>
              {s.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Moving pieces" hint="Click a piece then a square, or drag it.">
        <Switch on={cp.showLegal} onChange={(v) => setCp({ showLegal: v })} label="Show possible moves" hint="Dots on the squares the selected piece can go to" />
        <p className="mb-1 mt-3 text-sm">Computer waits before replying</p>
        <div className="grid grid-cols-4 gap-2">
          {[[300, 'Quick'], [1000, '1 sec'], [2000, '2 sec'], [3000, '3 sec']].map(([v, l]) => (
            <button key={v} onClick={() => setCp({ replyDelay: v as number })} className={chip(cp.replyDelay === v)}>{l}</button>
          ))}
        </div>
        <p className="mb-1 mt-3 text-sm">Piece slide speed</p>
        <div className="grid grid-cols-4 gap-2">
          {[[150, 'Fast'], [450, 'Normal'], [800, 'Slow'], [1200, 'Very slow']].map(([v, l]) => (
            <button key={v} onClick={() => setCp({ animationMs: v as number })} className={chip(cp.animationMs === v)}>{l}</button>
          ))}
        </div>
      </Section>
      <Section title="Board options">
        <div className="divide-y divide-slate-800">
          <Toggle k="boardTilt" label="3D tilted board" hint="Leans the board back like a real table" />
          <Toggle k="coords" label="Coordinates" hint="a–h and 1–8 on the edges" />
          <Toggle k="liveCoach" label="Live coach vs the computer" hint="Rates each move: ★ best, ?! inaccuracy, ?? blunder…" />
          <Toggle k="evalBar" label="Evaluation bar" hint="Shows who is winning next to the board" />
          <Toggle k="coachArrows" label="Coach arrows" hint="Green: the better move. Red: what your move allows" />
          <Toggle k="threatArrows" label="Threat arrows in practice" hint="Red arrow showing what your opponent threatens" />
        </div>
        <p className="mt-2 text-xs text-slate-500">The coach and evaluation bar never show in online games, to keep play fair.</p>
      </Section>
    </div>
  )
}

