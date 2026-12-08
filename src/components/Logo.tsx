import { useId } from 'react'

/** Le « W » TWIST : une vague orange → magenta → prune. */
export function WMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f48d1c" />
          <stop offset=".55" stopColor="#e6177f" />
          <stop offset="1" stopColor="#7d2d95" />
        </linearGradient>
      </defs>
      <path d="M6 16c4 0 6 3 8 10l5 18c1 4 6 4 7 0l4-14c1-3 4-3 5 0l4 14c1 4 6 4 7 0l5-18c2-7 4-10 8-10"
        fill="none" stroke={`url(#${id})`} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ compact = false, inverted = false }: { compact?: boolean; inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none" aria-label="TWIST Card">
      <WMark size={compact ? 30 : 34} />
      {!compact && (
        <span className="leading-none">
          <span className="block text-[22px] font-extrabold tracking-[-0.04em] text-twist-orange">TWIST</span>
          <span className={`block text-[11px] font-semibold -mt-0.5 ${inverted ? 'text-white/70' : 'text-plum-700 dark:text-plum-200'}`}>card</span>
        </span>
      )}
    </span>
  )
}
