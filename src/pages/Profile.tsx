import { Apple, Bell, Check, Copy, Download, Eye, EyeOff, Lock, Monitor, QrCode, Smartphone } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useApp, useT, type Route } from '../app-state'
import { api, contact, session, user } from '../data'
import { CodeInput, PageHeader, Toggle } from '../components/ui'

export function Profile() {
  const t = useT()
  const { route } = useApp()
  const tabs: { r: Route; fr: string; en: string }[] = [
    { r: 'profil', fr: 'Mon profil', en: 'My profile' }, { r: 'securite', fr: 'Sécurité', en: 'Security' }, { r: 'appareils', fr: 'Appareils et notifications', en: 'Devices & notifications' },
  ]
  return (
    <div>
      <PageHeader eyebrow={t('Paramètres', 'Settings')} title={t('Profil et sécurité', 'Profile & security')} />
      <div role="tablist" className="no-scrollbar mb-6 flex gap-2 overflow-x-auto">
        {tabs.map(x => <a key={x.r} role="tab" aria-selected={route === x.r} href={`#${x.r}`} className={`min-h-11 shrink-0 content-center rounded-full px-5 text-sm font-semibold ${route === x.r ? 'bg-plum-800 text-white dark:bg-white dark:text-plum-900' : 'bg-plum-900/5 dark:bg-white/8'}`}>{t(x.fr, x.en)}</a>)}
      </div>
      {route === 'profil' && <ProfileTab />}
      {route === 'securite' && <SecurityTab />}
      {route === 'appareils' && <DevicesTab />}
    </div>
  )
}

function Locked({ label, value }: { label: string; value: string }) {
  const t = useT()
  return (
    <div>
      <span className="label">{label}</span>
      <div className="relative"><input className="input pr-11" readOnly value={value} aria-label={label} /><Lock size={16} className="absolute top-1/2 right-4 -translate-y-1/2 muted" aria-label={t('Champ protégé', 'Protected field')} /></div>
    </div>
  )
}

function ProfileTab() {
  const t = useT()
  const { lang, setLang, showToast } = useApp()
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="surface p-6 sm:p-8">
        <h2 className="h2">{t('Informations de base', 'Basic information')}</h2>
        <p className="mt-1 mb-6 text-sm muted">{t('Les notifications sont envoyées à votre courriel principal.', 'Notifications go to your main email.')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Locked label={t('Prénom', 'First name')} value={user.firstName} />
          <Locked label={t('Nom de famille', 'Last name')} value={user.lastName} />
          <div className="sm:col-span-2"><Locked label={t('Courriel', 'Email')} value={user.email} /></div>
          <Locked label={t('Téléphone', 'Phone')} value={user.phoneMasked} />
          <Locked label={t('Fuseau horaire', 'Time zone')} value="(GMT-05:00) America, Toronto" />
        </div>
      </section>
      <aside className="grid content-start gap-6">
        <section className="surface p-6">
          <h2 className="font-bold">{t('Langue de l’interface', 'Interface language')}</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(['fr', 'en'] as const).map(l => <button key={l} onClick={() => { setLang(l); showToast(l === 'fr' ? 'Langue : français' : 'Language: English') }} aria-pressed={lang === l} className={`min-h-12 rounded-2xl font-semibold ${lang === l ? 'bg-twist-orange text-plum-950' : 'bg-plum-900/5 dark:bg-white/8'}`}>{l === 'fr' ? 'Français' : 'English'}</button>)}
          </div>
        </section>
        <section className="rounded-3xl bg-plum-900/4 p-6 text-sm dark:bg-white/5">
          <Lock size={18} className="mb-2" />
          {t('Pour votre sécurité, vos informations personnelles ne sont modifiables que par notre équipe. Pour un changement, appelez le ', 'For your security, personal details can only be changed by our team. To make a change, call ')}<a className="font-semibold underline" href={contact.phoneHref}>{contact.phone}</a>.
        </section>
      </aside>
    </div>
  )
}

