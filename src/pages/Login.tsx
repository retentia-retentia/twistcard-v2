import { motion } from 'framer-motion'
import { Eye, EyeOff, Languages, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useApp, useT } from '../app-state'
import { api, contact } from '../data'
import { Logo } from '../components/Logo'
import { TwistCard } from '../components/TwistCard'
import { CodeInput, Modal, Toggle } from '../components/ui'

export function Login() {
  const t = useT()
  const { signIn, lang, setLang, live } = useApp()
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [help, setHelp] = useState(false)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr(t('Entrez une adresse courriel valide.', 'Enter a valid email address.'))
    if (pw.length < 1) return setErr(t('Entrez votre mot de passe.', 'Enter your password.'))
    setErr(''); setLoading(true)
    setTimeout(() => { signIn(remember); location.hash = 'accueil' }, 700)
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Panneau de marque */}
      <section className="relative hidden overflow-hidden bg-plum-800 p-12 text-white lg:flex lg:flex-col">
        <Logo tone="dark" width={188} className="relative z-10 self-start" />
        <div className="relative z-10 mt-auto max-w-md">
          <h1 className="text-[44px] font-extrabold leading-[1.05] tracking-tight text-balance">{t('Le seul émetteur de carte de crédit sans enquête au Canada.', 'The only no-credit-check credit card issuer in Canada.')}</h1>
          <p className="mt-4 text-lg text-white/70">{t('Votre carte, vos récompenses et vos marchands, réunis dans une seule app.', 'Your card, rewards and merchants, together in one app.')}</p>
        </div>
        <motion.div initial={{ opacity: 0, y: 30, rotate: -8 }} animate={{ opacity: 1, y: 0, rotate: -8 }} transition={{ delay: .15, type: 'spring', stiffness: 80 }}
          className="pointer-events-none absolute top-[18%] right-[-6%] w-[62%]"><TwistCard interactive={false} /></motion.div>
        <div className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-twist-magenta/25 blur-3xl" />
        <div className="absolute top-10 right-20 h-64 w-64 rounded-full bg-twist-orange/20 blur-3xl" />
      </section>

      {/* Formulaire */}
      <section className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo width={136} className="lg:invisible" />
          <button className="btn-ghost !min-h-10 !px-3 text-sm" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}><Languages size={16} />{lang === 'fr' ? 'English' : 'Français'}</button>
        </div>
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <div className="mb-8 lg:hidden"><TwistCard interactive={false} className="mx-auto max-w-[300px]" /></div>
          <h2 className="text-3xl font-extrabold tracking-tight">{t('Bon retour!', 'Welcome back!')}</h2>
          <p className="mt-2 muted">{t('Connectez-vous à votre espace TWIST.', 'Sign in to your TWIST account.')}</p>
          {live ? <PhoneLogin /> : (
          <form className="mt-8 grid gap-4" onSubmit={submit} noValidate>
            <div>
              <label htmlFor="email" className="label">{t('Courriel', 'Email')}</label>
              <input id="email" type="email" autoComplete="username" className="input" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.ca" />
            </div>
            <div>
              <div className="flex items-center justify-between"><label htmlFor="pw" className="label">{t('Mot de passe', 'Password')}</label>
                <button type="button" className="mb-1.5 text-sm font-semibold text-plum-600 dark:text-plum-200" onClick={() => setHelp(true)}>{t('Oublié?', 'Forgot?')}</button></div>
              <div className="relative">
                <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" className="input pr-12" value={pw} onChange={e => setPw(e.target.value)} />
                <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? t('Masquer le mot de passe', 'Hide password') : t('Afficher le mot de passe', 'Show password')} className="absolute top-1/2 right-2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl muted hover:bg-plum-900/5">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
            </div>
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">
              {t('Rester connecté 30 jours', 'Stay signed in for 30 days')}<Toggle checked={remember} onChange={setRemember} label={t('Rester connecté 30 jours', 'Stay signed in for 30 days')} />
            </label>
            {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
            <button className="btn-primary mt-2 w-full" disabled={loading}>{loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-plum-950 border-t-transparent" /> : t('Se connecter', 'Sign in')}</button>
          </form>
          )}
          <p className="mt-10 flex items-center justify-center gap-2 text-xs muted"><ShieldCheck size={14} />{t('Connexion chiffrée. Nous ne vous demanderons jamais votre mot de passe par téléphone.', 'Encrypted sign-in. We will never ask for your password by phone.')}</p>
          <p className="mt-3 text-center text-sm"><button className="font-semibold underline" onClick={() => setHelp(true)}>{t('Besoin d’aide pour vous connecter?', 'Having trouble signing in?')}</button></p>
        </div>
      </section>

      <Modal open={help} onClose={() => setHelp(false)} title={t('Besoin d’aide?', 'Need help?')}>
        <div className="grid gap-3 text-sm">
          <p>{t('Mot de passe oublié ou compte bloqué : notre équipe vous aide à reprendre l’accès.', 'Forgot your password or locked out: our team will help you get back in.')}</p>
          <a className="btn-dark" href={contact.phoneHref}>{t('Appeler le ', 'Call ')}{contact.phone}</a>
          <a className="btn-ghost" href={`mailto:${contact.email}`}>{contact.email}</a>
          <a className="text-center font-semibold underline" href={contact.faq} target="_blank" rel="noreferrer">{t('Consulter la FAQ', 'Read the FAQ')}</a>
        </div>
      </Modal>
    </div>
  )
}

