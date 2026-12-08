import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useState } from 'react'
import { card } from '../data'
import { WMark } from './Logo'
import { useT } from '../app-state'

/** Couleurs de chaque produit, reprises des aperçus officiels de twistcard.ca. Produit inconnu : carte TWIST orange (repli). */
const THEMES: Record<string, { bg: string; back: string; accent: string }> = {
  default:  { bg: 'linear-gradient(135deg,#f7a21b 0%,#f58a07 45%,#ec6b00 100%)', back: 'linear-gradient(160deg,#b85400,#7a3300)', accent: '#e6177f' },
  viva:     { bg: 'linear-gradient(135deg,#b3122e 0%,#d91f43 50%,#ee3e5c 100%)', back: 'linear-gradient(160deg,#8a0c22,#4f0613)', accent: '#f48d1c' },
  nova:     { bg: 'linear-gradient(135deg,#8e1590 0%,#c3239a 55%,#e4479f 100%)', back: 'linear-gradient(160deg,#6a0f6b,#3b073c)', accent: '#f48d1c' },
  imperium: { bg: 'linear-gradient(120deg,#e3342f 0%,#f0613a 50%,#f7b23b 100%)', back: 'linear-gradient(160deg,#a82a1f,#5e160f)', accent: '#e6177f' },
  essentia: { bg: 'linear-gradient(135deg,#e5671a 0%,#ef8a2c 55%,#f6a24a 100%)', back: 'linear-gradient(160deg,#a84a10,#5f2a08)', accent: '#e6177f' },
  aurea:    { bg: 'linear-gradient(135deg,#3f2273 0%,#5b2f91 55%,#7444a8 100%)', back: 'linear-gradient(160deg,#2e1856,#170b2c)', accent: '#e6177f' },
  zenith:   { bg: 'linear-gradient(135deg,#7d8fd8 0%,#4b5bb5 50%,#2d3a8c 100%)', back: 'linear-gradient(160deg,#2d3a8c,#151c48)', accent: '#f48d1c' },
}
export function cardTheme(product: string) {
  const key = String(product || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/twist/g, '').trim()
  return THEMES[key] ?? THEMES.default
}
const productName = (p: string) => String(p || '').replace(/^\s*twist\s*/i, '').trim()

/** Motif de carrés concentriques en diagonale, comme sur les cartes officielles. */
function Pattern() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[.16]" aria-hidden="true">
      <defs>
        <pattern id="tw-sq" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          {[0, 12, 24, 36, 48].map(i => <rect key={i} x={i} y={i} width={120 - 2 * i} height={120 - 2 * i} fill="none" stroke="#fff" strokeWidth="3" />)}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#tw-sq)" />
    </svg>
  )
}

