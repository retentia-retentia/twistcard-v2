import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useState } from 'react'
import { card } from '../data'
import { WMark } from './Logo'
import { useT } from '../app-state'

/** Carte TWIST en 3D : inclinaison au survol, clic pour la retourner. */
export function TwistCard({ revealed = false, twistCode, interactive = true, className = '' }:
  { revealed?: boolean; twistCode?: string | null; interactive?: boolean; className?: string }) {
  const t = useT()
  const [flipped, setFlipped] = useState(false)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 200, damping: 20 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 200, damping: 20 })
  const glareX = useTransform(mx, [-0.5, 0.5], ['20%', '80%'])

  return (
    <div className={`[perspective:1200px] ${className}`}>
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
          {/* Recto */}
          <div className="@container backface-hidden absolute inset-0 overflow-hidden rounded-[22px] bg-[radial-gradient(120%_140%_at_0%_0%,#5b1a7a_0%,#2a0838_45%,#14031b_100%)] p-[6%] text-white shadow-[0_30px_60px_-20px_rgba(37,6,48,.65)] ring-1 ring-white/10">
            <svg className="absolute -right-[8%] -bottom-[18%] h-[95%] opacity-90" viewBox="0 0 64 64" aria-hidden="true">
              <defs><linearGradient id="cw" x1="0" x2="1"><stop offset="0" stopColor="#f48d1c" /><stop offset=".55" stopColor="#e6177f" /><stop offset="1" stopColor="#9b3bb8" /></linearGradient></defs>
              <path d="M6 16c4 0 6 3 8 10l5 18c1 4 6 4 7 0l4-14c1-3 4-3 5 0l4 14c1 4 6 4 7 0l5-18c2-7 4-10 8-10" fill="none" stroke="url(#cw)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
            </svg>
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: useTransform(glareX, g => `radial-gradient(60% 80% at ${g} 0%, rgba(255,255,255,.18), transparent 60%)`) }} />
            <div className="relative flex h-full flex-col justify-between">
              <div className="flex items-start justify-between">
                <div className="leading-none">
                  <span className="text-[clamp(18px,5.5cqw,28px)] font-extrabold tracking-[-0.04em]">TWIST</span>
                  <span className="ml-1 text-[11px] font-medium text-white/70">{card.product.replace('Twist ', '')}</span>
                </div>
                <svg width="38" height="28" viewBox="0 0 38 28" aria-hidden="true"><rect x=".5" y=".5" width="37" height="27" rx="6" fill="#e9c46a" /><path d="M0 9h12M0 19h12M26 9h12M26 19h12M12 0v28M26 0v28" stroke="#b8902f" strokeWidth="1" /></svg>
              </div>
              <div>
                <div className="font-mono text-[clamp(13px,6.4cqw,24px)] tracking-[0.12em] tabular-nums">{revealed ? card.numberFull : card.numberMasked}</div>
                <div className="mt-2 flex items-end justify-between text-[11px] uppercase tracking-wider text-white/70">
                  <span>{card.holder}</span>
                  <span className="text-right"><span className="block text-[9px]">{t('Exp.', 'Exp.')}</span><span className="font-mono text-[13px] text-white">{card.expiry}</span></span>
                </div>
              </div>
            </div>
          </div>
          {/* Verso */}
          <div className="backface-hidden absolute inset-0 overflow-hidden rounded-[22px] bg-[linear-gradient(160deg,#2a0838,#14031b)] text-white ring-1 ring-white/10 [transform:rotateY(180deg)]">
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
