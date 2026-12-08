import { motion } from 'framer-motion'
import { Check, CreditCard, ExternalLink, Gift, Search, Undo2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useT } from '../app-state'
import { categories, contact, merchants, takePendingMerchant, type Category, type Merchant } from '../data'
import { Badge, Modal, PageHeader } from '../components/ui'
import { WMark } from '../components/Logo'

export function MerchantLogo({ m, className = '' }: { m: Merchant; className?: string }) {
  if (m.logo) return (
    <div className={`relative grid place-items-center rounded-2xl bg-white ring-1 ring-black/5 ${className}`}>
      <div role="img" aria-label={m.name} className="w-[78%] max-w-[300px] [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: m.logo }} />
      {m.twistShop && <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-plum-800 py-0.5 pr-2 pl-1 text-[10px] font-bold text-white"><WMark size={14} />TWIST</span>}
    </div>
  )
  if (m.logoUrl) return (
    <div className={`grid place-items-center rounded-2xl bg-white ring-1 ring-black/5 ${className}`}>
      <img src={m.logoUrl} alt={m.name} loading="lazy" className="max-h-[70%] w-[70%] object-contain" />
    </div>
  )
  const words = m.name.replace('&', '').split(/\s+/).filter(Boolean)
  return (
    <div className={`grid place-items-center rounded-2xl ring-1 ring-black/5 ${className}`} style={{ background: m.color, color: m.ink }}>
      <span className="px-3 text-center text-lg leading-tight font-extrabold tracking-tight">{words.length > 2 ? words.slice(0, 2).join(' ') : m.name}</span>
    </div>
  )
}

export function Merchants() {
  const t = useT()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | 'all' | 'twist'>('all')
  const [onlyPay, setOnlyPay] = useState(false)
  const [open, setOpen] = useState<Merchant | null>(null)

  useEffect(() => {
    const id = takePendingMerchant()
    if (id) setOpen(merchants.find(m => m.id === id) ?? null)
    const on = (e: Event) => setOpen(merchants.find(m => m.id === (e as CustomEvent).detail) ?? null)
    addEventListener('tw:merchant', on)
    return () => removeEventListener('tw:merchant', on)
  }, [])

  const list = useMemo(() => {
    const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    return merchants.filter(m => (cat === 'all' || (cat === 'twist' ? !!m.twistShop : m.category === cat)) && (!onlyPay || m.payment) && (!q || n(m.name + m.domain + m.short.fr + m.short.en + m.description).includes(n(q))))
  }, [q, cat, onlyPay])

  const reset = () => { setQ(''); setCat('all'); setOnlyPay(false) }

  return (
    <div>
      <PageHeader eyebrow={t('Marchands TWIST', 'TWIST merchants')} title={t('Une carte déjà acceptée, un réseau qui grandit.', 'A card already accepted, a growing network.')}
        lead={t('Nous concluons des partenariats avec des détaillants locaux et nationaux pour que vous puissiez utiliser votre carte là où vous magasinez le plus.', 'We partner with local and national retailers so you can use your card where you shop most.')} />

      <div className="sticky top-16 z-20 -mx-4 mb-6 bg-sand/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 dark:bg-plum-950/90">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">{t('Rechercher un marchand', 'Search merchants')}</span>
            <Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 muted" />
            <input className="input pl-11" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Rechercher un marchand…', 'Search merchants…')} />
            {q && <button onClick={() => setQ('')} aria-label={t('Effacer', 'Clear')} className="absolute top-1/2 right-2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl hover:bg-plum-900/5"><X size={16} /></button>}
          </label>
          <button onClick={() => setOnlyPay(v => !v)} aria-pressed={onlyPay} className={`btn !rounded-full border ${onlyPay ? 'border-plum-800 bg-plum-800 text-white dark:border-white dark:bg-white dark:text-plum-900' : 'border-plum-900/15 dark:border-white/15'}`}>
            {onlyPay ? <Check size={16} /> : <CreditCard size={16} />}{t('Paiement TWIST accepté', 'Accepts TWIST payment')}
          </button>
        </div>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {[{ id: 'all' as const, fr: 'Tous', en: 'All' }, { id: 'twist' as const, fr: 'Boutiques Twist', en: 'Twist shops' }, ...categories].map(c => (
            <button key={c.id} onClick={() => setCat(c.id)} aria-pressed={cat === c.id}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${cat === c.id ? 'bg-twist-orange text-plum-950' : 'bg-white ring-1 ring-plum-900/10 hover:ring-plum-900/25 dark:bg-white/6 dark:ring-white/10'}`}>{t(c.fr, c.en)}</button>
          ))}
        </div>
      </div>

      <p className="mb-4 text-sm muted" aria-live="polite">{list.length} {t(list.length > 1 ? 'marchands' : 'marchand', list.length > 1 ? 'merchants' : 'merchant')}</p>

      {list.length === 0 ? (
        <div className="surface grid place-items-center gap-3 p-12 text-center">
          <p className="font-semibold">{t('Aucun marchand ne correspond.', 'No merchant matches.')}</p>
          <button className="btn-ghost" onClick={reset}><Undo2 size={16} />{t('Réinitialiser les filtres', 'Reset filters')}</button>
        </div>
      ) : (
        <motion.div layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map(m => (
            <motion.button layout key={m.id} onClick={() => setOpen(m)} className="surface group flex flex-col p-4 text-left transition hover:-translate-y-0.5">
              <MerchantLogo m={m} className="h-32" />
              <div className="mt-4 flex items-start justify-between gap-2">
                <div><h3 className="font-bold">{m.name}</h3><p className="text-sm muted">{m.domain}</p></div>
                <span className="shrink-0 text-xs font-semibold whitespace-nowrap muted">{t(categories.find(c => c.id === m.category)!.fr, categories.find(c => c.id === m.category)!.en)}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-[15px] muted">{t(m.short.fr, m.short.en)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {m.twistShop && <Badge tone="plum">{t('Boutique Twist', 'Twist shop')}</Badge>}
                {m.payment ? <Badge tone="green"><CreditCard size={12} />{m.twistShop ? 'Twist Pay' : t('Paiement', 'Payment')}</Badge> : <Badge tone="gray">{t('Avantages seulement', 'Perks only')}</Badge>}
                {m.perks && <Badge tone="orange"><Gift size={12} />{t('Avantages', 'Perks')}</Badge>}
              </div>
            </motion.button>
          ))}
        </motion.div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''} wide>
        {open && (
          <div>
            <MerchantLogo m={open} className="h-40" />
            <div className="mt-4 flex flex-wrap gap-2">
              {open.payment ? <Badge tone="green"><CreditCard size={12} />{t('Accepte la carte TWIST', 'Accepts the TWIST card')}</Badge> : <Badge tone="gray">{t('Paiement TWIST pas encore offert', 'TWIST payment not offered yet')}</Badge>}
              {open.twistShop && <Badge tone="plum">{t('Boutique Twist', 'Twist shop')}</Badge>}
              {open.perks && <Badge tone="orange"><Gift size={12} />{t('Avantages pour les membres', 'Member perks')}</Badge>}
            </div>
            <p className="mt-4 leading-relaxed">{open.description}</p>
            {open.twistShop && (
              <div className="mt-4 grid gap-1 rounded-2xl bg-plum-50 p-4 text-sm dark:bg-white/6">
                <p className="font-semibold">{t('Boutique Twist Ecom', 'Twist Ecom shop')}{open.products ? t(` · ${open.products} produits`, ` · ${open.products} products`) : ''}</p>
                <p className="muted">{t('Paiement Twist Pay mis en avant à la caisse, et PayPal.', 'Twist Pay featured at checkout, plus PayPal.')}</p>
                {open.url.includes('localhost') && <p className="muted">{t('Version locale : la boutique s’ouvre si le serveur twist-commerce tourne sur cet ordi (start.bat).', 'Local version: the shop opens if the twist-commerce server is running on this computer (start.bat).')}</p>}
              </div>
            )}
            <a href={open.url} target="_blank" rel="noreferrer" className="btn-primary mt-6 w-full">{t('Visiter ', 'Visit ')}{open.domain}<ExternalLink size={16} /></a>
          </div>
        )}
      </Modal>

      <p className="mt-10 text-center text-sm muted">{t('Vous êtes commerçant et voulez accepter TWIST? Écrivez-nous à ', 'Are you a merchant who wants to accept TWIST? Email us at ')}<a className="font-semibold underline" href={`mailto:${contact.email}`}>{contact.email}</a></p>
    </div>
  )
}
