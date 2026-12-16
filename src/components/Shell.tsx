import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeftRight, Bell, CreditCard, ExternalLink, FileText, Gift, HandCoins, House, KeyRound, Languages,
  LifeBuoy, LogOut, Megaphone, Moon, Search, Shield, Store, Sun, SunMoon, User, type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useApp, useT, type Route } from '../app-state'
import { benefitHref, benefitPages } from '../benefits'
import { contact, merchants, notices as initialNotices, openMerchant, session, user } from '../data'
import { Logo } from './Logo'

type NavItem = { route: Route; icon: LucideIcon; fr: string; en: string; external?: string }
export const NAV: NavItem[] = [
  { route: 'accueil', icon: House, fr: 'Accueil', en: 'Home' },
  { route: 'carte', icon: CreditCard, fr: 'Ma carte', en: 'My card' },
  { route: 'recompenses', icon: Gift, fr: 'Récompenses', en: 'Rewards' },
  { route: 'marchands', icon: Store, fr: 'Marchands', en: 'Merchants' },
  { route: 'avance-de-fonds', icon: HandCoins, fr: 'Avance de fonds', en: 'Cash advance' },
  { route: 'transfert-de-solde', icon: ArrowLeftRight, fr: 'Transfert de solde', en: 'Balance transfer' },
  { route: 'documents', icon: FileText, fr: 'Documents et relevés', en: 'Documents & statements' },
  { route: 'support', icon: LifeBuoy, fr: 'Aide et contact', en: 'Help & contact' },
]
const MOBILE: Route[] = ['accueil', 'carte', 'marchands', 'recompenses']
/** Pages rattachées à une entrée du menu (pour la surligner). */
const PARENT: Partial<Record<Route, Route>> = { 'twist-code': 'carte', avantages: 'recompenses' }
const isActive = (item: Route, current: Route) => item === current || PARENT[current] === item

