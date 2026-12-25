import { memo } from 'react'
import type { FaceSet } from './prefs'

const FRUIT = '🍎🍌🍇🍓🍑🍍🥝🍉🍒🥕🌽🍆🍄🥦🥑🍋🫐🥥🧀🍕🍔🌮🍩🍪🧁🍫🍿🍵☕🥛🍯🥐🥨🥚'
const ZOO = '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🦆🦉🐴🦄🐝🦋🐌🐞🐢🐍🐙🦀🐠🐬🐳🐘'
const chars = (s: string) => [...s]
const FLOWERS = ['🌸', '🌺', '🌻', '🌼'], SEASONS = ['🌱', '☀️', '🍁', '❄️']

const DOTS: [number, number][][] = [
  [[50, 65]], [[50, 34], [50, 96]], [[24, 28], [50, 65], [76, 102]], [[28, 34], [72, 34], [28, 96], [72, 96]],
  [[26, 30], [74, 30], [50, 65], [26, 100], [74, 100]], [[30, 26], [70, 26], [30, 65], [70, 65], [30, 104], [70, 104]],
  [[22, 20], [50, 32], [78, 44], [30, 74], [70, 74], [30, 108], [70, 108]], [[30, 20], [70, 20], [30, 50], [70, 50], [30, 80], [70, 80], [30, 110], [70, 110]],
  [[22, 28], [50, 28], [78, 28], [22, 65], [50, 65], [78, 65], [22, 102], [50, 102], [78, 102]],
]
const COL = ['#1d4ed8', '#15803d', '#dc2626']
function Dots({ n }: { n: number }) {
  if (n === 0) return <g>{[34, 26, 17, 8].map((r, i) => <circle key={r} cx="50" cy="65" r={r} fill={i % 2 ? '#fff7ed' : COL[(i / 2 + 1) % 3]} />)}{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={50 + 30 * Math.cos((i * Math.PI) / 6)} cy={65 + 30 * Math.sin((i * Math.PI) / 6)} r="2.6" fill="#fde047" />)}</g>
  const r = n < 4 ? 17 : n < 6 ? 14 : 12
  return <g>{DOTS[n].map(([x, y], i) => { const c = COL[(n === 4 && i === 2 ? 2 : n === 6 && i > 2 ? 2 : i + n) % 3]; return <g key={i}><circle cx={x} cy={y} r={r} fill={c} /><circle cx={x} cy={y} r={r * 0.66} fill="#fffaf0" /><circle cx={x} cy={y} r={r * 0.38} fill={c} /></g> })}</g>
}
function Bamboo({ n }: { n: number }) {
  if (n === 0) return <text x="50" y="88" textAnchor="middle" fontSize="66">🦚</text>
  return <g>{DOTS[n].map(([x, y], i) => { const c = (n === 4 && i === 2) || (n === 6 && i < 3) || (n === 8 && i % 3 === 1) ? '#dc2626' : i % 2 ? '#15803d' : '#16a34a'; const h = n < 4 ? 46 : n < 7 && n > 4 ? 30 : n > 6 ? 24 : 40; return <g key={i}><rect x={x - 5} y={y - h / 2} width="10" height={h} rx="5" fill={c} /><rect x={x - 7} y={y - 2.5} width="14" height="5" rx="2.5" fill={c} /><rect x={x - 2} y={y - h / 2 + 4} width="2.4" height={h - 8} rx="1.2" fill="#fff" opacity=".45" /></g> })}</g>
}
const serif = "'Songti SC','Noto Serif CJK SC','Noto Serif SC','SimSun',Georgia,serif"

/** One tile face. Everything is drawn here; no images are loaded. */
function Face({ f, set, size }: { f: number; set: FaceSet; size?: number }) {
  let body
  if (f >= 34) body = <><text x="50" y="82" textAnchor="middle" fontSize="60">{(f > 37 ? SEASONS : FLOWERS)[(f - 34) % 4]}</text><text x="50" y="118" textAnchor="middle" fontSize="19" fontWeight="800" fill={f > 37 ? '#0369a1' : '#be185d'}>{f > 37 ? 'SEASON' : 'FLOWER'}</text></>
  else if (set === 'fruit' || set === 'zoo') body = <text x="50" y="90" textAnchor="middle" fontSize="72">{chars(set === 'zoo' ? ZOO : FRUIT)[f]}</text>
  else if (set === 'letters') body = <text x="50" y="96" textAnchor="middle" fontSize="88" fontWeight="800" fill={`hsl(${(f * 47) % 360} 70% 38%)`} fontFamily="var(--font-display)">{'ABCDEFGHJKLMNPQRSTUVWXYZ2345678$&+'[f]}</text>
  else if (f < 9) body = <Dots n={f} />
  else if (f < 18) body = <Bamboo n={f - 9} />
  else if (f < 27) body = <><text x="50" y="58" textAnchor="middle" fontSize="50" fontWeight="700" fill="#1e3a8a" fontFamily={serif}>{'一二三四五六七八九'[f - 18]}</text><text x="50" y="114" textAnchor="middle" fontSize="50" fontWeight="700" fill="#b91c1c" fontFamily={serif}>萬</text><text x="90" y="24" textAnchor="middle" fontSize="19" fontWeight="800" fill="#475569">{f - 17}</text></>
  else if (f < 31) body = <><text x="50" y="92" textAnchor="middle" fontSize="74" fontWeight="700" fill="#1e293b" fontFamily={serif}>{'東南西北'[f - 27]}</text><text x="90" y="24" textAnchor="middle" fontSize="19" fontWeight="800" fill="#475569">{'ESWN'[f - 27]}</text></>
  else if (f === 33) body = <rect x="20" y="22" width="60" height="86" rx="8" fill="none" stroke="#1d4ed8" strokeWidth="8" />
  else body = <text x="50" y="92" textAnchor="middle" fontSize="74" fontWeight="700" fill={f === 31 ? '#dc2626' : '#15803d'} fontFamily={serif}>{f === 31 ? '中' : '發'}</text>
  return <svg viewBox="0 0 100 130" width={size} className="block h-full w-full" aria-hidden>{body}</svg>
}
export default memo(Face)
