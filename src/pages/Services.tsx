import { ArrowLeftRight, Calculator, Check, Clock, ExternalLink, FileText, HandCoins, Info, Layers, MessageCircle, Phone, Mail, Percent, ShieldCheck, TrendingDown, Zap, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { money, useApp, useT } from '../app-state'
import { card, contact } from '../data'
import { PageHeader } from '../components/ui'

function Hero({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <section className="surface relative overflow-hidden bg-plum-800 p-6 text-white sm:p-10 dark:bg-plum-800">
      <Icon className="absolute -right-8 -bottom-10 h-56 w-56 text-white/6" />
      <div className="relative max-w-2xl">{children}</div>
    </section>
  )
}

function Points({ title, items, icon: Icon, tone }: { title: string; items: string[]; icon: LucideIcon; tone: 'good' | 'warn' }) {
  return (
    <section className="surface p-6">
      <h2 className="h2 mb-4">{title}</h2>
      <ul className="grid gap-3">
        {items.map(i => (
          <li key={i} className="flex gap-3">
            <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${tone === 'good' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-twist-orange/15 text-twist-orange-dark dark:text-twist-orange'}`}><Icon size={15} /></span>
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Steps({ title, steps }: { title: string; steps: ReactNode[] }) {
  return (
    <section className="surface p-6 sm:p-8">
      <h2 className="h2 mb-6">{title}</h2>
      <ol className="grid gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-4 md:flex-col">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-twist-orange text-lg font-extrabold text-plum-950">{i + 1}</span>
            <div className="text-[15px] leading-relaxed">{s}</div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function CallCta() {
  const t = useT()
  return (
    <section className="surface flex flex-wrap items-center gap-4 p-6">
      <div className="flex-1"><p className="font-semibold">{t('Prêt à finaliser? Un agent s’en occupe avec vous.', 'Ready to finalize? An agent will handle it with you.')}</p><p className="text-sm muted">{contact.phone}</p></div>
      <a href={contact.phoneHref} className="btn-primary"><Phone size={18} />{t('Appeler', 'Call')} {contact.phone}</a>
      <a href={contact.terms} target="_blank" rel="noreferrer" className="btn-ghost">{t('Modalités', 'Terms')}<ExternalLink size={16} /></a>
    </section>
  )
}

export function CashAdvance() {
  const t = useT()
  const { lang } = useApp()
  const [amount, setAmount] = useState(Math.min(300, Math.floor(card.available)))
  const [days, setDays] = useState(30)
  const est = (rate: number) => amount * rate / 100 / 365 * days
  return (
    <div className="grid gap-6">
      <PageHeader eyebrow={t('Avance de fonds', 'Cash advance')} title={t('De l’argent rapidement, quand vous en avez besoin.', 'Money fast, when you need it.')} />
      <Hero icon={HandCoins}>
        <h2 className="text-2xl font-bold">{t('Qu’est-ce qu’une avance de fonds?', 'What is a cash advance?')}</h2>
        <p className="mt-3 text-white/80">{t('Une somme d’argent que vous obtenez rapidement grâce à votre carte virtuelle. Offerte sur la majorité de nos cartes, elle vous permet d’emprunter des fonds et d’y accéder immédiatement, pour un retrait ou une dépense urgente.', 'Money you can get quickly with your virtual card. Available on most of our cards, it lets you borrow funds and access them right away, for a withdrawal or an urgent expense.')}</p>
      </Hero>

      <div className="grid gap-6 md:grid-cols-2">
        <Points tone="good" icon={Check} title={t('Avantages', 'Benefits')} items={[t('Accès à vos fonds en quelques minutes', 'Access to your funds within minutes'), t('Simple et pratique', 'Simple and convenient'), t('Déjà activée avec votre carte, aucune démarche de plus', 'Already active on your card, nothing else to do')]} />
        <Points tone="warn" icon={Info} title={t('À savoir', 'Good to know')} items={[t('Les avances de fonds ne donnent pas droit aux récompenses.', 'Cash advances don’t earn rewards.'), t('Le taux d’intérêt est généralement plus élevé que celui des achats.', 'The interest rate is usually higher than for purchases.')]} />
      </div>

      {/* Estimateur */}
      <section className="surface grid gap-8 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <h2 className="h2 flex items-center gap-2"><Calculator size={20} />{t('Estimer le coût', 'Estimate the cost')}</h2>
          <label className="mt-6 block">
            <span className="flex justify-between text-sm font-semibold"><span>{t('Montant', 'Amount')}</span><span className="tabular-nums">{money(amount, lang)}</span></span>
            <input type="range" min={50} max={Math.max(50, Math.floor(card.available))} step={10} value={amount} onChange={e => setAmount(+e.target.value)} className="mt-3 w-full accent-[#f48d1c]" />
            <span className="flex justify-between text-xs muted"><span>{money(50, lang)}</span><span>{t('Disponible ', 'Available ')}{money(card.available, lang)}</span></span>
          </label>
          <fieldset className="mt-6">
            <legend className="text-sm font-semibold">{t('Remboursé après', 'Repaid after')}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {[15, 30, 60, 90].map(d => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${days === d ? 'bg-plum-800 text-white dark:bg-white dark:text-plum-900' : 'bg-plum-900/5 dark:bg-white/8'}`}>{d} {t('jours', 'days')}</button>)}
            </div>
          </fieldset>
        </div>
        <div className="grid content-center gap-3 rounded-3xl bg-plum-50 p-6 dark:bg-white/5">
          <p className="text-sm muted">{t('Intérêts estimés au taux promotionnel', 'Estimated interest at promo rate')} ({card.advancePromo.toString().replace('.', lang === 'fr' ? ',' : '.')} %)</p>
          <p className="text-[clamp(32px,5vw,48px)] leading-none font-extrabold tabular-nums">{money(est(card.advancePromo), lang)}</p>
          <p className="text-sm muted">{t('Au taux régulier', 'At regular rate')} ({card.advanceRate.toString().replace('.', lang === 'fr' ? ',' : '.')} %) : <strong className="tabular-nums">{money(est(card.advanceRate), lang)}</strong></p>
          <p className="mt-2 text-xs muted">{t('Estimation indicative (intérêt simple), sans les frais éventuels. Les modalités de votre contrat s’appliquent.', 'Indicative estimate (simple interest), excluding any fees. Your agreement’s terms apply.')}</p>
        </div>
      </section>

      <Steps title={t('Comment obtenir une avance de fonds', 'How to get a cash advance')} steps={[
        <>{t('Vérifiez que votre crédit disponible couvre l’avance souhaitée. ', 'Check that your available credit covers the advance. ')}<strong className="tabular-nums">{money(card.available, lang)}</strong> {t('disponibles.', 'available.')}</>,
        <>{t('Assurez-vous de respecter les conditions d’utilisation de l’option « avance de fonds ».', 'Make sure you meet the terms of use for the cash advance option.')}</>,
        <>{t('Appelez-nous au ', 'Call us at ')}<a className="font-semibold underline" href={contact.phoneHref}>{contact.phone}</a>{t(' pour finaliser l’envoi des fonds.', ' to finalize the transfer of funds.')}</>,
      ]} />
      <CallCta />
    </div>
  )
}

export function BalanceTransfer() {
  const t = useT()
  const [check, setCheck] = useState<boolean[]>([false, false, false])
  const items = [
    t('J’ai vérifié le taux et la période promotionnelle offerts pour le transfert.', 'I checked the rate and promo period offered for the transfer.'),
    t('Mon crédit disponible couvre le montant à transférer et je respecte les conditions.', 'My available credit covers the amount and I meet the conditions.'),
    t('J’ai sous la main les informations de l’autre carte ou du compte à transférer.', 'I have the details of the other card or account to transfer.'),
  ]
  const ready = check.every(Boolean)
  return (
    <div className="grid gap-6">
      <PageHeader eyebrow={t('Transfert de solde', 'Balance transfer')} title={t('Regroupez vos dettes, économisez sur les intérêts.', 'Consolidate your debt, save on interest.')} />
      <Hero icon={ArrowLeftRight}>
        <h2 className="text-2xl font-bold">{t('Qu’est-ce qu’un transfert de solde?', 'What is a balance transfer?')}</h2>
        <p className="mt-3 text-white/80">{t('Vous déplacez le montant dû sur une ou plusieurs cartes de crédit ou prêts vers votre carte TWIST. Vous profitez souvent d’un taux plus avantageux et d’un seul paiement à gérer.', 'You move what you owe on one or more credit cards or loans to your TWIST card. You often get a better rate and only one payment to manage.')}</p>
      </Hero>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: TrendingDown, fr: ['Moins d’intérêts', 'Réduisez vos frais d’intérêt et remboursez plus vite.'], en: ['Less interest', 'Cut your interest costs and pay off faster.'] },
          { icon: Layers, fr: ['Un seul paiement', 'Regroupez plusieurs dettes en un paiement mensuel.'], en: ['One payment', 'Combine several debts into one monthly payment.'] },
          { icon: ShieldCheck, fr: ['Plus de contrôle', 'Centralisez vos soldes et gérez mieux vos finances.'], en: ['More control', 'Centralize your balances and manage your money better.'] },
        ].map(b => (
          <article key={b.fr[0]} className="surface p-6"><b.icon className="text-twist-orange-dark dark:text-twist-orange" /><h3 className="mt-4 font-bold">{t(b.fr[0], b.en[0])}</h3><p className="mt-1 muted">{t(b.fr[1], b.en[1])}</p></article>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[{ icon: Percent, fr: 'Taux promotionnels compétitifs', en: 'Competitive promo rates' }, { icon: Zap, fr: 'Paiements simplifiés', en: 'Simpler payments' }, { icon: Clock, fr: 'Meilleur contrôle sur vos dettes', en: 'Better control of your debt' }].map(a => (
          <div key={a.fr} className="flex items-center gap-3 rounded-3xl bg-plum-900/3 p-4 font-semibold dark:bg-white/5"><a.icon size={18} className="text-plum-600 dark:text-plum-200" />{t(a.fr, a.en)}</div>
        ))}
      </div>
      <section className="surface p-6 sm:p-8">
        <h2 className="h2">{t('Préparez votre demande', 'Get your request ready')}</h2>
        <p className="mt-1 muted">{t('Cochez chaque point, puis appelez-nous pour confirmer le transfert.', 'Tick each item, then call us to confirm the transfer.')}</p>
        <ul className="mt-6 grid gap-3">
          {items.map((it, i) => (
            <li key={i}>
              <label className={`flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl p-4 transition ${check[i] ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'bg-plum-900/3 dark:bg-white/5'}`}>
                <input type="checkbox" checked={check[i]} onChange={() => setCheck(c => c.map((v, k) => k === i ? !v : v))} className="h-5 w-5 accent-[#f48d1c]" />
                <span className="flex-1">{it}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a href={contact.phoneHref} className={ready ? 'btn-primary' : 'btn-ghost'}><Phone size={18} />{t('Confirmer par téléphone', 'Confirm by phone')} · {contact.phone}</a>
          <span className="text-sm muted">{ready ? t('Tout est prêt.', 'You’re all set.') : t(`${check.filter(Boolean).length} sur 3`, `${check.filter(Boolean).length} of 3`)}</span>
        </div>
      </section>
      <CallCta />
    </div>
  )
}

export function Documents() {
  const t = useT()
  return (
    <div className="grid gap-6">
      <PageHeader eyebrow={t('Documents et relevés', 'Documents & statements')} title={t('Vos relevés, dans votre portail client.', 'Your statements, in your client portal.')}
        lead={t('Vos relevés mensuels et documents de compte sont hébergés de façon sécurisée chez notre partenaire Neocapital.', 'Your monthly statements and account documents are hosted securely by our partner Neocapital.')} />
      <section className="surface grid gap-6 p-6 sm:p-10 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
        <div className="relative mx-auto h-40 w-32">
          {[2, 1, 0].map(i => <div key={i} className="absolute inset-0 rounded-2xl bg-white shadow-lg ring-1 ring-plum-900/8 dark:bg-plum-800" style={{ transform: `translate(${i * 10}px, ${i * -10}px) rotate(${i * 4}deg)` }}><div className="m-4 grid gap-2">{[80, 60, 70, 40].map((w, k) => <span key={k} className="h-2 rounded bg-plum-900/10 dark:bg-white/15" style={{ width: `${w}%` }} />)}</div></div>)}
          <FileText className="absolute right-3 bottom-3 text-twist-orange" />
        </div>
        <div>
          <ul className="grid gap-2 text-[15px]">
            {[t('Relevés mensuels', 'Monthly statements'), t('Contrat et modalités de votre carte', 'Card agreement and terms'), t('Historique de paiements', 'Payment history')].map(x => <li key={x} className="flex items-center gap-2"><Check size={16} className="text-emerald-600" />{x}</li>)}
          </ul>
          <a href={contact.statements} target="_blank" rel="noreferrer" className="btn-primary mt-6">{t('Ouvrir mes relevés', 'Open my statements')}<ExternalLink size={16} /></a>
          <p className="mt-3 text-xs muted">{t('S’ouvre dans un nouvel onglet (clients.neocapital.ca). Une connexion séparée peut être demandée.', 'Opens in a new tab (clients.neocapital.ca). A separate sign-in may be required.')}</p>
        </div>
      </section>
    </div>
  )
}

export function Support() {
  const t = useT()
  const { showToast } = useApp()
  const topics = [
    { href: '#twist-code', fr: 'Je ne reçois pas mon code SMS', en: 'I don’t get my SMS code' },
    { href: '#carte', fr: 'Mon crédit disponible semble inexact', en: 'My available credit looks wrong' },
    { href: '#avance-de-fonds', fr: 'Obtenir une avance de fonds', en: 'Get a cash advance' },
    { href: '#transfert-de-solde', fr: 'Faire un transfert de solde', en: 'Make a balance transfer' },
    { href: '#documents', fr: 'Trouver mes relevés', en: 'Find my statements' },
    { href: '#securite', fr: 'Changer mon mot de passe', en: 'Change my password' },
  ]
  return (
    <div className="grid gap-6">
      <PageHeader eyebrow={t('Aide et contact', 'Help & contact')} title={t('On est là pour vous.', 'We’re here for you.')} />
      <div className="grid gap-4 md:grid-cols-3">
        <a href={contact.phoneHref} className="surface p-6 transition hover:-translate-y-0.5"><Phone className="text-twist-orange-dark dark:text-twist-orange" /><h2 className="mt-4 font-bold">{t('Téléphone', 'Phone')}</h2><p className="mt-1 text-lg font-semibold tabular-nums">{contact.phone}</p></a>
        <a href={`mailto:${contact.email}`} className="surface p-6 transition hover:-translate-y-0.5"><Mail className="text-twist-orange-dark dark:text-twist-orange" /><h2 className="mt-4 font-bold">{t('Courriel', 'Email')}</h2><p className="mt-1 text-lg font-semibold">{contact.email}</p></a>
        <button onClick={() => showToast(t('Le clavardage sera branché à votre outil actuel.', 'Chat will connect to your current tool.'))} className="surface p-6 text-left transition hover:-translate-y-0.5"><MessageCircle className="text-twist-orange-dark dark:text-twist-orange" /><h2 className="mt-4 font-bold">{t('Clavardage en direct', 'Live chat')}</h2><p className="mt-1 muted">{t('Réponse rapide pendant les heures d’ouverture', 'Quick answers during business hours')}</p></button>
      </div>
      <section className="surface p-6 sm:p-8">
        <h2 className="h2 mb-4">{t('Sujets fréquents', 'Common topics')}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {topics.map(x => <a key={x.href + x.fr} href={x.href} className="flex min-h-14 items-center justify-between rounded-2xl bg-plum-900/3 px-4 font-medium hover:bg-plum-900/6 dark:bg-white/5 dark:hover:bg-white/8">{t(x.fr, x.en)}<span aria-hidden>→</span></a>)}
        </div>
        <a href={contact.faq} target="_blank" rel="noreferrer" className="btn-dark mt-6">{t('Voir toute la FAQ', 'See the full FAQ')}<ExternalLink size={16} /></a>
      </section>
    </div>
  )
}