/** Carte TWIST en 3D : inclinaison au survol, clic pour la retourner. */
export function TwistCard({ revealed = false, twistCode, interactive = true, className = '' }:
  { revealed?: boolean; twistCode?: string | null; interactive?: boolean; className?: string }) {
  const t = useT()
  const [flipped, setFlipped] = useState(false)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 200, damping: 20 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 200, damping: 20 })
  const glareX = useTransform(mx, [-0.5, 0.5], ['20%', '80%'])
  const theme = cardTheme(card.product)

  return (
    <div className={`w-full [perspective:1200px] ${className}`}>
      <motion.button
        type="button"
        aria-label={flipped ? t('Voir le recto de la carte', 'Show card front') : t('Voir le verso de la carte', 'Show card back')}
        onClick={() => interactive && setFlipped(f => !f)}
        onPointerMove={e => {
          if (!interactive || e.pointerType !== 'mouse') return
          const r = e.currentTarget.getBoundingClientRect()
          mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5)
        }}
        onPointerLeave={() => { mx.set(0); my.set(0) }}
        style={{ rotateX: rx, rotateY: ry }}
        className="card-3d relative block aspect-[1.586] w-full cursor-pointer rounded-[22px] text-left outline-offset-4"
      >
        <motion.div className="card-3d absolute inset-0" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }}>
          {/* Recto : même mise en page que les aperçus officiels, avec les vraies données du client */}
          <div className="@container backface-hidden absolute inset-0 overflow-hidden rounded-[22px] p-[6.5%] text-white shadow-[0_30px_60px_-20px_rgba(37,6,48,.55)] ring-1 ring-white/15" style={{ background: theme.bg }}>
            <Pattern />
            <svg className="absolute -right-[4%] -bottom-[16%] h-[70%] opacity-80" viewBox="0 0 64 64" aria-hidden="true">
              <defs><linearGradient id="cw" x1="0" x2="1"><stop offset="0" stopColor="#f48d1c" /><stop offset=".55" stopColor={theme.accent} /><stop offset="1" stopColor="#9b3bb8" /></linearGradient></defs>
              <path d="M6 16c4 0 6 3 8 10l5 18c1 4 6 4 7 0l4-14c1-3 4-3 5 0l4 14c1 4 6 4 7 0l5-18c2-7 4-10 8-10" fill="none" stroke="url(#cw)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity=".7" />
            </svg>
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: useTransform(glareX, g => `radial-gradient(60% 80% at ${g} 0%, rgba(255,255,255,.22), transparent 60%)`) }} />
            <div className="relative flex h-full flex-col">
              <div className="flex items-baseline gap-1 leading-none drop-shadow-sm">
                <span className="relative text-[clamp(22px,9cqw,40px)] font-extrabold tracking-[-0.02em]">TW<span className="relative inline-block">I<span className="absolute -top-[0.08em] left-1/2 h-[0.15em] w-[0.15em] -translate-x-1/2 rounded-full bg-[#3b4bd8]" /></span>ST</span>
                {productName(card.product) && <span className="text-[clamp(11px,3.6cqw,17px)] font-medium text-white/85">{productName(card.product)}</span>}
              </div>
              <div className="mt-auto">
                <div className="font-mono text-[clamp(14px,6.6cqw,28px)] font-semibold tracking-[0.1em] tabular-nums drop-shadow-sm">{revealed ? card.numberFull : card.numberMasked}</div>
                <div className="mt-1 flex justify-between text-[clamp(9px,2.6cqw,12px)]">
                  <span><span className="text-white/70">twist code </span><span className="font-mono">{twistCode ?? '••••'}</span></span>
                  <span><span className="text-white/70">exp. </span><span className="font-mono">{card.expiry}</span></span>
                </div>
                <div className="mt-[5%] font-mono text-[clamp(11px,3.4cqw,15px)] uppercase tracking-[0.14em]">{card.holder || 'CARDHOLDER'}</div>
              </div>
            </div>
          </div>
          {/* Verso */}
          <div className="backface-hidden absolute inset-0 overflow-hidden rounded-[22px] text-white ring-1 ring-white/10 [transform:rotateY(180deg)]" style={{ background: theme.back }}>
            <div className="mt-[9%] h-[18%] bg-black/80" />
            <div className="mx-[6%] mt-[6%] flex items-center gap-3">
              <div className="h-9 flex-1 rounded bg-white/90 [background-image:repeating-linear-gradient(90deg,#fff_0_6px,#eee_6px_12px)]" />
              <div className="rounded-lg bg-white px-3 py-1.5 font-mono text-sm font-bold text-plum-900">{twistCode ?? '•••'}</div>
            </div>
            <p className="mx-[6%] mt-3 text-[11px] text-white/60">{t('TWIST CODE : visible après vérification par SMS.', 'TWIST CODE: visible after SMS verification.')}</p>
            <WMark size={36} className="absolute right-[6%] bottom-[8%]" />
          </div>
        </motion.div>
      </motion.button>
      {interactive && <p className="mt-3 text-center text-xs muted">{t('Touchez la carte pour la retourner', 'Tap the card to flip it')}</p>}
    </div>
  )
}
