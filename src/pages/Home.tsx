import { ArrowLeftRight, ArrowRight, ArrowUpRight, FileText, Gift, HandCoins, KeyRound, LifeBuoy, Lock, Phone, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { money, useApp, useT } from '../app-state'
import { card, contact, merchants, openMerchant, session, user } from '../data'
import { TwistCard } from '../components/TwistCard'
import { Badge, CreditRing } from '../components/ui'
import { MerchantLogo } from './Merchants'

/** Rappel discret : le client se connecte par code SMS et n'a pas encore de mot de passe. Fermable (mémorisé). */
function PasswordReminder() {
  const t = useT()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('tw.pwReminder') === 'closed' } catch { return false } })
  if (hidden || !session.real || session.impersonation || (user as { hasPassword?: boolean }).hasPassword) return null
  const close = () => { try { localStorage.setItem('tw.pwReminder', 'closed') } catch { /* stockage indisponible */ } setHidden(true) }
  return (
    <div role="note" className="flex items-center gap-3 rounded-2xl bg-plum-900/5 py-2 pr-2 pl-4 text-sm dark:bg-white/6">
      <Lock size={16} className="shrink-0 text-plum-700 dark:text-twist-orange" />
      <p className="flex-1">{t('Créez un mot de passe pour vous connecter avec votre courriel.', 'Create a password to sign in with your email.')}</p>
      <a href="#securite" className="inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 font-semibold underline">{t('Créer', 'Create')}</a>
      <button onClick={close} aria-label={t('Fermer le rappel', 'Dismiss reminder')} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl muted hover:bg-plum-900/5"><X size={16} /></button>
    </div>
  )
}

export function Home() {
  const t = useT()
  const { lang } = useApp()
  const hour = new Date().getHours()
  const hello = hour < 12 ? t('Bonjour', 'Good morning') : hour < 18 ? t('Bon après-midi', 'Good afternoon') : t('Bonsoir', 'Good evening')
  const used = card.limit - card.available

  const actions = [
    { href: '#twist-code', icon: KeyRound, fr: 'Mon TWIST CODE', en: 'My TWIST CODE' },
    { href: '#avance-de-fonds', icon: HandCoins, fr: 'Avance de fonds', en: 'Cash advance' },
    { href: '#transfert-de-solde', icon: ArrowLeftRight, fr: 'Transfert de solde', en: 'Balance transfer' },
    { href: '#documents', icon: FileText, fr: 'Relevés', en: 'Statements' },
  ]

  return (
    <div className="grid gap-6">
      <div>
        <p className="eyebrow">{hello}, {user.firstName}</p>
        <h1 className="h1 mt-1">{t('Votre carte TWIST, en un coup d’œil.', 'Your TWIST card at a glance.')}</h1>
      </div>
      <PasswordReminder />

      {/* Bloc héros : carte + crédit */}
      <section className="surface grid gap-8 overflow-hidden p-5 sm:p-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center">
        <div className="mx-auto w-full max-w-[420px]"><TwistCard /></div>
        <div className="grid gap-6">
          <div className="flex items-center gap-6">
            <CreditRing available={card.available} limit={card.limit} label={money(card.available, lang)} sub={t('disponible', 'available')} />
            <dl className="grid gap-3 text-sm">
              <div><dt className="muted">{t('Limite autorisée', 'Credit limit')}</dt><dd className="text-lg font-bold tabular-nums">{money(card.limit, lang)}</dd></div>
              <div><dt className="muted">{t('Utilisé', 'Used')}</dt><dd className="text-lg font-bold tabular-nums">{money(used, lang)}</dd></div>
            </dl>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="orange"><Sparkles size={12} />{t(`Achats ${card.purchasePromo} % (promo)`, `Purchases ${card.purchasePromo}% (promo)`)}</Badge>
            <Badge tone="plum">{t(`Avances ${card.advancePromo.toString().replace('.', ',')} % (promo)`, `Advances ${card.advancePromo}% (promo)`)}</Badge>
          </div>
          <a href="#carte" className="btn-dark w-fit">{t('Détails de ma carte', 'Card details')}<ArrowRight size={18} /></a>
        </div>
      </section>

      {/* Actions rapides */}
      <section aria-label={t('Actions rapides', 'Quick actions')} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {actions.map(a => (
          <a key={a.href} href={a.href} className="surface group flex min-h-28 flex-col justify-between p-4 transition hover:-translate-y-0.5">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-twist-orange/12 text-twist-orange-dark dark:text-twist-orange"><a.icon size={20} /></span>
            <span className="flex items-center justify-between font-semibold">{t(a.fr, a.en)}<ArrowUpRight size={16} className="opacity-40 transition group-hover:opacity-100" /></span>
          </a>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Marchands */}
        <section className="surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="h2">{t('Où utiliser ma carte', 'Where to use my card')}</h2>
            <a href="#marchands" className="text-sm font-semibold text-plum-600 dark:text-plum-200">{t(`Voir les ${merchants.length}`, `See all ${merchants.length}`)}</a>
          </div>
          <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
            {merchants.slice(0, 8).map(m => (
              <a key={m.id} href="#marchands" onClick={e => { e.preventDefault(); openMerchant(m.id) }}
                className="w-40 shrink-0 snap-start rounded-3xl bg-plum-900/3 p-3 transition hover:bg-plum-900/6 dark:bg-white/4">
                <MerchantLogo m={m} className="h-20" />
                <p className="mt-3 truncate text-sm font-semibold">{m.name}</p>
                <p className="truncate text-xs muted">{m.domain}</p>
              </a>
            ))}
          </div>
        </section>

        {/* Récompenses */}
        <section className="surface relative overflow-hidden bg-plum-800 p-6 text-white dark:bg-plum-800">
          <Gift className="absolute -right-6 -bottom-6 h-40 w-40 text-white/6" />
          <p className="text-sm font-semibold text-twist-orange">{t('Programme Récompenses', 'Rewards program')}</p>
          <h2 className="mt-2 text-2xl font-bold leading-tight">{t('Vos récompenses s’activent après votre premier achat.', 'Your rewards start after your first purchase.')}</h2>
          <p className="mt-3 text-sm text-white/70">{t('Mise à jour à chaque fin de mois, au moins 30 jours après le premier achat.', 'Updated at the end of each month, at least 30 days after the first purchase.')}</p>
          <a href="#recompenses" className="btn mt-5 bg-white text-plum-900 hover:bg-plum-100">{t('Voir mes avantages', 'See my benefits')}<ArrowRight size={18} /></a>
        </section>
      </div>

      {/* Support */}
      <section className="surface flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-plum-100 text-plum-700 dark:bg-white/8 dark:text-plum-100"><LifeBuoy /></span>
        <div className="flex-1">
          <p className="font-semibold">{t('Envie de parler à un agent?', 'Want to talk to an agent?')}</p>
          <p className="text-sm muted">{contact.phone}<br className="sm:hidden" /><span className="hidden sm:inline"> · </span>{contact.email}</p>
        </div>
        <a href={contact.phoneHref} className="btn-ghost"><Phone size={18} />{t('Appeler', 'Call')}</a>
      </section>
    </div>
  )
}
