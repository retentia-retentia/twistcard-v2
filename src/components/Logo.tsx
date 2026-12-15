import { useId } from 'react'
import logoUrl from '../assets/twistcard-logo.png'
import logoDarkUrl from '../assets/twistcard-logo-dark.png'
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
 * tone :
 *  - 'light' : fond clair, logo original ;
 *  - 'dark'  : fond foncé (prune), variante tout en blanc sauf le W (ruban dégradé intact), sans pastille ;
 *  - 'auto'  : original en mode clair, variante blanche en mode sombre.
 * width : largeur affichée en px (l'image source fait 436 px, nette en 2x jusqu'à ~210 px).
 * compact : l'icône W seule (tuile claire).
 */
export function Logo({ compact = false, tone = 'auto', width = 140, className = '' }:
  { compact?: boolean; tone?: 'light' | 'dark' | 'auto'; width?: number; className?: string }) {
  if (compact) return <img src={iconUrl} alt="TWIST card" width={34} height={34} className={`select-none rounded-lg ${className}`} />
  const h = Math.round(width * 184 / 436)
  const img = (src: string, cls = '') => <img src={src} alt="TWIST card" width={width} height={h} draggable={false} className={`block h-auto max-w-none select-none ${cls}`} style={{ width }} />
  if (tone === 'light') return <span className={`inline-flex shrink-0 ${className}`}>{img(logoUrl)}</span>
  if (tone === 'dark') return <span className={`inline-flex shrink-0 ${className}`}>{img(logoDarkUrl)}</span>
  return <span className={`inline-flex shrink-0 ${className}`}>{img(logoUrl, 'dark:hidden')}{img(logoDarkUrl, 'hidden dark:block')}</span>
}