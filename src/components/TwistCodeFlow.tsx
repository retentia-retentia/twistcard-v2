import { AnimatePresence, motion } from 'framer-motion'
import { Copy, MessageSquareText, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, card, currentTwistCode, user, contact, session } from '../data'
import { useApp, useT } from '../app-state'
import { CodeInput } from './ui'

type Step = 'intro' | 'enter' | 'verifying' | 'done'

/** Vérification SMS (2FA) puis affichage du TWIST CODE pendant 60 secondes. Simulation en mode démo. */
export function TwistCodeFlow({ onUnlocked }: { onUnlocked?: () => void }) {
  const t = useT()
  const { unlockTwistCode, twistCodeUnlockedUntil, showToast } = useApp()
  const [step, setStep] = useState<Step>(twistCodeUnlockedUntil > Date.now() ? 'done' : 'intro')
  const [resendIn, setResendIn] = useState(0)
  const [left, setLeft] = useState(0)
  const [err, setErr] = useState('')

  useEffect(() => {
    const id = setInterval(() => {
      setResendIn(s => Math.max(0, s - 1))
      const l = Math.max(0, Math.ceil((twistCodeUnlockedUntil - Date.now()) / 1000))
      setLeft(l)
      if (step === 'done' && l === 0) setStep('intro')
    }, 250)
    return () => clearInterval(id)
  }, [twistCodeUnlockedUntil, step])

  const send = async () => {
    setErr('')
    if (session.real) {
      const r = await api('/api/twist-code/send', {})
      if (!r.ok) return setErr(r.status === 429 ? t('Trop d’essais. Réessayez dans quelques minutes.', 'Too many attempts. Try again in a few minutes.') : t('Envoi impossible pour le moment.', 'Could not send right now.'))
    }
    setStep('enter'); setResendIn(30); showToast(t(`Code envoyé au ${user.phoneMasked}`, `Code sent to ${user.phoneMasked}`))
  }
  const verify = async (code: string) => {
    setStep('verifying'); setErr('')
    if (session.real) {
      const r = await api<{ middle4?: string }>('/api/twist-code/verify', { code })
      if (!r.ok || !r.data.middle4) { setStep('enter'); return setErr(r.status === 429 ? t('Trop d’essais. Réessayez dans quelques minutes.', 'Too many attempts. Try again in a few minutes.') : t('Code invalide.', 'Invalid code.')) }
      session.twistCode = r.data.middle4; unlockTwistCode(); setStep('done'); onUnlocked?.(); return
    }
    setTimeout(() => { unlockTwistCode(); setStep('done'); onUnlocked?.() }, 900)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(currentTwistCode()); showToast(t('TWIST CODE copié', 'TWIST CODE copied')) }
    catch { showToast(t('Copie impossible ici', 'Copy not available here')) }
  }

  if (session.impersonation) return (
    <div className="rounded-2xl bg-plum-50 p-4 text-sm dark:bg-white/5">Mode admin : le TWIST CODE du client reste caché et aucun SMS n’est envoyé.</div>
  )
  return (
    <div className="relative">
      <AnimatePresence mode="wait">
        {step === 'intro' && (
          <motion.div key="intro" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <div className="mb-5 flex items-center gap-3 rounded-2xl bg-plum-50 p-4 dark:bg-white/5">
              <MessageSquareText className="shrink-0 text-plum-600 dark:text-plum-200" />
              <p className="text-sm">{t('Pour protéger vos données, le TWIST CODE s’affiche seulement après une vérification par SMS.', 'To protect your data, your TWIST CODE is shown only after an SMS check.')}</p>
            </div>
            <p className="text-sm muted">{t('Numéro relié à votre carte', 'Phone linked to your card')}</p>
            <p className="mb-5 text-lg font-bold tabular-nums">{user.phoneMasked}</p>
            {err && <p role="alert" className="mb-3 text-sm font-semibold text-twist-magenta">{err}</p>}
            <button className="btn-primary w-full" onClick={send}>{t(`Envoyer un code au •••${user.phoneLast4}`, `Send a code to •••${user.phoneLast4}`)}</button>
            <p className="mt-4 text-xs muted">{t('Ce n’est plus votre numéro? Appelez-nous au ', 'Not your number anymore? Call us at ')}<a className="font-semibold underline" href={contact.phoneHref}>{contact.phone}</a>.</p>
          </motion.div>
        )}
        {(step === 'enter' || step === 'verifying') && (
          <motion.div key="enter" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="text-center">
            <p className="mb-1 font-semibold">{t('Entrez le code à 6 chiffres', 'Enter the 6-digit code')}</p>
            <p className="mb-5 text-sm muted">{t(`Envoyé par SMS au ${user.phoneMasked}`, `Sent by SMS to ${user.phoneMasked}`)}</p>
            <CodeInput key={err} onComplete={verify} disabled={step === 'verifying'} />
            {err ? <p role="alert" className="mt-3 text-sm font-semibold text-twist-magenta">{err}</p>
              : !session.real && <p className="mt-3 text-xs muted">{t('Démo : n’importe quels 6 chiffres fonctionnent.', 'Demo: any 6 digits work.')}</p>}
            <div className="mt-5 flex justify-center">
              {step === 'verifying'
                ? <span className="inline-flex items-center gap-2 text-sm font-semibold"><span className="h-4 w-4 animate-spin rounded-full border-2 border-twist-orange border-t-transparent" />{t('Vérification…', 'Verifying…')}</span>
                : <button className="text-sm font-semibold text-plum-600 disabled:opacity-50 dark:text-plum-200" disabled={resendIn > 0} onClick={send}>
                    {resendIn > 0 ? t(`Renvoyer le code dans ${resendIn} s`, `Resend code in ${resendIn}s`) : t('Renvoyer le code', 'Resend code')}
                  </button>}
            </div>
          </motion.div>
        )}
        {step === 'done' && (
          <motion.div key="done" initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="text-center">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><ShieldCheck /></span>
            <p className="text-sm muted">{t('Votre TWIST CODE', 'Your TWIST CODE')}</p>
            <p className="my-2 font-mono text-4xl font-extrabold tracking-[0.2em] tabular-nums">{session.real ? session.twistCode : card.demoTwistCode}</p>
            <div className="mx-auto mb-4 h-1.5 w-40 overflow-hidden rounded-full bg-plum-900/10 dark:bg-white/10">
              <div className="h-full rounded-full bg-twist-orange transition-[width] duration-300" style={{ width: `${(left / 60) * 100}%` }} />
            </div>
            <p className="mb-5 text-xs muted">{t(`Masqué automatiquement dans ${left} s`, `Hidden automatically in ${left}s`)}</p>
            <button className="btn-ghost" onClick={copy}><Copy size={16} />{t('Copier', 'Copy')}</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
