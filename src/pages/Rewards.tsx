import { BadgeCheck, Banknote, Car, Check, ExternalLink, HandCoins, Plane, Sparkles, type LucideIcon } from 'lucide-react'
import { useT } from '../app-state'
import { contact, user } from '../data'
import { PageHeader } from '../components/ui'

const perks: { icon: LucideIcon; tone: string; fr: [string, string]; en: [string, string] }[] = [
  { icon: Banknote, tone: 'from-twist-orange to-[#ffb547]', fr: ['Remise en argent', 'Recevez un pourcentage de vos achats en ligne. Chaque achat compte.'], en: ['Cash back', 'Get a percentage of your online purchases back. Every purchase counts.'] },
  { icon: Sparkles, tone: 'from-twist-magenta to-[#ff5aa5]', fr: ['Points fidélité', 'Cumulez des points et échangez-les contre des récompenses et des privilèges exclusifs.'], en: ['Loyalty points', 'Collect points and redeem them for rewards and exclusive perks.'] },
  { icon: Plane, tone: 'from-[#d63384] to-plum-500', fr: ['Avantage voyage', 'Voyagez l’esprit tranquille grâce à des privilèges pensés pour vos déplacements.'], en: ['Travel perks', 'Travel with peace of mind thanks to perks designed for your trips.'] },
  { icon: Car, tone: 'from-plum-500 to-plum-700', fr: ['Assistance routière', 'Une aide rapide en cas de pépin sur la route.'], en: ['Roadside assistance', 'Fast help if something goes wrong on the road.'] },
  { icon: HandCoins, tone: 'from-[#f06d2f] to-twist-magenta', fr: ['Avance de fonds', 'Accédez à votre argent quand vous en avez réellement besoin.'], en: ['Cash advance', 'Access your money when you really need it.'] },
  { icon: BadgeCheck, tone: 'from-emerald-500 to-teal-600', fr: ['Sans enquête de crédit', 'Aucune vérification de votre dossier : obtenez votre carte sans stress ni jugement.'], en: ['No credit check', 'No credit file check: get your card with no stress and no judgment.'] },
]

export function Rewards() {
  const t = useT()
  const steps = [
    { done: true, fr: 'Carte activée', en: 'Card activated' },
    { done: false, current: true, fr: 'Premier achat', en: 'First purchase' },
    { done: false, fr: '30 jours après le premier achat', en: '30 days after first purchase' },
    { done: false, fr: 'Récompenses mises à jour chaque fin de mois', en: 'Rewards updated each month-end' },
  ]
  return (
    <div>
      <PageHeader eyebrow={t('Programme Récompenses', 'Rewards program')} title={t(`Bravo ${user.firstName}, votre carte vous récompense.`, `Nice, ${user.firstName}: your card rewards you.`)} />

      <section className="surface overflow-hidden p-5 sm:p-8">
        <h2 className="h2">{t('Aperçu de vos récompenses', 'Your rewards overview')}</h2>
        <p className="mt-2 max-w-2xl muted">{t('Votre compte est mis à jour à chaque fin de mois, au moins 30 jours après votre premier achat. Chaque section s’ouvrira dès que vos informations seront disponibles.', 'Your account is updated at the end of each month, at least 30 days after your first purchase. Each section opens as soon as your information is available.')}</p>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {steps.map((s, i) => (
            <li key={i} className="relative flex gap-3 md:flex-col">
              {i < steps.length - 1 && <span className="absolute top-10 left-5 h-[calc(100%-16px)] w-0.5 bg-plum-900/10 md:top-5 md:left-12 md:h-0.5 md:w-[calc(100%-40px)] dark:bg-white/10" />}
              <span className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full font-bold ${s.done ? 'bg-emerald-500 text-white' : s.current ? 'bg-twist-orange text-plum-950 ring-4 ring-twist-orange/25' : 'bg-plum-900/8 text-plum-900/50 dark:bg-white/10 dark:text-white/50'}`}>
                {s.done ? <Check size={18} /> : i + 1}
              </span>
              <span className="pt-2 text-sm font-semibold md:pt-0">{t(s.fr, s.en)}{s.current && <span className="mt-1 block text-xs font-normal muted">{t('Prochaine étape', 'Next step')}</span>}</span>
            </li>
          ))}
        </ol>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[t('Remises cumulées', 'Cash back earned'), t('Points', 'Points'), t('Dernière mise à jour', 'Last update')].map(l => (
            <div key={l} className="rounded-3xl border border-dashed border-plum-900/15 p-5 dark:border-white/15">
              <p className="text-sm muted">{l}</p><p className="mt-1 text-2xl font-extrabold muted">—</p>
              <p className="mt-1 text-xs muted">{t('Disponible après votre premier achat', 'Available after your first purchase')}</p>
            </div>
          ))}
        </div>
      </section>

      <h2 className="h2 mt-10 mb-4">{t('Les avantages de votre carte', 'Your card benefits')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {perks.map(p => (
          <article key={p.fr[0]} className="surface p-6">
            <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${p.tone}`}><p.icon size={26} /></span>
            <h3 className="mt-5 text-lg font-bold">{t(p.fr[0], p.en[0])}</h3>
            <p className="mt-1.5 text-[15px] muted">{t(p.fr[1], p.en[1])}</p>
          </article>
        ))}
      </div>

      <a href={contact.terms} target="_blank" rel="noreferrer" className="surface mt-6 flex items-center justify-between gap-4 p-5 font-semibold transition hover:-translate-y-0.5">
        {t('Besoin de plus de détails? Consultez nos modalités.', 'Need more details? Read our terms.')}<ExternalLink size={18} />
      </a>
    </div>
  )
}