/** Connexion réelle : courriel + mot de passe. Mot de passe oublié ou pas encore de mot de passe : code SMS au cellulaire du dossier. */
function PhoneLogin() {
  const t = useT()
  const { signInReal } = useApp()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [step, setStep] = useState<'login' | 'sms' | 'code' | 'checking'>('login')
  const [reason, setReason] = useState<'forgot' | 'nopw'>('forgot')
  const [last4, setLast4] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const rate = t('Trop d’essais. Réessayez dans quelques minutes.', 'Too many attempts. Try again in a few minutes.')
  const validEmail = /^\S+@\S+\.\S+$/.test(email)
  const spin = <span className="h-5 w-5 animate-spin rounded-full border-2 border-plum-950 border-t-transparent" />

  const login = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validEmail) return setErr(t('Entrez une adresse courriel valide.', 'Enter a valid email address.'))
    if (!pw) return setErr(t('Entrez votre mot de passe.', 'Enter your password.'))
    setErr(''); setBusy(true)
    const r = await api('/api/auth/password', { email, password: pw, remember })
    setBusy(false)
    if (r.ok) { location.hash = 'accueil'; signInReal(r.data); return }
    setErr(r.status === 429 ? rate : t('Courriel ou mot de passe incorrect. Pas encore de mot de passe? Connectez-vous par code SMS ci-dessous.', 'Incorrect email or password. No password yet? Sign in with a text code below.'))
  }
  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!validEmail) return setErr(t('Entrez une adresse courriel valide.', 'Enter a valid email address.'))
    setErr(''); setBusy(true)
    const r = await api<{ method: string; phoneLast4?: string | null }>('/api/auth/start', { email, forceSms: true })
    setBusy(false)
    if (r.status === 429) return setErr(rate)
    if (!r.ok) return setErr(t('Envoi impossible pour le moment. Réessayez.', 'Could not send right now. Try again.'))
    setLast4(r.data.phoneLast4 ?? null); setStep('code')
  }
  const verify = async (code: string) => {
    setStep('checking'); setErr('')
    const r = await api('/api/auth/email-code', { email, code })
    if (r.ok) {
      // Toujours l'Accueil après la connexion ; s'il n'a pas de mot de passe, un rappel discret y est affiché.
      location.hash = 'accueil'; signInReal(r.data); return
    }
    setStep('code')
    setErr(r.status === 429 ? rate : t('Code invalide. Vérifiez le SMS et réessayez.', 'Invalid code. Check the text and try again.'))
  }
  const toSms = (why: 'forgot' | 'nopw') => { setReason(why); setErr(''); setStep('sms') }

  if (step === 'login') return (
    <form className="mt-8 grid gap-4" onSubmit={login} noValidate>
      <div>
        <label htmlFor="email" className="label">{t('Courriel', 'Email')}</label>
        <input id="email" type="email" autoComplete="username" className="input" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.ca" />
      </div>
      <div>
        <div className="flex items-center justify-between"><label htmlFor="pw" className="label">{t('Mot de passe', 'Password')}</label>
          <button type="button" className="mb-1.5 text-sm font-semibold text-plum-600 dark:text-plum-200" onClick={() => toSms('forgot')}>{t('Mot de passe oublié?', 'Forgot password?')}</button></div>
        <div className="relative">
          <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" className="input pr-12" value={pw} onChange={e => setPw(e.target.value)} />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? t('Masquer le mot de passe', 'Hide password') : t('Afficher le mot de passe', 'Show password')} className="absolute top-1/2 right-2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl muted hover:bg-plum-900/5">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </div>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">
        {t('Rester connecté 30 jours', 'Stay signed in for 30 days')}<Toggle checked={remember} onChange={setRemember} label={t('Rester connecté 30 jours', 'Stay signed in for 30 days')} />
      </label>
      {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
      <button className="btn-primary mt-2 w-full" disabled={busy}>{busy ? spin : t('Se connecter', 'Sign in')}</button>
      <div className="flex items-center gap-3 text-xs muted"><span className="h-px flex-1 bg-plum-900/10 dark:bg-white/10" />{t('ou', 'or')}<span className="h-px flex-1 bg-plum-900/10 dark:bg-white/10" /></div>
      <button type="button" className="btn-ghost w-full" onClick={() => toSms('nopw')}>{t('Se connecter par code SMS', 'Sign in with a text code')}</button>
    </form>
  )
  if (step === 'sms') return (
    <form className="mt-8 grid gap-4" onSubmit={sendCode} noValidate>
      <div className="rounded-2xl bg-plum-50 p-4 text-sm dark:bg-white/5">
        {reason === 'forgot'
          ? t('Entrez votre courriel. Nous enverrons un code par SMS au cellulaire relié à votre carte. Vous pourrez ensuite choisir un nouveau mot de passe.', 'Enter your email. We will text a code to the mobile linked to your card. You can then choose a new password.')
          : t('Entrez votre courriel. Nous enverrons un code par SMS au cellulaire relié à votre carte. Vous pourrez ensuite créer votre mot de passe.', 'Enter your email. We will text a code to the mobile linked to your card. You can then create your password.')}
      </div>
      <div>
        <label htmlFor="email2" className="label">{t('Courriel', 'Email')}</label>
        <input id="email2" type="email" autoComplete="username" className="input" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.ca" />
      </div>
      {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
      <button className="btn-primary mt-2 w-full" disabled={busy}>{busy ? spin : t('Recevoir un code par SMS', 'Text me a code')}</button>
      <button type="button" className="btn-ghost w-full" onClick={() => { setStep('login'); setErr('') }}>{t('Retour à la connexion', 'Back to sign in')}</button>
    </form>
  )
  return (
    <div className="mt-8 text-center">
      <p className="mb-1 font-semibold">{t('Entrez le code à 6 chiffres', 'Enter the 6-digit code')}</p>
      <p className="mb-5 text-sm muted">{last4 ? t(`Envoyé par SMS au •••${last4}`, `Texted to •••${last4}`) : t('Si ce courriel est relié à une carte TWIST, un code a été envoyé par SMS.', 'If this email is linked to a TWIST card, a code was texted.')}</p>
      <CodeInput key={err} onComplete={verify} disabled={step === 'checking'} />
      {err && <p role="alert" className="mt-4 text-sm font-semibold text-twist-magenta">{err}</p>}
      <div className="mt-5 flex justify-center gap-4 text-sm font-semibold">
        {step === 'checking'
          ? <span className="inline-flex items-center gap-2"><span className="h-4 w-4 animate-spin rounded-full border-2 border-twist-orange border-t-transparent" />{t('Vérification…', 'Verifying…')}</span>
          : <><button className="text-plum-600 dark:text-plum-200" onClick={() => sendCode()}>{t('Renvoyer le code', 'Resend code')}</button>
             <button className="muted" onClick={() => { setStep('login'); setErr('') }}>{t('Retour à la connexion', 'Back to sign in')}</button></>}
      </div>
      <p className="mt-6 text-xs muted">{t('Ce n’est plus votre numéro? Appelez-nous au ', 'Not your number anymore? Call us at ')}<a className="font-semibold underline" href={contact.phoneHref}>{contact.phone}</a>.</p>
    </div>
  )
}
