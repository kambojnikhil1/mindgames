/** Side view of a little race car. */
export default function Car({ color, moving }: { color: string; moving?: boolean }) {
  return (
    <svg viewBox="0 0 120 46" className="block h-full w-full" aria-hidden style={{ filter: 'drop-shadow(0 4px 3px rgba(0,0,0,.45))' }}>
      <path d="M6 32 Q5 22 18 20 L34 18 Q46 6 62 6 Q78 6 86 18 L104 21 Q116 24 115 33 Q115 36 110 36 L10 36 Q6 36 6 32Z" fill={color} stroke="rgba(0,0,0,.25)" />
      <path d="M40 18 Q49 10 60 10 L60 18Z M64 10 Q74 10 80 18 L64 18Z" fill="#bae6fd" />
      <path d="M12 26 L106 26" stroke="#fff" strokeOpacity=".55" strokeWidth="3" /><path d="M2 14 h12 v4 h-5 v5 h-4 v-5 h-3z" fill={color} /><circle cx="110" cy="27" r="3" fill="#fef08a" />
      {[30, 90].map((x) => <g key={x} style={{ transformOrigin: `${x}px 36px`, animation: moving ? 'tr-spin .4s linear infinite' : undefined }}><circle cx={x} cy="36" r="9" fill="#111827" /><circle cx={x} cy="36" r="4.5" fill="#cbd5e1" /><path d={`M${x} 32 v8 M${x - 4} 36 h8`} stroke="#475569" strokeWidth="1.5" /></g>)}
    </svg>
  )
}