function strength(pw: string) {
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++
  if (/\d/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw)) s++
  return Math.min(4, s)
}

function SecurityTab() {
  const t = useT()
  const { showToast } = useApp()
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [cf, setCf] = useState('')
  const [show, setShow] = useState(false)
  const [twofa, setTwofa] = useState<'off' | 'setup' | 'on'>('off')
  const s = strength(nw)
  const labels = [t('Très faible', 'Very weak'), t('Faible', 'Weak'), t('Moyen', 'Fair'), t('Bon', 'Good'), t('Excellent', 'Strong')]
  const real = session.real
  const hasPw = !real || Boolean((user as { hasPassword?: boolean }).hasPassword)
  const reset = real && Boolean((user as { canResetPassword?: boolean }).canResetPassword)
  const needCurrent = hasPw && !reset
  const min = real ? 10 : 8
  const canSave = (needCurrent ? cur : true) && nw.length >= min && nw === cf
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    if (!real) { showToast(t('Mot de passe mis à jour (démo)', 'Password updated (demo)')); setCur(''); setNw(''); setCf(''); return }
    const r = await api('/api/me/password', { password: nw, current: cur })
    if (r.ok) { Object.assign(user, { hasPassword: true, canResetPassword: false }); showToast(t('Mot de passe enregistré', 'Password saved')); setCur(''); setNw(''); setCf(''); return }
    showToast(r.status === 401 ? t('Mot de passe actuel incorrect', 'Current password is incorrect') : r.status === 429 ? t('Trop d’essais, réessayez plus tard', 'Too many attempts, try later') : t('Enregistrement impossible', 'Could not save'))
  }
  const secret = 'TWST 7Q2K M4XP R8NB'
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="surface p-6 sm:p-8">
        <h2 className="h2">{hasPw ? t('Changer le mot de passe', 'Change password') : t('Créer mon mot de passe', 'Create my password')}</h2>
        {hasPw && reset && <p className="mt-1 text-sm muted">{t('Vous êtes connecté par code SMS : choisissez un nouveau mot de passe, sans l’ancien.', 'You signed in with a text code: choose a new password, no old one needed.')}</p>}
        {!hasPw && <p className="mt-1 text-sm muted">{t('Vous vous connectez aujourd’hui par code SMS. Créez un mot de passe pour vous connecter avec votre courriel.', 'You currently sign in with a text code. Create a password to sign in with your email.')}</p>}
        <form className="mt-6 grid gap-4" onSubmit={save}>
          {needCurrent && <div><label htmlFor="cur" className="label">{t('Mot de passe actuel', 'Current password')}</label><input id="cur" type="password" autoComplete="current-password" className="input" value={cur} onChange={e => setCur(e.target.value)} /></div>}
          <div>
            <label htmlFor="nw" className="label">{t('Nouveau mot de passe', 'New password')}</label>
            <div className="relative"><input id="nw" type={show ? 'text' : 'password'} autoComplete="new-password" className="input pr-12" value={nw} onChange={e => setNw(e.target.value)} />
              <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? t('Masquer', 'Hide') : t('Afficher', 'Show')} className="absolute top-1/2 right-2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl muted">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            {nw && <div className="mt-2"><div className="grid grid-cols-4 gap-1">{[0, 1, 2, 3].map(i => <span key={i} className={`h-1.5 rounded-full ${i < s ? ['bg-twist-magenta', 'bg-twist-orange', 'bg-yellow-400', 'bg-emerald-500'][s - 1] : 'bg-plum-900/10 dark:bg-white/10'}`} />)}</div><p className="mt-1 text-xs muted">{labels[s]} · {t(`${min} caractères minimum`, `${min} characters minimum`)}</p></div>}
          </div>
          <div><label htmlFor="cf" className="label">{t('Confirmer le mot de passe', 'Confirm password')}</label><input id="cf" type="password" autoComplete="new-password" className="input" value={cf} onChange={e => setCf(e.target.value)} />
            {cf && cf !== nw && <p className="mt-1 text-xs font-semibold text-twist-magenta">{t('Les mots de passe ne correspondent pas.', 'Passwords don’t match.')}</p>}</div>
          <button className="btn-primary mt-2" disabled={!canSave}>{t('Enregistrer', 'Save')}</button>
        </form>
      </section>

      <section className="surface p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="h2">{t('Double authentification', 'Two-factor authentication')}</h2><p className="mt-1 text-sm muted">{t('Ajoutez une deuxième étape à la connexion pour mieux protéger votre compte.', 'Add a second sign-in step to better protect your account.')}</p></div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${twofa === 'on' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-plum-900/6 muted dark:bg-white/8'}`}>{twofa === 'on' ? t('Activée', 'On') : t('Désactivée', 'Off')}</span>
        </div>
        {twofa === 'off' && <button className="btn-dark mt-6" onClick={() => setTwofa('setup')}>{t('Activer', 'Turn on')}</button>}
        {twofa === 'setup' && (
          <div className="mt-6 grid gap-5">
            <ol className="grid gap-2 text-sm"><li>1. {t('Scannez le code QR avec votre application d’authentification.', 'Scan the QR code with your authenticator app.')}</li><li>2. {t('Entrez le code à 6 chiffres affiché.', 'Enter the 6-digit code shown.')}</li></ol>
            <div className="flex flex-wrap items-center gap-5">
              <FakeQr />
              <div className="min-w-0 flex-1">
                <p className="text-xs muted">{t('Ou entrez cette clé à la main', 'Or enter this key manually')}</p>
                <p className="mt-1 font-mono font-bold break-all">{secret}</p>
                <button className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-plum-600 dark:text-plum-200" onClick={async () => { try { await navigator.clipboard.writeText(secret.replace(/\s/g, '')); showToast(t('Clé copiée', 'Key copied')) } catch { showToast(t('Copie impossible ici', 'Copy not available here')) } }}><Copy size={14} />{t('Copier', 'Copy')}</button>
                <p className="mt-2 text-xs muted">{t('Notez cette clé et gardez-la en lieu sûr.', 'Write this key down and keep it safe.')}</p>
              </div>
            </div>
            <CodeInput onComplete={() => { setTwofa('on'); showToast(t('Double authentification activée (démo)', 'Two-factor turned on (demo)')) }} />
            <p className="text-center text-xs muted">{t('Le formulaire se valide dès que les 6 chiffres sont entrés.', 'The form submits as soon as all 6 digits are entered.')}</p>
          </div>
        )}
        {twofa === 'on' && <div className="mt-6 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm dark:bg-emerald-500/10"><Check className="text-emerald-600" />{t('Votre compte est protégé par la double authentification.', 'Your account is protected by two-factor authentication.')}<button className="ml-auto font-semibold underline" onClick={() => setTwofa('off')}>{t('Désactiver', 'Turn off')}</button></div>}
      </section>
    </div>
  )
}