export function Shell({ children }: { children: ReactNode }) {
  const t = useT()
  const { route, param, toast, signOut } = useApp()
  const [palette, setPalette] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) }
      if (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea')) { e.preventDefault(); setPalette(true) }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  useEffect(() => setMoreOpen(false), [route])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn-primary">{t('Aller au contenu', 'Skip to content')}</a>
      {/* Barre latérale (bureau) */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-plum-800 px-4 py-6 text-white lg:flex">
        <div className="px-3 pt-1"><Logo tone="dark" width={140} /></div>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label={t('Navigation principale', 'Main navigation')}>
          {NAV.map(n => <SideLink key={n.route} item={n} active={isActive(n.route, route)} />)}
        </nav>
        <ProfileButton />
      </aside>

      <div className="flex min-h-dvh flex-col">
        {session.impersonation && (
          <div role="status" className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 bg-twist-magenta px-4 py-2 text-sm font-semibold text-white">
            <span>Mode admin, lecture seule : vous voyez l’app comme {[user.firstName, user.lastName].filter(Boolean).join(' ')}. Le TWIST CODE et le numéro complet sont cachés.</span>
            <button className="rounded-full bg-white/20 px-3 py-1 hover:bg-white/30" onClick={signOut}>Quitter ce mode</button>
          </div>
        )}
        <TopBar onSearch={() => setPalette(true)} onNotif={() => setNotifOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
          <AnimatePresence mode="wait">
            <motion.div key={route + (param ?? '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="hidden px-10 pb-8 text-xs muted lg:block">
          TWIST Card · {t('Version 2 (aperçu, données de démonstration)', 'Version 2 (preview, demo data)')} · <a className="underline" href={contact.terms} target="_blank" rel="noreferrer">{t('Modalités', 'Terms')}</a>
        </footer>
      </div>

      {/* Barre d'onglets (mobile) */}
      <nav aria-label={t('Navigation', 'Navigation')} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-plum-900/8 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden dark:border-white/8 dark:bg-plum-950">
        {MOBILE.map(r => {
          const n = NAV.find(x => x.route === r)!
          const active = isActive(r, route)
          return (
            <a key={r} href={`#${r}`} aria-current={active ? 'page' : undefined} className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-center text-[11px] leading-tight font-semibold max-[359px]:text-[10px] max-[359px]:tracking-tight ${active ? 'text-plum-700 dark:text-twist-orange' : 'muted'}`}>
              <n.icon size={22} strokeWidth={active ? 2.4 : 1.8} />{t(n.fr, n.en).split(' ')[0] === 'Ma' ? t('Carte', 'Card') : t(n.fr, n.en)}
            </a>
          )
        })}
        <button onClick={() => setMoreOpen(true)} className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold muted">
          <span className="grid h-[22px] w-[22px] place-items-center"><span className="flex gap-0.5">{[0, 1, 2].map(i => <span key={i} className="h-1.5 w-1.5 rounded-full bg-current" />)}</span></span>{t('Plus', 'More')}
        </button>
      </nav>

      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      <NotificationsPanel open={notifOpen} onClose={() => setNotifOpen(false)} />

      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-plum-900 px-5 py-3 text-sm font-semibold text-white shadow-xl lg:bottom-8 dark:bg-white dark:text-plum-900">{toast}</motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SideLink({ item, active }: { item: NavItem; active: boolean }) {
  const t = useT()
  return (
    <a href={`#${item.route}`} aria-current={active ? 'page' : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[15px] font-medium transition ${active ? 'text-plum-900' : 'text-white/75 hover:bg-white/8 hover:text-white'}`}>
      {active && <motion.span layoutId="navpill" className="absolute inset-0 rounded-2xl bg-white" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
      <item.icon size={19} className={`relative ${active ? 'text-twist-orange-dark' : ''}`} />
      <span className="relative">{t(item.fr, item.en)}</span>
    </a>
  )
}

function Avatar({ size = 36 }: { size?: number }) {
  return <span className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-twist-orange to-twist-magenta font-bold text-white" style={{ width: size, height: size, fontSize: size * .38 }}>{user.firstName[0]}{user.lastName[0]}</span>
}

function ProfileButton() {
  const t = useT()
  return (
    <a href="#profil" className="flex items-center gap-3 rounded-2xl p-2 hover:bg-white/8">
      <Avatar />
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{user.firstName} {user.lastName}</span><span className="block text-xs text-white/60">{t('Profil et paramètres', 'Profile & settings')}</span></span>
    </a>
  )
}

function TopBar({ onSearch, onNotif }: { onSearch: () => void; onNotif: () => void }) {
  const t = useT()
  const { lang, setLang, theme, setTheme, signOut } = useApp()
  const [menu, setMenu] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menu) return
    const c = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(false) }
    addEventListener('mousedown', c)
    return () => removeEventListener('mousedown', c)
  }, [menu])
  const nextTheme = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : SunMoon
  return (
    <div className="sticky top-0 z-30 border-b border-plum-900/6 bg-sand dark:border-white/6 dark:bg-plum-950">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <a href="#accueil" className="lg:hidden" aria-label="TWIST card"><Logo width={100} /></a>
        <button onClick={onSearch} className="ml-auto flex h-11 items-center gap-3 rounded-2xl bg-white px-3 text-sm muted ring-1 ring-plum-900/8 hover:ring-plum-900/20 sm:w-80 lg:ml-0 dark:bg-white/6 dark:ring-white/10">
          <Search size={18} className="shrink-0" /><span className="hidden truncate whitespace-nowrap sm:inline">{t('Rechercher (page, marchand)…', 'Search (page, merchant)…')}</span>
          <kbd className="ml-auto hidden shrink-0 whitespace-nowrap rounded-md bg-plum-900/6 px-1.5 py-0.5 text-[11px] font-semibold sm:inline dark:bg-white/10">Ctrl K</kbd>
        </button>
        <div className="flex items-center gap-1 lg:ml-auto">
          <button onClick={onNotif} className="relative grid h-11 w-11 place-items-center rounded-2xl hover:bg-plum-900/5 dark:hover:bg-white/8" aria-label={t('Notifications', 'Notifications')}>
            <Bell size={20} /><span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-twist-magenta ring-2 ring-sand dark:ring-plum-950" />
          </button>
          <div ref={ref} className="relative">
            <button onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-label={t('Menu du compte', 'Account menu')} className="rounded-full p-1 hover:bg-plum-900/5 dark:hover:bg-white/8"><Avatar /></button>
            <AnimatePresence>
              {menu && (
                <motion.div initial={{ opacity: 0, y: -6, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
                  className="absolute right-0 mt-2 w-64 origin-top-right rounded-3xl bg-white p-2 shadow-2xl ring-1 ring-plum-900/8 dark:bg-plum-900 dark:ring-white/10">
                  <div className="flex items-center gap-3 p-3"><Avatar size={40} /><div className="min-w-0"><div className="truncate font-semibold">{user.firstName} {user.lastName}</div><div className="truncate text-xs muted">{user.email}</div></div></div>
                  <MenuLink href="#profil" icon={User}>{t('Mon profil', 'My profile')}</MenuLink>
                  <MenuLink href="#securite" icon={Shield}>{t('Sécurité', 'Security')}</MenuLink>
                  <MenuLink href="#twist-code" icon={KeyRound}>TWIST CODE</MenuLink>
                  <div className="my-1 h-px bg-plum-900/8 dark:bg-white/8" />
                  <button onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm hover:bg-plum-900/5 dark:hover:bg-white/8">
                    <Languages size={18} />{lang === 'fr' ? 'English' : 'Français'}
                  </button>
                  <button onClick={() => setTheme(nextTheme)} className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm hover:bg-plum-900/5 dark:hover:bg-white/8">
                    <ThemeIcon size={18} />{t('Apparence : ', 'Appearance: ')}{theme === 'light' ? t('claire', 'light') : theme === 'dark' ? t('sombre', 'dark') : t('auto', 'auto')}
                  </button>
                  <div className="my-1 h-px bg-plum-900/8 dark:bg-white/8" />
                  <button onClick={signOut} className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm text-twist-magenta hover:bg-twist-magenta/8"><LogOut size={18} />{t('Se déconnecter', 'Sign out')}</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}

function MenuLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: ReactNode }) {
  return <a href={href} className="flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm hover:bg-plum-900/5 dark:hover:bg-white/8"><Icon size={18} />{children}</a>
}

function Sheet({ open, onClose, side = 'bottom', title, children }: { open: boolean; onClose: () => void; side?: 'bottom' | 'right'; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [open, onClose])
  const from = side === 'bottom' ? { y: '100%' } : { x: '100%' }
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-plum-950/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label={title} initial={from} animate={{ x: 0, y: 0 }} exit={from} transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            className={side === 'bottom'
              ? 'absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-4xl bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] dark:bg-plum-900'
              : 'absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto bg-white p-6 dark:bg-plum-900'}>
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-plum-900/15 sm:hidden dark:bg-white/15" />
            <h2 className="h2 mb-4">{title}</h2>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const extra: Route[] = ['avance-de-fonds', 'transfert-de-solde', 'documents', 'support']
  return (
    <Sheet open={open} onClose={onClose} title={t('Plus', 'More')}>
      <div className="grid grid-cols-2 gap-3">
        {extra.map(r => { const n = NAV.find(x => x.route === r)!; return (
          <a key={r} href={`#${r}`} className="flex flex-col gap-3 rounded-3xl bg-plum-50 p-4 font-semibold dark:bg-white/6"><n.icon className="text-twist-orange-dark dark:text-twist-orange" />{t(n.fr, n.en)}</a>
        ) })}
      </div>
      <div className="mt-3 grid gap-2">
        <a href="#profil" className="btn-ghost justify-start"><User size={18} />{t('Profil et paramètres', 'Profile & settings')}</a>
      </div>
    </Sheet>
  )
}

function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const [items, setItems] = useState(initialNotices)
  const icon = { info: Megaphone, merchant: Store, security: Shield }
  return (
    <Sheet open={open} onClose={onClose} side="right" title={t('Notifications', 'Notifications')}>
      <button className="mb-4 text-sm font-semibold text-plum-600 dark:text-plum-200" onClick={() => setItems(i => i.map(x => ({ ...x, unread: false })))}>{t('Tout marquer comme lu', 'Mark all as read')}</button>
      <ul className="grid gap-2">
        {items.map(n => { const I = icon[n.kind]; return (
          <li key={n.id} className={`flex gap-3 rounded-2xl p-4 ${n.unread ? 'bg-twist-orange/8' : 'bg-plum-900/3 dark:bg-white/4'}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-plum-700 shadow-sm dark:bg-plum-800 dark:text-plum-100"><I size={18} /></span>
            <div className="flex-1"><p className="text-sm font-medium">{t(n.fr, n.en)}</p><p className="mt-1 text-xs muted">{t(n.when.fr, n.when.en)}</p></div>
            {n.unread && <span className="mt-1 h-2.5 w-2.5 rounded-full bg-twist-magenta" aria-label={t('Non lu', 'Unread')} />}
          </li>
        ) })}
      </ul>
      <p className="mt-6 text-xs muted">{t('Exemples de notifications (démo).', 'Sample notifications (demo).')}</p>
    </Sheet>
  )
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const { go } = useApp()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  useEffect(() => { if (open) { setQ(''); setSel(0) } }, [open])
  const results = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    const nq = norm(q)
    const pages = [...NAV, { route: 'twist-code' as Route, icon: KeyRound, fr: 'Voir mon TWIST CODE', en: 'View my TWIST CODE' },
      { route: 'securite' as Route, icon: Shield, fr: 'Sécurité et mot de passe', en: 'Security & password' },
      { route: 'profil' as Route, icon: User, fr: 'Mon profil', en: 'My profile' }]
      .map(n => ({ key: n.route, label: t(n.fr, n.en), icon: n.icon, kind: t('Page', 'Page'), run: () => go(n.route) }))
    const perks = benefitPages.map(b => ({ key: 'avantage-' + b.slug, label: t(b.title.fr, b.title.en), icon: b.icon, kind: t('Avantage', 'Benefit'), run: () => { location.hash = benefitHref(b.slug) } }))
    const ms = merchants.map(m => ({ key: m.id, label: m.name, icon: Store, kind: m.domain, run: () => openMerchant(m.id) }))
    return [...pages, ...perks, ...ms].filter(r => !nq || norm(r.label + ' ' + r.kind).includes(nq)).slice(0, 9)
  }, [q, t, go])
  const run = (i: number) => { results[i]?.run(); onClose() }
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-plum-950/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label={t('Recherche', 'Search')} initial={{ opacity: 0, y: -10, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
            className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-plum-900">
            <div className="flex items-center gap-3 border-b border-plum-900/8 px-5 dark:border-white/8">
              <Search size={20} className="muted" />
              <input autoFocus value={q} onChange={e => { setQ(e.target.value); setSel(0) }}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, results.length - 1)) }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)) }
                  if (e.key === 'Enter') run(sel)
                  if (e.key === 'Escape') onClose()
                }}
                placeholder={t('Où voulez-vous aller?', 'Where do you want to go?')} className="h-16 flex-1 bg-transparent text-base outline-none" />
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
              {results.length === 0 && <li className="p-6 text-center text-sm muted">{t('Aucun résultat', 'No results')}</li>}
              {results.map((r, i) => (
                <li key={r.key} role="option" aria-selected={i === sel}>
                  <button onMouseEnter={() => setSel(i)} onClick={() => run(i)} className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left ${i === sel ? 'bg-plum-50 dark:bg-white/8' : ''}`}>
                    <r.icon size={18} className="text-plum-600 dark:text-plum-200" /><span className="flex-1 font-medium">{r.label}</span><span className="text-xs muted">{r.kind}</span>
                    {i === sel && <ExternalLink size={14} className="muted" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
