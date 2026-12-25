import { isKing, owner } from './engine'
import { PIECES, type CheckersPrefs } from './prefs'

/** A thick, ridged draughts piece drawn as SVG; kings are stacked two high. */
export default function Piece({ p, set, lift }: { p: number; set: CheckersPrefs['pieces']; lift?: boolean }) {
  const s = PIECES[set], who = owner(p) as 0 | 1, c = s.c[who], ink = s.ink[who], king = isKing(p)
  const id = `ck-${set}-${who}`
  const y = king ? 42 : 48
  const Disc = ({ cy }: { cy: number }) => (
    <>
      <path d={`M10 ${cy} v11 a40 37 0 0 0 80 0 v-11 z`} fill={c} style={{ filter: 'brightness(.62)' }} />
      <ellipse cx="50" cy={cy} rx="40" ry="37" fill={`url(#${id})`} />
      <ellipse cx="50" cy={cy} rx="31" ry="28.5" fill="none" stroke={ink} strokeOpacity=".55" strokeWidth="2.5" />
      <ellipse cx="50" cy={cy} rx="23" ry="21" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="2" />
    </>
  )
  return (
    <svg viewBox="0 0 100 100" className="block h-full w-full" style={{ filter: `drop-shadow(0 ${lift ? 9 : 4}px ${lift ? 8 : 3}px rgba(0,0,0,.55))`, transform: lift ? 'translateY(-7%) scale(1.07)' : undefined, transition: 'transform .15s' }} aria-hidden>
      <defs><radialGradient id={id} cx="35%" cy="25%" r="85%"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".35" stopColor={c} /><stop offset="1" stopColor={c} /></radialGradient></defs>
      {king && <Disc cy={52} />}
      <ellipse cx="50" cy={y} rx="40" ry="37" fill={c} />
      <Disc cy={y} />
      {s.icon ? <text x="50" y={y + 13} textAnchor="middle" fontSize="38">{s.icon[who]}</text> : null}
      {king && <text x="50" y={s.icon ? y - 14 : y + 13} textAnchor="middle" fontSize={s.icon ? 24 : 36}>👑</text>}
    </svg>
  )
}