function FakeQr() {
  const cells = useMemo(() => Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21, y = Math.floor(i / 21)
    const finder = (a: number, b: number) => x >= a && x < a + 7 && y >= b && y < b + 7
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) {
      const lx = x >= 14 ? x - 14 : x, ly = y >= 14 ? y - 14 : y
      return lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4)
    }
    return ((x * 7 + y * 13 + x * y) % 5) < 2
  }), [])
  return (
    <div className="relative rounded-2xl bg-white p-3 ring-1 ring-plum-900/10" aria-label="QR code">
      <svg viewBox="0 0 21 21" width="132" height="132" shapeRendering="crispEdges">{cells.map((c, i) => c && <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#14031b" />)}</svg>
      <QrCode size={14} className="absolute right-1 bottom-1 text-plum-400" />
    </div>
  )
}

function DevicesTab() {
  const t = useT()
  const [push, setPush] = useState(false)
  const [email, setEmail] = useState(true)
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="surface p-6 sm:p-8">
        <h2 className="h2 flex items-center gap-2"><Bell size={20} />{t('Notifications', 'Notifications')}</h2>
        <div className="mt-6 grid gap-3">
          <label className="flex items-center justify-between gap-4 rounded-2xl bg-plum-900/3 p-4 dark:bg-white/5"><span><span className="block font-semibold">{t('Notifications push', 'Push notifications')}</span><span className="text-sm muted">{t('Même quand l’app est fermée', 'Even when the app is closed')}</span></span><Toggle checked={push} onChange={setPush} label={t('Notifications push', 'Push notifications')} /></label>
          <label className="flex items-center justify-between gap-4 rounded-2xl bg-plum-900/3 p-4 dark:bg-white/5"><span><span className="block font-semibold">{t('Courriels', 'Emails')}</span><span className="text-sm muted">{t('Relevés, sécurité, nouveaux marchands', 'Statements, security, new merchants')}</span></span><Toggle checked={email} onChange={setEmail} label={t('Courriels', 'Emails')} /></label>
        </div>
      </section>
      <section className="surface p-6 sm:p-8">
        <h2 className="h2 flex items-center gap-2"><Smartphone size={20} />{t('Appareils connectés', 'Connected devices')}</h2>
        <div className="mt-6 grid place-items-center gap-3 rounded-3xl border border-dashed border-plum-900/15 p-8 text-center dark:border-white/15">
          <Monitor className="muted" />
          <p className="font-semibold">{t('Aucun appareil connecté', 'No connected devices')}</p>
          <p className="text-sm muted">{t('Installez l’app sur votre téléphone ou votre ordinateur pour la retrouver ici.', 'Install the app on your phone or computer to see it here.')}</p>
          <a href="#installer" className="btn-ghost mt-2"><Download size={16} />{t("Installer l'app", 'Install the app')}</a>
        </div>
      </section>
    </div>
  )
}

