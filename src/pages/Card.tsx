import { ArrowRight, Copy, Eye, EyeOff, Gift, KeyRound, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { money, useApp, useT } from '../app-state'
import { card, contact, currentTwistCode, user } from '../data'
import { TwistCard } from '../components/TwistCard'
import { TwistCodeFlow } from '../components/TwistCodeFlow'
import { Badge, InfoPop, Modal, PageHeader } from '../components/ui'

function pct(n: number, lang: string) { return new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { maximumFractionDigits: 2 }).format(n) + (lang === 'fr' ? ' %' : '%') }

export function CardPage() {
  const t = useT()
  const { lang, twistCodeUnlockedUntil, showToast } = useApp()
  const [now, setNow] = useState(Date.now())
  const [verify, setVerify] = useState(false)
  const [reveal, setReveal] = useState(false)
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const unlocked = twistCodeUnlockedUntil > now
  useEffect(() => { if (!unlocked) setReveal(false) }, [unlocked])
  const used = card.limit - card.available

  const copy = async (v: string, what: string) => {
    try { await navigator.clipboard.writeText(v.replace(/\s/g, '')); showToast(t(`${what} copié`, `${what} copied`)) } catch { showToast(t('Copie impossible ici', 'Copy not available here')) }
  }

  return (
    <div>
      <PageHeader eyebrow={card.product} title={user.firstName ? t(`Tout sur votre carte TWIST, ${user.firstName}!`, `Everything about your TWIST card, ${user.firstName}!`) : t('Tout sur votre carte TWIST', 'Everything about your TWIST card')} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="surface flex flex-col justify-center p-5 sm:p-8">
          <TwistCard revealed={reveal} twistCode={unlocked ? currentTwistCode() : null} className="mx-auto max-w-[440px]" />
          <p className="mt-2 text-center text-lg font-bold">{card.product}</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button className="btn-ghost" onClick={() => unlocked ? setReveal(r => !r) : setVerify(true)}>
              {reveal ? <EyeOff size={18} /> : <Eye size={18} />}{reveal ? t('Masquer le numéro', 'Hide number') : t('Afficher le numéro', 'Show number')}
            </button>
            <a href="#twist-code" className="btn-primary"><KeyRound size={18} />TWIST CODE</a>
          </div>
        </section>

        <section className="surface p-5 sm:p-8">
          <h2 className="h2 mb-4">{t('Information sur votre carte', 'Card information')}</h2>
          <dl className="divide-y divide-plum-900/8 dark:divide-white/8">
            <Row label={t('Numéro', 'Number')}>
              <span className="font-mono tabular-nums">{reveal ? card.numberFull : card.numberMasked}</span>
              {reveal && <IconBtn label={t('Copier le numéro', 'Copy number')} onClick={() => copy(card.numberFull, t('Numéro', 'Number'))}><Copy size={16} /></IconBtn>}
              {!unlocked && <IconBtn label={t('Déverrouiller', 'Unlock')} onClick={() => setVerify(true)}><Lock size={16} /></IconBtn>}
            </Row>
            <Row label={t('Expiration', 'Expiry')}><span className="font-mono">{card.expiry}</span></Row>
            <Row label={t('Nom relié à la carte', 'Name on card')}>{card.holder}</Row>
            <Row label={t('Limite autorisée', 'Credit limit')}><span className="tabular-nums">{money(card.limit, lang)}</span></Row>
          </dl>

          <h3 className="mt-8 mb-3 font-bold">{t('Taux d’intérêt', 'Interest rates')}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Rate label={t('Achats', 'Purchases')} rate={pct(card.purchaseRate, lang)} promo={pct(card.purchasePromo, lang)} />
            <Rate label={t('Avances de fonds', 'Cash advances')} rate={pct(card.advanceRate, lang)} promo={pct(card.advancePromo, lang)} />
          </div>
        </section>
      </div>

      <section className="surface mt-6 grid gap-6 p-5 sm:p-8 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-center">
        <div>
          <div className="flex items-center gap-1">
            <h2 className="h2">{t('Crédit disponible', 'Available credit')}</h2>
            <InfoPop>{t('Le crédit affiché peut différer du crédit réellement disponible : les paiements et transactions peuvent prendre jusqu’à 72 h ouvrables à être traités.', 'Balance and limit are updated daily, but payments and transactions can take up to 72 business hours to process, so the figures may be temporarily inaccurate.')}</InfoPop>
          </div>
          <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight">{money(card.available, lang)}</p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-plum-900/8 dark:bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={card.limit} aria-valuenow={card.available} aria-label={t('Crédit disponible', 'Available credit')}>
            <div className="h-full rounded-full bg-gradient-to-r from-twist-orange to-twist-magenta" style={{ width: `${(card.available / card.limit) * 100}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-sm muted"><span>{t('Utilisé', 'Used')} {money(used, lang)}</span><span>{t('Limite', 'Limit')} {money(card.limit, lang)}</span></div>
          {card.reserved > 0 && <p className="mt-3 rounded-2xl bg-twist-orange/10 p-3 text-sm">{t(`${money(card.reserved, lang)} réservés pour des achats en attente d’approbation ou pas encore appliqués à ton crédit. Disponible pour de nouveaux achats : `, `${money(card.reserved, lang)} held for purchases awaiting approval or not yet applied to your credit. Available for new purchases: `)}<span className="font-bold tabular-nums">{money(card.availableAfterReserve, lang)}</span></p>}
        </div>
        <a href="#recompenses" className="flex items-center gap-4 rounded-3xl bg-plum-50 p-5 transition hover:bg-plum-100 dark:bg-white/6 dark:hover:bg-white/10">
          <Gift className="shrink-0 text-twist-orange-dark dark:text-twist-orange" />
          <span className="flex-1"><span className="block font-semibold">{t('Programme fidélité', 'Loyalty program')}</span><span className="text-sm muted">{t('Remises, points, voyage, assistance routière', 'Cash back, points, travel, roadside')}</span></span>
          <ArrowRight size={18} />
        </a>
      </section>

      <p className="mt-6 text-center text-sm muted">{t('Une question sur votre carte? ', 'A question about your card? ')}<a className="font-semibold underline" href={contact.phoneHref}>{contact.phone}</a> · <a className="font-semibold underline" href={`mailto:${contact.email}`}>{contact.email}</a></p>

      <Modal open={verify} onClose={() => setVerify(false)} title={t('Vérification de sécurité', 'Security check')}>
        <TwistCodeFlow onUnlocked={() => { setReveal(true); setTimeout(() => setVerify(false), 1200) }} />
      </Modal>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex min-h-14 items-center justify-between gap-3 py-2"><dt className="text-sm muted">{label}</dt><dd className="flex items-center gap-1 text-right font-semibold">{children}</dd></div>
}
function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button aria-label={label} title={label} onClick={onClick} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-plum-900/5 dark:hover:bg-white/8">{children}</button>
}
function Rate({ label, rate, promo }: { label: string; rate: string; promo: string }) {
  const t = useT()
  return (
    <div className="rounded-3xl bg-plum-900/3 p-4 dark:bg-white/5">
      <p className="text-sm muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{promo}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><Badge tone="orange">{t('Période promo', 'Promo period')}</Badge><span className="muted">{t('Taux régulier ', 'Regular rate ')}{rate}</span></div>
    </div>
  )
}

export function TwistCodePage() {
  const t = useT()
  const { twistCodeUnlockedUntil } = useApp()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const unlocked = twistCodeUnlockedUntil > now
  return (
    <div>
      <PageHeader eyebrow={card.product} title={t('Découvrez votre TWIST CODE', 'Get your TWIST CODE')} lead={t('Le code de sécurité de votre carte, protégé par une vérification SMS.', 'Your card’s security code, protected by SMS verification.')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface p-5 sm:p-8">
          <TwistCard twistCode={unlocked ? currentTwistCode() : null} className="mx-auto max-w-[440px]" />
          <a href="#carte" className="btn-ghost mt-6 w-full">{t('Voir les détails de ma carte', 'See my card details')}</a>
        </section>
        <section className="surface p-5 sm:p-8"><TwistCodeFlow /></section>
      </div>
    </div>
  )
}
