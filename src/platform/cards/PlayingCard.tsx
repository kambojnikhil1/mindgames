// A playing card with real 3D flips, lift on hover and a soft shadow. Shared by card games
// (Solitaire, Crazy Eights…). Size it with the CSS variable --card-w on any parent.
import type { CSSProperties, PointerEvent } from 'react'
import './cards.css'

import { SUIT_ICON, SUIT_NAME, isRed, rankLabel, type Card } from './deck'

export * from './deck'

export const CARD_BACKS: Record<string, { label: string; css: string }> = {
  royal: { label: 'Royal', css: 'repeating-linear-gradient(45deg, #3730a3 0 6px, #4f46e5 6px 12px)' },
  ruby: { label: 'Ruby', css: 'repeating-linear-gradient(-45deg, #9f1239 0 6px, #e11d48 6px 12px)' },
  ocean: { label: 'Ocean', css: 'radial-gradient(circle at 30% 30%, #67e8f9, transparent 40%), repeating-radial-gradient(circle, #0e7490 0 5px, #0891b2 5px 10px)' },
  forest: { label: 'Forest', css: 'repeating-linear-gradient(90deg, #166534 0 5px, #15803d 5px 10px), #15803d' },
  candy: { label: 'Candy', css: 'repeating-linear-gradient(45deg, #f472b6 0 8px, #fde68a 8px 16px, #a5f3fc 16px 24px)' },
  gold: { label: 'Gold', css: 'linear-gradient(135deg, #fde68a, #b45309 50%, #fcd34d)' },
}

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[50, 20], [50, 80]],
  3: [[50, 20], [50, 50], [50, 80]],
  4: [[30, 20], [70, 20], [30, 80], [70, 80]],
  5: [[30, 20], [70, 20], [50, 50], [30, 80], [70, 80]],
  6: [[30, 20], [70, 20], [30, 50], [70, 50], [30, 80], [70, 80]],
  7: [[30, 20], [70, 20], [50, 35], [30, 50], [70, 50], [30, 80], [70, 80]],
  8: [[30, 20], [70, 20], [50, 35], [30, 50], [70, 50], [50, 65], [30, 80], [70, 80]],
  9: [[30, 18], [70, 18], [30, 39], [70, 39], [50, 50], [30, 61], [70, 61], [30, 82], [70, 82]],
  10: [[30, 18], [70, 18], [50, 30], [30, 39], [70, 39], [30, 61], [70, 61], [50, 70], [30, 82], [70, 82]],
}
const FACE: Record<number, string> = { 11: '🤴', 12: '👸', 13: '🫅' }

export function CardFace({ card, wild }: { card: Card; wild?: boolean }) {
  const icon = SUIT_ICON[card.suit]
  if (card.rank === 0)
    return (
      <div className="pc-face pc-joker">
        <span className="pc-corner pc-tl"><b>J</b><i>★</i></span>
        <span className="pc-corner pc-br"><b>J</b><i>★</i></span>
        <div className="pc-joker-art"><span>🃏</span><b>JOKER</b></div>
      </div>
    )
  return (
    <div className={`pc-face ${isRed(card.suit) ? 'pc-red' : 'pc-black'}`}>
      <span className="pc-corner pc-tl">
        <b>{rankLabel(card.rank)}</b>
        <i>{icon}</i>
      </span>
      <span className="pc-corner pc-br">
        <b>{rankLabel(card.rank)}</b>
        <i>{icon}</i>
      </span>
      {wild && <span className="pc-wild" title="Wild joker">★</span>}
      <div className="pc-center">
        {card.rank >= 11 ? (
          <span className="pc-court">
            <span className="pc-court-emoji">{FACE[card.rank]}</span>
            <span className="pc-court-suit">{icon}</span>
          </span>
        ) : card.rank === 1 ? (
          <span className="pc-ace">{icon}</span>
        ) : (
          PIPS[card.rank].map(([x, y], i) => (
            <span key={i} className="pc-pip" style={{ left: `${x}%`, top: `${y}%`, transform: `translate(-50%,-50%) ${y > 50 ? 'rotate(180deg)' : ''}` }}>
              {icon}
            </span>
          ))
        )}
      </div>
    </div>
  )
}

export interface PlayingCardProps {
  card: Card | null
  faceUp?: boolean
  back?: string
  selected?: boolean
  hint?: boolean
  dim?: boolean
  className?: string
  style?: CSSProperties
  onClick?: () => void
  onDoubleClick?: () => void
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void
  title?: string
  /** Mark the card as a wild joker (Rummy). */
  wild?: boolean
}

export default function PlayingCard({ card, faceUp = true, back = 'royal', selected, hint, dim, className = '', style, onClick, onDoubleClick, onPointerDown, title, wild }: PlayingCardProps) {
  const label = card && faceUp ? (card.rank === 0 ? 'Joker' : `${rankLabel(card.rank)} of ${SUIT_NAME[card.suit]}${wild ? ' (wild joker)' : ''}`) : 'Face-down card'
  return (
    <div
      className={`pc ${faceUp ? 'pc-up' : ''} ${selected ? 'pc-selected' : ''} ${hint ? 'pc-hint' : ''} ${dim ? 'pc-dim' : ''} ${onClick || onPointerDown ? 'pc-clickable' : ''} ${className}`}
      style={style}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onPointerDown={onPointerDown}
      role={onClick ? 'button' : 'img'}
      aria-label={label}
      title={title}
    >
      <div className="pc-inner">
        <div className="pc-side pc-back" style={{ background: CARD_BACKS[back]?.css ?? CARD_BACKS.royal.css }}>
          <span className="pc-back-logo">🧠</span>
        </div>
        <div className="pc-side pc-front">{card && <CardFace card={card} wild={wild} />}</div>
      </div>
    </div>
  )
}

/** Empty slot outline (foundation, free cell, empty pile). */
export function CardSlot({ label, className = '', onClick, style }: { label?: string; className?: string; onClick?: () => void; style?: CSSProperties }) {
  return (
    <div className={`pc-slot ${onClick ? 'pc-clickable' : ''} ${className}`} onClick={onClick} style={style}>
      {label}
    </div>
  )
}