export function Install() {
  const t = useT()
  const ways = [
    { icon: Apple, title: 'iPhone et iPad', titleEn: 'iPhone & iPad', fr: ['Ouvrez app.twistcard.ca dans Safari.', 'Touchez le bouton Partager.', 'Choisissez « Sur l’écran d’accueil ».'], en: ['Open app.twistcard.ca in Safari.', 'Tap the Share button.', 'Choose “Add to Home Screen”.'] },
    { icon: Smartphone, title: 'Android', titleEn: 'Android', fr: ['Ouvrez app.twistcard.ca dans Chrome.', 'Touchez le menu ⋮.', 'Choisissez « Installer l’application ».'], en: ['Open app.twistcard.ca in Chrome.', 'Tap the ⋮ menu.', 'Choose “Install app”.'] },
    { icon: Monitor, title: 'Ordinateur', titleEn: 'Desktop', fr: ['Ouvrez app.twistcard.ca dans Chrome ou Edge.', 'Cliquez l’icône d’installation dans la barre d’adresse.', 'Confirmez « Installer ».'], en: ['Open app.twistcard.ca in Chrome or Edge.', 'Click the install icon in the address bar.', 'Confirm “Install”.'] },
  ]
  return (
    <div>
      <PageHeader eyebrow={t("Installer l'app", 'Install the app')} title={t('TWIST sur votre écran d’accueil.', 'TWIST on your home screen.')} lead={t('Un accès en un geste, en plein écran, avec les notifications.', 'One-tap access, full screen, with notifications.')} />
      <div className="grid gap-4 md:grid-cols-3">
        {ways.map(w => (
          <section key={w.title} className="surface p-6">
            <w.icon className="text-twist-orange-dark dark:text-twist-orange" />
            <h2 className="mt-4 text-lg font-bold">{t(w.title, w.titleEn)}</h2>
            <ol className="mt-3 grid gap-2 text-[15px]">{(t('fr', 'en') === 'fr' ? w.fr : w.en).map((s, i) => <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-plum-900/6 text-xs font-bold dark:bg-white/10">{i + 1}</span>{s}</li>)}</ol>
          </section>
        ))}
      </div>
    </div>
  )
}
