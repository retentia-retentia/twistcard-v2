import { ArrowLeft, ChevronDown, Maximize2 } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { useApp, useT } from '../app-state'
import { findBenefit, type Block, type Txt } from '../benefits'

/** Texte enrichi : **gras** et [libellé](lien). */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*.+?\*\*|\[[^\]]+\]\([^)]+\))/g)
  return (
    <>
      {parts.map((part, i) => {
        const bold = part.match(/^\*\*(.+)\*\*$/)
        if (bold) return <strong key={i} className="font-bold text-plum-950 dark:text-white"><Rich text={bold[1]} /></strong>
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
        if (link) {
          const external = /^https?:/.test(link[2])
          return (
            <a key={i} href={link[2]} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
              className="font-semibold whitespace-nowrap text-plum-600 underline decoration-twist-orange decoration-2 underline-offset-[3px] hover:text-plum-800 dark:text-twist-orange dark:hover:text-[#ffb547]">
              {link[1]}
            </a>
          )
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}

function Blocks({ blocks }: { blocks: Block[] }) {
  const t = useT()
  const tx = (x: Txt) => t(x.fr, x.en)
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'p': return <p key={i} className="text-[16px] leading-relaxed text-plum-900/80 dark:text-plum-100/80"><Rich text={tx(b.text)} /></p>
          case 'h2': return <h2 key={i} id={b.id} className="h2 scroll-mt-24 pt-4">{tx(b.text)}</h2>
          case 'list': return (
            <ul key={i} className="grid gap-2">
              {b.items.map(it => <li key={it.fr} className="flex gap-3 text-[16px] leading-relaxed text-plum-900/80 dark:text-plum-100/80"><span className="mt-[9px] h-2 w-2 shrink-0 rounded-full bg-twist-orange" /><span><Rich text={tx(it)} /></span></li>)}
            </ul>
          )
          case 'image': return (
            <figure key={i}>
              <a href={b.src} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-2xl ring-1 ring-plum-900/10 dark:ring-white/10">
                <img src={b.src} alt={tx(b.alt)} loading="lazy" width={1536} height={1024} className="block h-auto w-full" />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-plum-950/75 px-3 py-1.5 text-xs font-semibold text-white opacity-90 backdrop-blur transition group-hover:opacity-100">
                  <Maximize2 size={13} />{t('Agrandir', 'Enlarge')}
                </span>
              </a>
              {b.caption && <figcaption className="mt-2 text-sm muted">{tx(b.caption)}</figcaption>}
            </figure>
          )
        }
      })}
    </>
  )
}

function Faq({ items }: { items: { q: Txt; a: Block[] }[] }) {
  const t = useT()
  return (
    <div className="divide-y divide-plum-900/8 dark:divide-white/8">
      {items.map(item => (
        <details key={item.q.fr} className="group py-1">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-xl py-3 text-left text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
            {t(item.q.fr, item.q.en)}
            <ChevronDown size={20} className="shrink-0 text-plum-500 transition-transform group-open:rotate-180 dark:text-plum-200" />
          </summary>
          <div className="grid gap-3 pb-5 pr-8"><Blocks blocks={item.a} /></div>
        </details>
      ))}
    </div>
  )
}

function Section({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`surface grid gap-5 p-6 sm:p-10 ${className}`}>{children}</section>
}

export function BenefitPage() {
  const t = useT()
  const { param } = useApp()
  const b = findBenefit(param)

  if (!b) {
    return (
      <div className="surface mx-auto max-w-xl p-10 text-center">
        <h1 className="h2">{t('Cet avantage n’est pas encore disponible.', 'This benefit is not available yet.')}</h1>
        <a href="#recompenses" className="btn-primary mt-6">{t('Voir mes avantages', 'See my benefits')}</a>
      </div>
    )
  }
  const page = b.page
  return (
    <article className="mx-auto grid max-w-3xl gap-6" aria-labelledby="benefit-title">
      <a href="#recompenses" className="inline-flex w-fit items-center gap-2 text-sm font-semibold muted hover:text-plum-900 dark:hover:text-white">
        <ArrowLeft size={16} />{t('Récompenses', 'Rewards')}
      </a>

      <header className="flex flex-col items-center pt-2 pb-2 text-center">
        <span className={`grid h-24 w-24 place-items-center rounded-[28px] bg-gradient-to-br text-white shadow-xl ${b.tone}`}><b.icon size={44} /></span>
        <p className="eyebrow mt-6">{t('Avantage de votre carte', 'Card benefit')}</p>
        <h1 id="benefit-title" className="h1 mt-1">{t(b.title.fr, b.title.en)}</h1>
      </header>

      <Section><Blocks blocks={page.blocks} /></Section>

      {page.faq && page.faq.length > 0 && (
        <Section className="!gap-2">
          <h2 className="h2 mb-2">{t('Questions fréquentes', 'Frequently asked questions')}</h2>
          <Faq items={page.faq} />
        </Section>
      )}

      {page.footer && (
        <section className="rounded-3xl bg-plum-800 p-6 text-center text-white sm:p-8 [&_a]:!text-twist-orange [&_strong]:!text-white">
          {page.footer.map(l => <p key={l.fr} className="text-[17px] leading-relaxed"><Rich text={t(l.fr, l.en)} /></p>)}
        </section>
      )}
    </article>
  )
}
