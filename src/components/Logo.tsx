import { useId } from 'react'
import logoUrl from '../assets/twistcard-logo.png'
import iconUrl from '../assets/twistcard-icon.png'

/** Le « W » TWIST dessiné (motif de la carte, TwistCard.tsx). Le logo officiel est l'image de twistcard.ca ci-dessous. */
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

/**
 * Logo officiel TWIST card (twistcard.ca) : « TWIST » orange, W en ruban dégradé, « card » bleu marine.
 * Sur fond foncé (inverted), posé sur une pastille blanche pour rester lisible. compact : l'icône W seule.
 */
export function Logo({ compact = false, inverted = false }: { compact?: boolean; inverted?: boolean }) {
  if (compact) return <img src={iconUrl} alt="TWIST card" width={34} height={34} className="select-none rounded-lg" />
  const img = <img src={logoUrl} alt="TWIST card" className="block h-9 w-auto select-none" />
  return inverted
    ? <span className="inline-flex rounded-xl bg-white px-3 py-1.5 shadow-sm">{img}</span>
    : <span className="inline-flex">{img}</span>
}
