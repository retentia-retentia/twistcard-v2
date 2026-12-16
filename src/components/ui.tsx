import { AnimatePresence, motion } from 'framer-motion'
import { Info, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../app-state'

export function Modal({ open, onClose, title, children, wide = false }:
  { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const t = useT()
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-plum-950/55 backdrop-blur-sm" onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 40, opacity: 0, scale: .98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className={`relative max-h-[92dvh] w-full overflow-y-auto rounded-t-4xl bg-white p-6 pb-[max(24px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-4xl dark:bg-plum-900 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="h2">{title}</h2>
              <button onClick={onClose} className="btn-ghost !min-h-11 !w-11 !rounded-full !p-0" aria-label={t('Fermer', 'Close')}><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Badge({ tone = 'plum', children }: { tone?: 'plum' | 'orange' | 'green' | 'gray'; children: ReactNode }) {
  const tones = {
    plum: 'bg-plum-100 text-plum-700 dark:bg-plum-700/40 dark:text-plum-100',
    orange: 'bg-twist-orange/15 text-twist-orange-dark dark:text-twist-orange',
    green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    gray: 'bg-plum-900/6 text-plum-900/60 dark:bg-white/8 dark:text-plum-100/60',
  }
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>
}

/** Petite bulle d'information, ouverte au clic (accessible au clavier et au tactile). */
export function InfoPop({ children, label }: { children: ReactNode; label?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const c = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('mousedown', c)
    return () => removeEventListener('mousedown', c)
  }, [open])
  return (
    <span ref={ref} className="relative inline-flex align-middle">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={label ?? t("Plus d'information", 'More information')}
        className="grid h-7 w-7 place-items-center rounded-full text-plum-500 hover:bg-plum-100 dark:text-plum-200 dark:hover:bg-white/10"><Info size={16} /></button>
      <AnimatePresence>
        {open && (
          <motion.span role="tooltip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="absolute top-full left-1/2 z-30 mt-2 w-72 -translate-x-1/2 rounded-2xl bg-plum-900 p-4 text-left text-sm font-normal leading-relaxed text-white shadow-xl dark:bg-white dark:text-plum-900">
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className="-my-2 grid h-11 w-14 shrink-0 touch-manipulation place-items-center rounded-full">
      <span className={`relative h-7 w-12 rounded-full transition ${checked ? 'bg-twist-orange' : 'bg-plum-900/15 dark:bg-white/15'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}

export function PageHeader({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="h1">{title}</h1>
        {lead && <p className="mt-3 text-[17px] muted">{lead}</p>}
      </div>
      {children}
    </header>
  )
}

/** Saisie d'un code à N chiffres, case par case, avec collage. */
export function CodeInput({ length = 6, onComplete, disabled }: { length?: number; onComplete: (code: string) => void; disabled?: boolean }) {
  const t = useT()
  const [vals, setVals] = useState<string[]>(Array(length).fill(''))
  const refs = useRef<(HTMLInputElement | null)[]>([])
  useEffect(() => { refs.current[0]?.focus() }, [])
  const set = (i: number, v: string) => {
    const digits = v.replace(/\D/g, '')
    const next = [...vals]
    if (digits.length > 1) {
      digits.slice(0, length - i).split('').forEach((d, k) => { next[i + k] = d })
    } else next[i] = digits
    setVals(next)
    const firstEmpty = next.findIndex(x => !x)
    if (firstEmpty === -1) { refs.current[length - 1]?.blur(); onComplete(next.join('')) }
    else if (digits) refs.current[Math.min(firstEmpty, length - 1)]?.focus()
  }
  return (
    <div className="flex justify-center gap-2" role="group" aria-label={t('Code de vérification', 'Verification code')}>
      {vals.map((v, i) => (
        <input key={i} ref={el => { refs.current[i] = el }} value={v} disabled={disabled} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={t(`Chiffre ${i + 1}`, `Digit ${i + 1}`)}
          onChange={e => set(i, e.target.value)}
          onKeyDown={e => { if (e.key === 'Backspace' && !vals[i] && i > 0) refs.current[i - 1]?.focus() }}
          className="h-14 w-11 rounded-2xl border border-plum-900/15 bg-white text-center text-xl font-bold outline-none focus:border-twist-orange focus:ring-4 focus:ring-twist-orange/20 sm:w-12 dark:border-white/15 dark:bg-plum-950" />
      ))}
    </div>
  )
}

/** Anneau de crédit disponible. */
export function CreditRing({ available, limit, size = 168, label, sub }: { available: number; limit: number; size?: number; label: string; sub: string }) {
  const r = 70, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, available / limit))
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="80" cy="80" r={r} fill="none" strokeWidth="14" className="stroke-plum-900/8 dark:stroke-white/10" />
        <motion.circle cx="80" cy="80" r={r} fill="none" strokeWidth="14" strokeLinecap="round" stroke="url(#ringg)"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 1.1, ease: 'easeOut' }} />
        <defs><linearGradient id="ringg" x1="0" x2="1"><stop offset="0" stopColor="#f48d1c" /><stop offset="1" stopColor="#e6177f" /></linearGradient></defs>
      </svg>
      <div className="text-center">
        <div className="text-[22px] font-extrabold tabular-nums leading-none">{label}</div>
        <div className="mt-1 text-xs muted">{sub}</div>
      </div>
    </div>
  )
}
