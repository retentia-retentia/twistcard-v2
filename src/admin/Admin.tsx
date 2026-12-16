// Espace admin TWIST : #admin, #admin/clients, #admin/clients/<id>, #admin/journal, #admin/marchands, #admin/admins
import { Activity, AlertTriangle, ArrowDown, Copy, Link2, ArrowLeft, ArrowUp, Eye, GripVertical, ExternalLink, Download, KeySquare, Receipt, Tag, Ban, CheckCircle2, ChevronRight, CreditCard, KeyRound, LayoutDashboard, LogOut, Pencil, Plus, RefreshCw, Search, ShieldCheck, Store, Trash2, UserCog, Users } from 'lucide-react'
import { Reorder, useDragControls } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, categories, merchants as codeMerchants, type Merchant, type Offer } from '../data'
import { Logo } from '../components/Logo'
import { Badge, Modal, Toggle } from '../components/ui'

type Admin = { id: string; email: string; name: string | null; role: 'admin' | 'super_admin' }
type Row = Record<string, any>

const fmtDate = (v?: string | null) => v ? new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)) : '—'
const money = (v: unknown) => v == null ? '—' : new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(Number(v))
const phone = (l10?: string) => l10 ? `(${l10.slice(0, 3)}) ${l10.slice(3, 6)}-${l10.slice(6)}` : '—'
const cardNo = (n?: string) => n ? (n.length === 14 ? `${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7, 10)} ${n.slice(10)}` : n) : '—'

const EVENTS: Record<string, { fr: string; tone: 'plum' | 'orange' | 'green' | 'gray' }> = {
  login_sms: { fr: 'Connexion par code SMS', tone: 'green' },
  login_password: { fr: 'Connexion par mot de passe', tone: 'green' },
  login: { fr: 'Connexion', tone: 'green' },
  logout: { fr: 'Déconnexion', tone: 'gray' },
  password_fail: { fr: 'Mot de passe incorrect', tone: 'orange' },
  password_set: { fr: 'Mot de passe créé ou changé', tone: 'plum' },
  twist_code_shown: { fr: 'TWIST CODE affiché', tone: 'plum' },
  admin_login: { fr: 'Connexion admin', tone: 'gray' },
  admin_login_fail: { fr: 'Échec de connexion admin', tone: 'orange' },
  admin_refresh: { fr: 'Fiche rafraîchie par un admin', tone: 'gray' },
  admin_block: { fr: 'Accès bloqué par un admin', tone: 'orange' },
  admin_unblock: { fr: 'Accès débloqué par un admin', tone: 'green' },
  admin_force_logout: { fr: 'Déconnecté par un admin', tone: 'orange' },
  admin_reset_password: { fr: 'Mot de passe réinitialisé par un admin', tone: 'orange' },
  admin_merchant_save: { fr: 'Marchand enregistré', tone: 'plum' },
  admin_merchant_delete: { fr: 'Marchand supprimé', tone: 'orange' },
  admin_merchant_external: { fr: 'Paiement TWIST externe modifié', tone: 'plum' },
  pay_ext_refused: { fr: 'Lien de paiement externe refusé', tone: 'gray' },
  admin_merchants_order: { fr: 'Ordre des marchands modifié', tone: 'gray' },
  admin_impersonate_start: { fr: 'Vue « comme le client » ouverte', tone: 'orange' },
  admin_impersonate_end: { fr: 'Vue « comme le client » fermée', tone: 'gray' },
  clients_sync: { fr: 'Synchro des clients', tone: 'plum' },
  pay_intent: { fr: 'Paiement créé par le marchand', tone: 'gray' },
  pay_otp_sent: { fr: 'Paiement : code SMS envoyé', tone: 'gray' },
  pay_authorized: { fr: 'Paiement autorisé, à approuver', tone: 'orange' },
  pay_declined: { fr: 'Paiement refusé', tone: 'orange' },
  pay_fail: { fr: 'Paiement : essai raté', tone: 'orange' },
  admin_tx_approve: { fr: 'Transaction approuvée', tone: 'green' },
  admin_tx_decline: { fr: 'Transaction refusée', tone: 'orange' },
  admin_tx_settle: { fr: 'Transaction reflétée par le fournisseur', tone: 'plum' },
  admin_tx_release: { fr: 'Réserve libérée', tone: 'gray' },
  admin_merchant_key: { fr: 'Clé API marchand créée', tone: 'plum' },
  admin_merchant_key_revoked: { fr: 'Clé API marchand révoquée', tone: 'orange' },
  admin_merchant_webhook: { fr: 'Webhook marchand modifié', tone: 'gray' },
  admin_marketing_update: { fr: 'Préférences marketing modifiées', tone: 'plum' },
  admin_note: { fr: 'Note ajoutée', tone: 'gray' },
  admin_clients_export: { fr: 'Export de clients', tone: 'plum' },
  admin_sync_now: { fr: 'Synchro lancée à la main', tone: 'plum' },
  admin_merchants_import: { fr: 'Marchands importés', tone: 'plum' },
  admin_account_create: { fr: 'Compte admin créé', tone: 'plum' },
  admin_account_update: { fr: 'Compte admin modifié', tone: 'plum' },
  admin_view_client: { fr: 'Fiche consultée', tone: 'gray' },
}
const EventBadge = ({ e }: { e: string }) => <Badge tone={EVENTS[e]?.tone ?? 'gray'}>{EVENTS[e]?.fr ?? e}</Badge>

function useHash() {
  const [h, setH] = useState(location.hash.replace(/^#/, ''))
  useEffect(() => { const on = () => setH(location.hash.replace(/^#/, '')); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on) }, [])
  return h
}

/* ---------------- Application admin ---------------- */
export function AdminApp() {
  const [admin, setAdmin] = useState<Admin | null | undefined>(undefined)
  const load = useCallback(async () => { const r = await api<{ admin: Admin }>('/api/admin/me'); setAdmin(r.ok ? r.data.admin : null) }, [])
  useEffect(() => { document.title = 'TWIST · Admin'; load() }, [load])
  if (admin === undefined) return <div className="grid min-h-dvh place-items-center"><span className="h-8 w-8 animate-spin rounded-full border-2 border-twist-orange border-t-transparent" /></div>
  if (!admin) return <AdminLogin onDone={load} />
  return <AdminShell admin={admin} onLogout={async () => { await api('/api/admin/logout', {}); setAdmin(null) }} />
}

function AdminLogin({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const r = await api('/api/admin/login', { email, password: pw })
    setBusy(false)
    if (r.ok) return onDone()
    setErr(r.status === 429 ? 'Trop d’essais. Réessayez dans 15 minutes.' : r.status === 503 ? 'API non branchée sur ce serveur.' : 'Courriel ou mot de passe incorrect.')
  }
  return (
    <div className="grid min-h-dvh place-items-center bg-plum-800 p-5">
      <form onSubmit={submit} className="surface w-full max-w-sm p-8" noValidate>
        <Logo width={150} />
        <p className="eyebrow mt-6">Espace admin</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Connexion</h1>
        <div className="mt-6 grid gap-4">
          <div><label htmlFor="ae" className="label">Courriel</label><input id="ae" type="email" autoComplete="username" className="input" value={email} onChange={e => setEmail(e.target.value)} /></div>
          <div><label htmlFor="ap" className="label">Mot de passe</label><input id="ap" type="password" autoComplete="current-password" className="input" value={pw} onChange={e => setPw(e.target.value)} /></div>
          {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
        </div>
        <p className="mt-6 flex items-center gap-2 text-xs muted"><ShieldCheck size={14} />Accès réservé. Chaque action est enregistrée au journal.</p>
      </form>
    </div>
  )
}

function AdminShell({ admin, onLogout }: { admin: Admin; onLogout: () => void }) {
  const hash = useHash()
  const parts = hash.split('/') // admin / section / id
  const section = parts[1] || 'tableau'
  const isSuper = admin.role === 'super_admin'
  const nav = [
    { id: 'tableau', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: Receipt },
    { id: 'journal', label: 'Journal des actions', icon: Activity },
    { id: 'marchands', label: 'Marchands', icon: Store },
    ...(isSuper ? [{ id: 'admins', label: 'Admins', icon: UserCog }] : []),
  ]
  const page = (() => {
    if (section === 'clients' && parts[2]) return <ClientDetail id={parts[2]} isSuper={isSuper} />
    if (section === 'clients') return <Clients isSuper={isSuper} />
    if (section === 'transactions' && parts[2]) return <TxDetail id={parts[2]} />
    if (section === 'transactions') return <Transactions />
    if (section === 'journal') return <Journal />
    if (section === 'marchands') return <Merchants isSuper={isSuper} />
    if (section === 'admins' && isSuper) return <Admins me={admin} />
    return <Dashboard />
  })()
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Tablette et téléphone : logo + déconnexion sur une ligne, puis les sections (qui passent à la ligne, rien de caché).
          Grand écran (≥ 1024 px) : barre latérale fixe. */}
      <aside className="bg-plum-800 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:px-4 lg:py-6">
        <div className="flex items-center justify-between gap-3 px-4 pt-3 lg:block lg:px-3 lg:pt-1">
          <div className="flex items-center gap-3 lg:block">
            <span className="lg:hidden"><Logo tone="dark" width={112} /></span><span className="hidden lg:block"><Logo tone="dark" width={136} /></span>
            <p className="text-xs font-semibold tracking-wider text-twist-orange uppercase lg:mt-3">Admin</p>
          </div>
          <button onClick={onLogout} className="flex min-h-11 items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-white/80 hover:bg-white/10 lg:hidden"><LogOut size={16} />Déconnexion</button>
        </div>
        <nav className="flex flex-wrap gap-1 px-3 pt-2 pb-3 lg:mt-8 lg:flex-1 lg:flex-col lg:flex-nowrap lg:p-0" aria-label="Navigation admin">
          {nav.map(n => (
            <a key={n.id} href={`#admin/${n.id === 'tableau' ? '' : n.id}`} aria-current={section === n.id ? 'page' : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-semibold transition lg:gap-3 ${section === n.id ? 'bg-white text-plum-900' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
              <n.icon size={18} /><span>{n.label}</span>
            </a>
          ))}
        </nav>
        <div className="hidden lg:block">
          <div className="rounded-2xl bg-white/8 p-3 text-sm">
            <p className="truncate font-semibold">{admin.name || admin.email}</p>
            <p className="text-white/60">{isSuper ? 'Super admin' : 'Admin'}</p>
          </div>
          <button onClick={onLogout} className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-sm font-semibold text-white/80 hover:bg-white/10"><LogOut size={16} />Déconnexion</button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">{page}</main>
    </div>
  )
}

function Header({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1 className="h1">{title}</h1></div>
      {children}
    </div>
  )
}
const Empty = ({ children }: { children: ReactNode }) => <div className="rounded-3xl border border-dashed border-plum-900/15 p-10 text-center muted dark:border-white/15">{children}</div>

/* ---------------- Tableau de bord ---------------- */
function Dashboard() {
  const [s, setS] = useState<Row | null>(null)
  const [recent, setRecent] = useState<Row[]>([])
  useEffect(() => {
    api('/api/admin/stats').then(r => r.ok && setS(r.data))
    api<{ items: Row[] }>('/api/admin/activity?type=client').then(r => r.ok && setRecent(r.data.items.slice(0, 12)))
  }, [])
  const tiles = s ? [
    { label: 'Clients dans la base', value: s.clients, sub: `${s.imported} par la synchro · ${s.with_password} avec mot de passe` },
    { label: 'Cartes actives', value: s.active_cards, sub: 'selon le fournisseur' },
    { label: 'Clients connectés (7 j)', value: s.logins_7d, sub: `${s.codes_7d} TWIST CODE affichés` },
    { label: 'Mots de passe ratés (24 h)', value: s.fails_24h, sub: `${s.blocked} accès bloqués`, warn: s.fails_24h > 10 },
    { label: 'Transactions à approuver', value: s.tx_pending, sub: `${money(s.reserved_total)} réservés`, warn: s.tx_pending > 0, href: '#admin/transactions' },
    { label: 'Marchands en ligne', value: s.merchants, sub: s.merchants ? 'gérés ici' : 'liste du code (à importer)' },
  ] : []
  return (
    <div>
      <Header eyebrow="Admin" title="Tableau de bord" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map(t => (
          <a key={t.label} href={(t as { href?: string }).href} className="surface block p-5">
            <p className="text-sm muted">{t.label}</p>
            <p className={`mt-1 text-3xl font-extrabold tabular-nums tracking-tight ${t.warn ? 'text-twist-magenta' : ''}`}>{t.value}</p>
            <p className="mt-1 text-xs muted">{t.sub}</p>
          </a>
        ))}
        {!s && Array.from({ length: 6 }).map((_, i) => <div key={i} className="surface h-28 animate-pulse" />)}
      </div>
      <section className="surface mt-6 p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Dernières actions des clients</h2><a href="#admin/journal" className="-my-3 inline-flex min-h-11 items-center text-sm font-semibold underline">Tout le journal</a></div>
        {recent.length ? <ActivityList items={recent} showClient /> : <Empty>Aucune action pour l’instant.</Empty>}
      </section>
    </div>
  )
}

function ActivityList({ items, showClient = false }: { items: Row[]; showClient?: boolean }) {
  return (
    <ul className="divide-y divide-plum-900/8 dark:divide-white/8">
      {items.map((a, i) => (
        <li key={a.id ?? i} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
          <span className="w-40 shrink-0 tabular-nums muted">{fmtDate(a.at)}</span>
          <EventBadge e={a.event} />
          {showClient && a.client_id && <a href={`#admin/clients/${a.client_id}`} className="-my-3 inline-block py-3 font-semibold hover:underline">{[a.first_name, a.last_name].filter(Boolean).join(' ') || a.email || `Client ${a.client_id}`}</a>}
          {a.admin_email && <span className="muted">par {a.admin_email}</span>}
          {a.detail && <span className="truncate text-xs muted">{Object.entries(a.detail).map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</span>}
          {a.ip && <span className="ml-auto font-mono text-xs muted">{a.ip}</span>}
        </li>
      ))}
    </ul>
  )
}

/* ---------------- Clients ---------------- */
function Clients({ isSuper }: { isSuper: boolean }) {
  const [q, setQ] = useState(''); const [items, setItems] = useState<Row[] | null>(null)
  const [page, setPage] = useState(0); const [more, setMore] = useState(false)
  const [tick, setTick] = useState(0); const refresh = useCallback(() => setTick(t => t + 1), [])
  const [tag, setTag] = useState(''); const [tagList, setTagList] = useState<Row[]>([])
  useEffect(() => { api<{ items: Row[] }>('/api/admin/tags').then(r => r.ok && setTagList(r.data.items)) }, [tick])
  useEffect(() => {
    const id = setTimeout(async () => {
      const r = await api<{ items: Row[]; more: boolean }>(`/api/admin/clients?q=${encodeURIComponent(q)}&page=${page}&tag=${encodeURIComponent(tag)}`)
      if (r.ok) { setItems(r.data.items); setMore(r.data.more) }
    }, 250)
    return () => clearTimeout(id)
  }, [q, page, tick, tag])
  return (
    <div>
      <Header eyebrow="Admin" title="Clients" />
      <SyncPanel isSuper={isSuper} onDone={refresh} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="min-h-11 rounded-2xl bg-white px-3 text-base font-semibold ring-1 ring-plum-900/10 dark:bg-white/6" value={tag} onChange={e => { setTag(e.target.value); setPage(0) }} aria-label="Filtrer par étiquette">
          <option value="">Toutes les étiquettes</option>{tagList.map(t => <option key={t.t} value={t.t}>{t.t} ({t.n})</option>)}
        </select>
        {isSuper && <>
          <a className="btn-ghost !min-h-11" href={`/api/admin/clients/export?tag=${encodeURIComponent(tag)}`}><Download size={16} />Exporter (CSV)</a>
          <a className="btn-ghost !min-h-11" href={`/api/admin/clients/export?consent=email&tag=${encodeURIComponent(tag)}`}>Consentement courriel</a>
          <a className="btn-ghost !min-h-11" href={`/api/admin/clients/export?consent=sms&tag=${encodeURIComponent(tag)}`}>Consentement SMS</a>
        </>}
      </div>
      <div className="relative mb-4 max-w-md">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 muted" />
        <input className="input pl-11" placeholder="Nom, courriel, téléphone, no de prêt ou de carte" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} aria-label="Rechercher un client" />
      </div>
      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="text-xs tracking-wide uppercase muted"><tr className="border-b border-plum-900/8 dark:border-white/8">
            <th className="px-5 py-3 font-semibold">Client</th><th className="px-3 py-3 font-semibold">Carte</th><th className="px-3 py-3 font-semibold">Disponible / limite</th><th className="px-3 py-3 font-semibold">Accès</th><th className="hidden px-3 py-3 font-semibold xl:table-cell">Dernière connexion</th><th />
          </tr></thead>
          <tbody>
            {items?.map(c => (
              <tr key={c.id} className="cursor-pointer border-b border-plum-900/6 last:border-0 hover:bg-plum-50/60 dark:border-white/6 dark:hover:bg-white/4" onClick={() => { location.hash = `admin/clients/${c.id}` }}>
                <td className="px-5 py-3"><a href={`#admin/clients/${c.id}`} className="-my-3 inline-block py-3 font-semibold hover:underline" onClick={e => e.stopPropagation()}>{[c.first_name, c.last_name].filter(Boolean).join(' ') || '—'}</a><p className="text-xs muted">{c.email || '—'} · {phone(c.phone_last10)}</p></td>
                <td className="px-3 py-3"><p className="font-mono text-xs">{cardNo(c.card_number)}</p><p className="text-xs muted">{c.product_description || '—'}</p></td>
                <td className="px-3 py-3 tabular-nums">{money(c.available_credit)} <span className="muted">/ {money(c.credit_limit)}</span></td>
                <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{c.blocked ? <Badge tone="orange">Bloqué</Badge> : <Badge tone="green">Actif</Badge>}{c.has_password ? <Badge tone="plum">Mot de passe</Badge> : <Badge tone="gray">SMS seulement</Badge>}{(c.source === 'sync_ac' || c.source === 'import_ac') && <Badge tone="gray">Synchro AC</Badge>}</div></td>
                <td className="hidden px-3 py-3 text-xs muted xl:table-cell">{fmtDate(c.last_login_at)}</td>
                <td className="px-3 py-3"><ChevronRight size={16} className="muted" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {items && !items.length && <div className="p-6"><Empty>{q ? 'Aucun client ne correspond.' : 'Aucun client dans la base pour l’instant.'}</Empty></div>}
        {!items && <div className="p-10 text-center muted">Chargement…</div>}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost !min-h-11" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Précédent</button>
        <button className="btn-ghost !min-h-11" disabled={!more} onClick={() => setPage(p => p + 1)}>Suivant</button>
      </div>
    </div>
  )
}


type SyncJob = { running: boolean; trigger: string; since: string; total: number | null; done: number; created: number; updated: number; withCard: number; noStatus: number; skipped: number; errors: number; lastError?: string; startedAt: string; finishedAt?: string; checkedAt?: string }
type SyncState = { configured: boolean; list: number; everyMinutes: number; job: SyncJob | null; cursor: string | null }

function SyncPanel({ isSuper, onDone }: { isSuper: boolean; onDone: () => void }) {
  const [st, setSt] = useState<SyncState | null>(null)
  const load = useCallback(async () => { const r = await api<SyncState>('/api/admin/sync'); if (r.ok) setSt(r.data); return r.ok ? r.data : null }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!st?.job?.running) return
    const t = setInterval(async () => { const d = await load(); if (d && !d.job?.running) onDone() }, 2500)
    return () => clearInterval(t)
  }, [st?.job?.running, load, onDone])
  if (!st) return null
  const j = st.job
  return (
    <section className="surface mb-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="h2">Synchro automatique</h2>
          <p className="text-sm muted">{st.configured
            ? `Toutes les ${st.everyMinutes} min, le serveur lit dans ActiveCampaign les contacts de la liste ${st.list} modifiés depuis la dernière synchro, puis copie leur carte depuis le status server. Lecture seule.`
            : 'Pas encore active : ajoutez AC_API_URL et AC_API_KEY dans les variables Render du service.'}</p>
        </div>
        {isSuper && st.configured && <button className="btn-dark" disabled={!!j?.running} onClick={async () => { await api('/api/admin/sync', {}); load() }}><RefreshCw size={16} />{j?.running ? 'Synchro en cours…' : 'Synchroniser maintenant'}</button>}
      </div>
      {j && (
        <div className="mt-4" role="status">
          {j.running && j.total != null && <div className="mb-2 h-2 overflow-hidden rounded-full bg-plum-900/8 dark:bg-white/10"><div className="h-full bg-twist-orange transition-all" style={{ width: `${Math.round((j.done / Math.max(1, j.total)) * 100)}%` }} /></div>}
          <p className="text-sm muted">
            <span className="font-semibold text-current">{j.running ? `En cours : ${j.done} / ${j.total ?? '…'}` : `Dernière synchro ${fmtDate(j.finishedAt)}`}</span>
            {' · '}{j.created} comptes créés · {j.updated} mis à jour · {j.withCard} avec carte copiée · {j.noStatus} sans fiche au status server{j.errors ? ` · ${j.errors} erreurs` : ''}
          </p>
          {j.checkedAt && !j.running && <p className="mt-1 text-xs muted">Vérifié le {fmtDate(j.checkedAt)} : rien de nouveau depuis.</p>}
          {j.lastError && <p className="mt-1 text-xs text-twist-magenta">Dernière erreur : {j.lastError}</p>}
        </div>
      )}
      {st.cursor && <p className="mt-1 text-xs muted">Prochaine synchro : contacts modifiés après le {fmtDate(st.cursor)}.</p>}
    </section>
  )
}

/* ---------- transactions marchands ---------- */
const TX_STATUS: Record<string, { fr: string; tone: 'plum' | 'orange' | 'green' | 'gray' }> = {
  created: { fr: 'Créée', tone: 'gray' }, otp_sent: { fr: 'Code SMS envoyé', tone: 'gray' },
  pending_approval: { fr: 'À approuver', tone: 'orange' }, approved: { fr: 'Approuvée', tone: 'green' },
  settled: { fr: 'Reflétée au solde', tone: 'plum' }, declined: { fr: 'Refusée', tone: 'gray' },
  expired: { fr: 'Expirée', tone: 'gray' }, cancelled: { fr: 'Réserve libérée', tone: 'gray' },
}
const DECLINE: Record<string, string> = { insufficient_credit: 'crédit insuffisant', card_inactive: 'carte inactive', too_many_attempts: 'trop d’essais', admin: 'refusée par un admin', card: 'carte invalide', otp: 'code SMS invalide', twist_code: 'TWIST CODE invalide' }
const TxBadge = ({ st }: { st: string }) => <Badge tone={TX_STATUS[st]?.tone ?? 'gray'}>{TX_STATUS[st]?.fr ?? st}</Badge>

const TestBadge = () => <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-amber-950">TEST</span>

function Transactions() {
  const [st, setSt] = useState('pending_approval')
  const [items, setItems] = useState<Row[] | null>(null)
  const [page, setPage] = useState(0); const [more, setMore] = useState(false)
  useEffect(() => {
    setItems(null)
    api<{ items: Row[]; more: boolean }>(`/api/admin/transactions?status=${st}&page=${page}`).then(r => { if (r.ok) { setItems(r.data.items); setMore(r.data.more) } })
  }, [st, page])
  const tabs: [string, string][] = [['pending_approval', 'À approuver'], ['approved', 'Approuvées'], ['declined', 'Refusées'], ['settled', 'Reflétées'], ['', 'Toutes']]
  return (
    <div>
      <Header eyebrow="Admin" title="Transactions" />
      <p className="-mt-3 mb-4 max-w-3xl text-sm muted">Paiements faits avec la carte TWIST chez les marchands externes. Une transaction autorisée réserve son montant sur la carte jusqu’à ce qu’elle soit refusée, ou reflétée par le fournisseur dans available_credit (qui n’est jamais modifié ici).</p>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={st === k} onClick={() => { setSt(k); setPage(0) }} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${st === k ? 'bg-plum-800 text-white' : 'bg-plum-900/5 dark:bg-white/8'}`}>{l}</button>)}
      </div>
      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="text-xs tracking-wide uppercase muted"><tr className="border-b border-plum-900/8 dark:border-white/8">
            <th className="px-5 py-3">Date</th><th className="px-3 py-3">Marchand</th><th className="px-3 py-3">Client</th><th className="px-3 py-3 text-right">Montant</th><th className="px-3 py-3">État</th><th className="hidden px-3 py-3 xl:table-cell">Crédit au moment</th><th />
          </tr></thead>
          <tbody>
            {items?.map(t => (
              <tr key={t.id} className="cursor-pointer border-b border-plum-900/6 last:border-0 hover:bg-plum-50/60 dark:border-white/6 dark:hover:bg-white/4" onClick={() => { location.hash = `admin/transactions/${t.id}` }}>
                <td className="px-5 py-3 text-xs muted">{fmtDate(t.authorized_at || t.created_at)}</td>
                <td className="px-3 py-3"><p className="flex items-center gap-2 font-semibold">{t.merchant_name || t.merchant_id}{t.is_test && <TestBadge />}</p><p className="text-xs muted">{t.order_id ? `Commande ${t.order_id}` : '—'}{t.source && t.source !== 'api' ? ' · lien externe' : ''}</p></td>
                <td className="px-3 py-3">{t.client_id ? <a href={`#admin/clients/${t.client_id}`} onClick={e => e.stopPropagation()} className="-my-3 inline-block py-3 hover:underline">{[t.first_name, t.last_name].filter(Boolean).join(' ')}</a> : '—'}<p className="font-mono text-xs muted">{t.card_last4 ? `•••• ${t.card_last4}` : ''}</p></td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums">{money(t.amount)}</td>
                <td className="px-3 py-3"><TxBadge st={t.status} />{t.decline_reason && <p className="mt-1 text-xs muted">{DECLINE[t.decline_reason] ?? t.decline_reason}</p>}</td>
                <td className="hidden px-3 py-3 text-xs muted tabular-nums xl:table-cell">{t.available_at_auth != null ? <>{money(t.available_at_auth)} − {money(t.reserved_at_auth)} réservés</> : '—'}</td>
                <td className="px-3 py-3"><ChevronRight size={16} className="muted" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {items && !items.length && <div className="p-6"><Empty>Aucune transaction ici.</Empty></div>}
        {!items && <div className="p-10 text-center muted">Chargement…</div>}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost !min-h-11" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Plus récent</button>
        <button className="btn-ghost !min-h-11" disabled={!more} onClick={() => setPage(p => p + 1)}>Plus ancien</button>
      </div>
    </div>
  )
}

function TxDetail({ id }: { id: string }) {
  const [d, setD] = useState<Row | null>(null)
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('')
  const load = useCallback(async () => { const r = await api(`/api/admin/transactions/${id}`); setD(r.ok ? r.data : { error: true }) }, [id])
  useEffect(() => { load() }, [load])
  const act = async (a: string) => {
    if (a === 'decline' && !confirm('Refuser cette transaction? La réserve sera libérée et le marchand avisé.')) return
    setBusy(a); const r = await api(`/api/admin/transactions/${id}/${a}`, { note }); setBusy('')
    setMsg(r.ok ? 'Fait, et inscrit au journal.' : 'Action impossible : la transaction a changé d’état.'); setNote(''); load()
  }
  if (!d) return <p className="muted">Chargement…</p>
  if (d.error) return <Empty>Transaction introuvable.</Empty>
  const t = d.tx, mer = d.merchant, c = d.client, l = d.loan
  const avail = l ? Number(l.available_credit) : null
  return (
    <div>
      <a href="#admin/transactions" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold muted hover:underline"><ArrowLeft size={16} />Transactions</a>
      <Header eyebrow={t.id} title={`${money(t.amount)} chez ${mer?.data?.name || t.merchant_id}`}><span className="flex items-center gap-2">{t.is_test && <TestBadge />}<TxBadge st={t.status} /></span></Header>
      {t.is_test && <p className="mb-4 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">Transaction TEST (paiement TWIST externe en mode test) : elle ne réserve pas le crédit réel et ne peut pas être reflétée comme un vrai achat.</p>}
      {msg && <p className="mb-4 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">{msg}</p>}
      {(t.status === 'pending_approval' || t.status === 'approved') && (
        <section className="surface mb-6 p-5 sm:p-6">
          <h2 className="h2">{t.status === 'pending_approval' ? 'Décision' : 'Suivi de la réserve'}</h2>
          <p className="mt-1 text-sm muted">{t.status === 'pending_approval'
            ? 'Approuver garde le montant réservé jusqu’à ce que le fournisseur le reflète dans available_credit. Refuser libère la réserve. Le marchand est avisé dans les deux cas.'
            : 'Quand le fournisseur a reflété cet achat dans available_credit, marquez-le pour libérer la réserve (sinon le montant compterait deux fois).'}</p>
          <label htmlFor="txn" className="label mt-4">Note (optionnelle, gardée au journal)</label>
          <input id="txn" className="input" value={note} onChange={e => setNote(e.target.value)} />
          <div className="mt-4 flex flex-wrap gap-2">
            {t.status === 'pending_approval' && <><button className="btn-primary" disabled={!!busy} onClick={() => act('approve')}><CheckCircle2 size={16} />Approuver</button><button className="btn-dark" disabled={!!busy} onClick={() => act('decline')}><Ban size={16} />Refuser</button></>}
            {t.status === 'approved' && <>{!t.is_test && <button className="btn-primary" disabled={!!busy} onClick={() => act('settle')}>Reflétée par le fournisseur</button>}<button className="btn-ghost" disabled={!!busy} onClick={() => act('release')}>Libérer la réserve (annulée)</button></>}
          </div>
        </section>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <h2 className="h2 mb-3">Transaction</h2>
          <Dl rows={[
            ['Montant', money(t.amount)], ['Commande', t.order_id], ['Description', t.description],
            ['Lien vers la commande', t.order_url ? <a href={t.order_url} target="_blank" rel="noreferrer" className="-my-3 inline-flex min-h-11 items-center gap-1 underline">Ouvrir <ExternalLink size={14} /></a> : null],
            ['Créée', fmtDate(t.created_at)], ['Autorisée (SMS + TWIST CODE)', fmtDate(t.authorized_at)],
            ['Décision', t.decided_at ? `${fmtDate(t.decided_at)} par ${t.decided_by_email ?? '—'}` : null], ['Note', t.decision_note],
            ['Motif du refus', t.decline_reason ? DECLINE[t.decline_reason] ?? t.decline_reason : null], ['Webhook au marchand', t.webhook_status],
          ]} />
        </section>
        <section className="surface p-5 sm:p-6">
          <h2 className="h2 mb-3">Carte et crédit</h2>
          <Dl rows={[
            ['Client', c ? <a href={`#admin/clients/${c.id}`} className="underline">{[c.first_name, c.last_name].filter(Boolean).join(' ')}</a> : null],
            ['Carte', t.card_last4 ? `•••• ${t.card_last4}` : null], ['Carte active', d.cardActive == null ? null : d.cardActive ? 'Oui' : 'Non'],
            ['available_credit (fournisseur)', avail != null ? money(avail) : null],
            ['Réservé (à approuver + approuvé)', money(d.reserved)],
            ['Disponible pour achats', avail != null ? money(avail - Number(d.reserved)) : null],
            ['Au moment de l’autorisation', t.available_at_auth != null ? `${money(t.available_at_auth)} − ${money(t.reserved_at_auth)} réservés` : null],
            ['Copié du fournisseur le', l ? fmtDate(l.synced_at) : null],
          ]} />
        </section>
        <section className="surface p-5 sm:p-6">
          <h2 className="h2 mb-3">Marchand</h2>
          <Dl rows={[
            ['Nom', mer?.data?.name ?? t.merchant_id],
            ['Site', mer?.data?.url ? <a href={mer.data.url} target="_blank" rel="noreferrer" className="-my-3 inline-flex min-h-11 items-center gap-1 underline">{mer.data.domain || mer.data.url} <ExternalLink size={14} /></a> : null],
            ['Fiche marchand', <a href="#admin/marchands" className="underline">Marchands</a>], ['Clé API', mer?.api_key_hint], ['Webhook', mer?.webhook_url],
          ]} />
        </section>
        <section className="surface p-5 sm:p-6">
          <h2 className="h2 mb-3">Historique</h2>
          {d.activity.length ? <ActivityList items={d.activity} /> : <Empty>Rien pour l’instant.</Empty>}
        </section>
      </div>
    </div>
  )
}

function MerchantKey({ m, onClose }: { m: MRow & { api_key_hint?: string; webhook_url?: string }; onClose: () => void }) {
  const [hook, setHook] = useState(m.webhook_url ?? '')
  const [res, setRes] = useState<{ api_key: string; signing_secret: string } | null>(null)
  const [msg, setMsg] = useState('')
  const origin = location.origin
  const gen = async () => {
    if (m.api_key_hint && !confirm('Créer une nouvelle clé? L’ancienne cessera de fonctionner tout de suite.')) return
    const r = await api<{ api_key: string; signing_secret: string }>(`/api/admin/merchants/${m.id}/api-key`, { webhook_url: hook })
    if (r.ok) setRes(r.data); else setMsg('Adresse de webhook invalide (https seulement).')
  }
  const saveHook = async () => { const r = await api(`/api/admin/merchants/${m.id}/api-key`, { webhook_url: hook, rotate: false }); setMsg(r.ok ? 'Webhook enregistré.' : 'Adresse de webhook invalide.') }
  const revoke = async () => { if (!confirm('Révoquer la clé? Le marchand ne pourra plus créer de paiements.')) return; await api(`/api/admin/merchants/${m.id}/api-key/revoke`, {}); onClose() }
  return (
    <Modal open onClose={onClose} title={`Paiement TWIST : ${m.data.name}`} wide>
      <div className="grid gap-4 text-sm">
        <p className="muted">Le marchand crée un paiement depuis son serveur avec sa clé secrète, puis envoie le client sur la page de paiement TWIST. Le client y entre sa carte, son TWIST CODE et un code SMS. Le marchand ne voit jamais ces informations.</p>
        <p>Clé actuelle : <span className="font-mono">{m.api_key_hint || 'aucune'}</span></p>
        <div><label htmlFor="wh" className="label">Webhook (optionnel) : adresse avisée à chaque changement d’état</label><input id="wh" className="input" placeholder="https://boutique.ca/twist/webhook" value={hook} onChange={e => setHook(e.target.value)} /></div>
        {msg && <p role="status" className="font-semibold">{msg}</p>}
        <ExternalPay m={m} />
        {res && (
          <div className="rounded-2xl bg-amber-50 p-4 dark:bg-amber-500/10">
            <p className="font-semibold">Copiez ces valeurs maintenant : elles ne seront plus affichées.</p>
            <p className="mt-2">Clé API : <code className="font-mono break-all select-all">{res.api_key}</code></p>
            <p className="mt-1">Secret de signature du webhook : <code className="font-mono break-all select-all">{res.signing_secret}</code></p>
          </div>
        )}
        <details className="rounded-2xl bg-plum-900/4 p-4 dark:bg-white/5">
          <summary className="cursor-pointer font-semibold">Intégration (pour le développeur de la boutique)</summary>
          <pre className="mt-3 overflow-x-auto text-xs">{`POST ${origin}/api/pay/intents
Authorization: Bearer <clé API>
Content-Type: application/json

{ "amount": 149.99, "order_id": "1042",
  "order_url": "https://boutique.ca/admin/commandes/1042",
  "description": "Banc ajustable",
  "return_url": "https://boutique.ca/merci" }

→ 201 { "id": "tx_…", "status": "created", "checkout_url": "${origin}/#payer/tx_…" }
Redirigez le client vers checkout_url. Au retour : ?twist_tx=…&twist_status=pending_approval|declined
Vérifiez toujours l'état côté serveur : GET ${origin}/api/pay/intents/<id> (même clé).
États : pending_approval → approved | declined. Expédiez seulement quand approved.
Webhook : POST JSON { type: "transaction.<état>", data }, en-tête X-Twist-Signature = HMAC-SHA256(secret, corps).`}</pre>
        </details>
        <div className="flex flex-wrap justify-end gap-2">
          {m.api_key_hint && <button className="btn-ghost" onClick={revoke}>Révoquer la clé</button>}
          {m.api_key_hint && <button className="btn-ghost" onClick={saveHook}>Enregistrer le webhook</button>}
          <button className="btn-primary" onClick={gen}><KeySquare size={16} />{m.api_key_hint ? 'Créer une nouvelle clé' : 'Créer la clé API'}</button>
        </div>
      </div>
    </Modal>
  )
}

/* ---------- fiche client : marketing et achats ---------- */
function ClientMarketing({ c, notes, onSaved }: { c: Row; notes: Row[]; onSaved: () => void }) {
  const [email, setEmail] = useState<boolean>(!!c.marketing_email)
  const [sms, setSms] = useState<boolean>(!!c.marketing_sms)
  const [lang, setLang] = useState<string>(c.lang || c.ac_fields?.lang || 'fr')
  const [tags, setTags] = useState<string[]>(c.tags || [])
  const [tag, setTag] = useState(''); const [note, setNote] = useState(''); const [msg, setMsg] = useState('')
  const [ac, setAc] = useState<Row | null>(null)
  useEffect(() => { api(`/api/admin/clients/${c.id}/ac`).then(r => setAc(r.ok ? r.data : { available: false })) }, [c.id])
  const save = async (next?: Partial<{ email: boolean; sms: boolean; lang: string; tags: string[] }>) => {
    const v = { email, sms, lang, tags, ...next }
    const r = await api(`/api/admin/clients/${c.id}/marketing`, { marketing_email: v.email, marketing_sms: v.sms, lang: v.lang, tags: v.tags })
    setMsg(r.ok ? 'Enregistré.' : 'Enregistrement impossible.'); onSaved()
  }
  const addTag = () => { const x = tag.trim().toLowerCase(); if (!x || tags.includes(x)) return; const n = [...tags, x]; setTags(n); setTag(''); save({ tags: n }) }
  const addNote = async () => { if (!note.trim()) return; await api(`/api/admin/clients/${c.id}/notes`, { body: note }); setNote(''); onSaved() }
  return (
    <section className="surface mt-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="h2">Marketing</h2>{msg && <span className="text-sm font-semibold muted" role="status">{msg}</span>}</div>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="grid gap-3">
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Accepte les courriels promotionnels<Toggle checked={email} onChange={v => { setEmail(v); save({ email: v }) }} label="Courriels promotionnels" /></label>
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Accepte les SMS promotionnels<Toggle checked={sms} onChange={v => { setSms(v); save({ sms: v }) }} label="SMS promotionnels" /></label>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Langue
            <select className="min-h-11 rounded-xl bg-white px-3 text-base dark:bg-plum-950" value={lang} onChange={e => { setLang(e.target.value); save({ lang: e.target.value }) }} aria-label="Langue"><option value="fr">Français</option><option value="en">English</option></select>
          </div>
          <div>
            <p className="label">Étiquettes (segments)</p>
            <div className="flex flex-wrap gap-2">
              {tags.map(x => <button key={x} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-plum-100 px-3 text-xs font-semibold text-plum-800 dark:bg-white/10 dark:text-plum-100" onClick={() => { const n = tags.filter(y => y !== x); setTags(n); save({ tags: n }) }} aria-label={`Retirer ${x}`}><Tag size={12} />{x} ×</button>)}
              <form onSubmit={e => { e.preventDefault(); addTag() }} className="flex gap-1"><input className="input !min-h-11 !py-1" placeholder="vip, relance…" value={tag} onChange={e => setTag(e.target.value)} aria-label="Nouvelle étiquette" /><button className="btn-ghost">Ajouter</button></form>
            </div>
          </div>
          <p className="text-xs muted">Ces préférences sont gardées dans la v2 et servent aux exports. Rien n’est écrit dans ActiveCampaign.</p>
        </div>
        <div>
          <p className="label">ActiveCampaign (lecture)</p>
          {!ac && <p className="text-sm muted">Chargement…</p>}
          {ac && !ac.available && <p className="text-sm muted">Pas de contact ActiveCampaign relié, ou synchro non configurée.</p>}
          {ac?.available && (
            <div className="grid gap-2 text-sm">
              <a href={ac.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold underline">Ouvrir le contact dans ActiveCampaign <ExternalLink size={14} /></a>
              <Dl rows={[['Dernière ouverture', ac.lastOpen ? fmtDate(ac.lastOpen) : null], ['Dernier clic', ac.lastClick ? fmtDate(ac.lastClick) : null], ['Courriels reçus', ac.sent != null ? String(ac.sent) : null], ['Consentement SMS (AC)', ac.smsConsent != null ? String(ac.smsConsent) : null]]} />
              <p className="label mt-2">Étiquettes AC</p><div className="flex flex-wrap gap-1">{ac.tags.length ? ac.tags.map((x: string) => <Badge key={x} tone="gray">{x}</Badge>) : <span className="muted">aucune</span>}</div>
              <p className="label mt-2">Listes AC</p><ul className="grid gap-1">{ac.lists.map((x: Row) => <li key={x.id}>{x.name} <span className="muted">({x.status})</span></li>)}</ul>
            </div>
          )}
        </div>
      </div>
      <div className="mt-6">
        <p className="label">Notes internes</p>
        <div className="flex gap-2"><input className="input" placeholder="Ex. a appelé pour une hausse de limite" value={note} onChange={e => setNote(e.target.value)} onKeyDown={e => e.key === 'Enter' && addNote()} aria-label="Nouvelle note" /><button className="btn-dark" onClick={addNote}>Ajouter</button></div>
        <ul className="mt-3 grid gap-2">{notes.map(n => <li key={n.id} className="rounded-2xl bg-plum-900/4 p-3 text-sm dark:bg-white/5"><p>{n.body}</p><p className="mt-1 text-xs muted">{fmtDate(n.at)} · {n.admin_email}</p></li>)}</ul>
      </div>
    </section>
  )
}

function ClientDetail({ id, isSuper }: { id: string; isSuper: boolean }) {
  const [d, setD] = useState<Row | null>(null)
  const [busy, setBusy] = useState('')
  const [confirm, setConfirm] = useState<null | { action: string; title: string; text: string }>(null)
  const [msg, setMsg] = useState('')
  const [raw, setRaw] = useState(false)
  const load = useCallback(async () => { const r = await api(`/api/admin/clients/${id}`); setD(r.ok ? r.data : { error: true }) }, [id])
  useEffect(() => { load() }, [load])
  const impersonate = async () => {
    const w = window.open('about:blank', '_blank')
    const r = await api(`/api/admin/clients/${id}/impersonate`, {})
    if (!r.ok) { w?.close(); setMsg('Impossible d’ouvrir la vue client.'); return }
    if (w) w.location.href = '/#accueil'; else location.href = '/#accueil'
    load()
  }
  const run = async (action: string) => {
    setBusy(action); setConfirm(null)
    const r = await api(`/api/admin/clients/${id}/${action}`, {})
    setBusy('')
    setMsg(r.ok ? 'Action effectuée et inscrite au journal.' : r.status === 403 ? 'Réservé au super admin.' : 'Action impossible.')
    load()
  }
  if (!d) return <p className="muted">Chargement…</p>
  if (d.error) return <div><a href="#admin/clients" className="btn-ghost mb-4"><ArrowLeft size={16} />Clients</a><Empty>Client introuvable.</Empty></div>
  const c = d.client; const loan = d.loans[0]; const af: Row = c.ac_fields || {}
  const name = [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email
  const actions = [
    { action: 'refresh', label: 'Rafraîchir depuis le fournisseur', icon: RefreshCw, superOnly: false, confirm: null },
    c.blocked
      ? { action: 'unblock', label: 'Débloquer l’accès', icon: CheckCircle2, superOnly: true, confirm: { title: 'Débloquer l’accès?', text: `${name} pourra de nouveau se connecter à l’app.` } }
      : { action: 'block', label: 'Bloquer l’accès', icon: Ban, superOnly: true, confirm: { title: 'Bloquer l’accès?', text: `${name} sera déconnecté partout et ne pourra plus se connecter tant que l’accès n’est pas débloqué. La carte elle-même n’est pas touchée.` } },
    { action: 'logout', label: 'Déconnecter partout', icon: LogOut, superOnly: true, confirm: { title: 'Déconnecter partout?', text: `Toutes les sessions ouvertes de ${name} seront fermées.` } },
    { action: 'reset-password', label: 'Réinitialiser le mot de passe', icon: KeyRound, superOnly: true, confirm: { title: 'Réinitialiser le mot de passe?', text: `Le mot de passe de ${name} sera effacé. Le client devra se connecter par code SMS et en créer un nouveau.` } },
  ]
  return (
    <div>
      <a href="#admin/clients" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold muted hover:underline"><ArrowLeft size={16} />Clients</a>
      <Header eyebrow={`Client #${c.id}`} title={name}>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary !min-h-11" onClick={impersonate}><Eye size={16} />Voir comme le client</button>{c.blocked ? <Badge tone="orange">Accès bloqué</Badge> : <Badge tone="green">Accès actif</Badge>}{c.has_password ? <Badge tone="plum">Mot de passe créé</Badge> : <Badge tone="gray">Connexion SMS seulement</Badge>}</div>
      </Header>
      {msg && <p className="mb-4 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">{msg}</p>}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Disponible pour achats', loan ? money(Number(loan.available_credit) - Number(d.reserved)) : '—', d.reserved > 0 ? `${money(loan?.available_credit)} − ${money(d.reserved)} réservés` : 'aucune réserve'],
          ['Carte', d.cardActive == null ? '—' : d.cardActive ? 'Active' : 'Inactive', loan?.product_description || ''],
          ['Achats TWIST', String(d.stats.purchases), `${money(d.stats.spent)} au total`],
          ['Connexions', String(d.stats.logins), `${d.stats.codes} TWIST CODE affichés`],
        ].map(([l, v, sub]) => <div key={l} className="surface p-4"><p className="text-xs muted">{l}</p><p className={`mt-1 text-2xl font-extrabold tabular-nums ${v === 'Inactive' ? 'text-twist-magenta' : ''}`}>{v}</p><p className="mt-0.5 text-xs muted">{sub}</p></div>)}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="surface p-5 sm:p-6">
          <h2 className="h2 mb-3">Profil</h2>
          <Dl rows={[
            ['Courriel', c.email], ['Cellulaire', phone(c.phone_last10)],
            ['Adresse', [c.address_line1, c.address_line2, c.city, c.province, c.postal_code].filter(Boolean).join(', ')],
            ['ID fournisseur (FinX)', c.fin_user_id], ['Dans la base depuis', fmtDate(c.created_at)],
            ['Dernière connexion', fmtDate(c.last_login_at)], ['Mot de passe créé le', fmtDate(c.password_set_at)],
            ['Sessions ouvertes', String(d.sessions.length)],
          ]} />
        </section>
        <section className="surface p-5 sm:p-6">
          <h2 className="h2 mb-3 flex items-center gap-2"><CreditCard size={20} />Carte</h2>
          {loan ? <Dl rows={[
            ['Produit', loan.product_description], ['Numéro', cardNo(loan.card_number)], ['No de prêt', loan.loan_id],
            ['Expiration', loan.contract_expiration], ['État', loan.card_state],
            ['Limite', money(loan.credit_limit)], ['Disponible', money(loan.available_credit)], ['Solde', money(loan.balance)],
            ['En traitement', money(loan.processing_amount)], ['Dernier envoi du fournisseur', fmtDate(loan.source_updated_at)], ['Copié dans la base', fmtDate(loan.synced_at)],
          ]} /> : <Empty>Aucune carte reçue du fournisseur.</Empty>}
          {loan?.raw && <button className="mt-1 min-h-11 text-sm font-semibold underline" onClick={() => setRaw(r => !r)}>{raw ? 'Masquer' : 'Voir'} les données brutes du fournisseur</button>}
          {raw && <pre className="mt-3 max-h-80 overflow-auto rounded-2xl bg-plum-950 p-4 text-xs text-plum-50">{JSON.stringify(loan.raw, null, 2)}</pre>}
        </section>
      </div>
      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="h2">Champs de la fiche SuiteDash</h2>
        <p className="mb-3 text-sm muted">Les mêmes champs qu’ActiveCampaign envoie aujourd’hui dans le contact SuiteDash : la carte du status server, sinon les valeurs d’ActiveCampaign.</p>
        <Dl rows={[
          ['desc', loan?.product_description ?? af.desc], ['exp', loan?.contract_expiration ?? af.exp], ['product', loan?.product_code ?? af.product],
          ['limit', loan ? money(loan.credit_limit) : af.limit], ['balance', loan ? money(loan.balance) : af.balance], ['status', loan?.card_state ?? loan?.raw?.state ?? af.status],
          ['available_credit', loan ? money(loan.available_credit) : af.available_credit], ['Loan ID', loan?.loan_id ?? af.loan_id], ['User ID', c.fin_user_id ?? af.user_id],
          ['Contact ActiveCampaign', c.ac_contact_id ? `#${c.ac_contact_id}` : null], ['Synchronisé le', c.imported_at ? fmtDate(c.imported_at) : null],
        ]} />
      </section>
      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="h2 mb-3">Actions</h2>
        <div className="flex flex-wrap gap-2">
          {actions.map(a => {
            const locked = a.superOnly && !isSuper
            return <button key={a.action} className={a.action === 'block' ? 'btn-dark' : 'btn-ghost'} disabled={locked || !!busy} title={locked ? 'Réservé au super admin' : undefined}
              onClick={() => a.confirm ? setConfirm({ action: a.action, ...a.confirm }) : run(a.action)}>
              <a.icon size={16} className={busy === a.action ? 'animate-spin' : ''} />{a.label}
            </button>
          })}
        </div>
        {!isSuper && <p className="mt-2 text-xs muted">Bloquer, déconnecter et réinitialiser sont réservés au super admin.</p>}
      </section>
      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="h2 mb-3">Achats chez les marchands</h2>
        {d.tx.length ? (
          <ul className="divide-y divide-plum-900/6 dark:divide-white/6">
            {d.tx.map((t: Row) => (
              <li key={t.id}><a href={`#admin/transactions/${t.id}`} className="flex flex-wrap items-center gap-3 py-2.5 text-sm hover:underline">
                <span className="w-40 text-xs muted">{fmtDate(t.authorized_at || t.created_at)}</span><span className="font-semibold">{t.merchant_name}</span>
                <span className="muted">{t.order_id ? `#${t.order_id}` : ''}</span><span className="ml-auto font-semibold tabular-nums">{money(t.amount)}</span><TxBadge st={t.status} />
              </a></li>
            ))}
          </ul>
        ) : <Empty>Aucun achat avec la carte TWIST pour l’instant.</Empty>}
      </section>
      <ClientMarketing c={c} notes={d.notes} onSaved={load} />
      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="h2 mb-3">Actions du client</h2>
        {d.activity.length ? <ActivityList items={d.activity} /> : <Empty>Aucune action enregistrée.</Empty>}
      </section>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.title ?? ''}>
        <p className="text-sm">{confirm?.text}</p>
        <div className="mt-6 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setConfirm(null)}>Annuler</button><button className="btn-primary" onClick={() => confirm && run(confirm.action)}>Confirmer</button></div>
      </Modal>
    </div>
  )
}
function Dl({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="divide-y divide-plum-900/8 dark:divide-white/8">{rows.map(([k, v]) => <div key={k} className="flex items-start justify-between gap-4 py-2.5 text-sm"><dt className="muted">{k}</dt><dd className="text-right font-semibold break-all">{v || '—'}</dd></div>)}</dl>
}

/* ---------------- Journal ---------------- */
function Journal() {
  const [type, setType] = useState<'all' | 'client' | 'admin' | 'security'>('client')
  const [items, setItems] = useState<Row[] | null>(null); const [page, setPage] = useState(0); const [more, setMore] = useState(false)
  useEffect(() => { setItems(null); api<{ items: Row[]; more: boolean }>(`/api/admin/activity?type=${type}&page=${page}`).then(r => { if (r.ok) { setItems(r.data.items); setMore(r.data.more) } }) }, [type, page])
  const tabs = [['client', 'Clients'], ['admin', 'Admins'], ['security', 'Sécurité'], ['all', 'Tout']] as const
  return (
    <div>
      <Header eyebrow="Admin" title="Journal des actions" />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={type === k} onClick={() => { setType(k); setPage(0) }} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${type === k ? 'bg-plum-800 text-white' : 'bg-plum-900/5 dark:bg-white/8'}`}>{l}</button>)}
      </div>
      <section className="surface p-5 sm:p-6">{items ? (items.length ? <ActivityList items={items} showClient /> : <Empty>Rien à afficher.</Empty>) : <p className="muted">Chargement…</p>}</section>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost !min-h-11" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Plus récent</button>
        <button className="btn-ghost !min-h-11" disabled={!more} onClick={() => setPage(p => p + 1)}>Plus ancien</button>
      </div>
    </div>
  )
}

/* ---------------- Marchands ---------------- */
type MRow = { id: string; data: Merchant; active: boolean; sort: number; updated_at: string; ext_enabled?: boolean; ext_mode?: string; has_secret?: boolean }
const blankMerchant = (): Merchant => ({ id: '', name: '', domain: '', url: 'https://', category: 'mode', payment: true, perks: true, color: '#ffffff', ink: '#1c1c1c', short: { fr: '', en: '' }, description: '' })

function Merchants({ isSuper }: { isSuper: boolean }) {
  const [items, setItems] = useState<MRow[] | null>(null)
  const [edit, setEdit] = useState<null | { row: Partial<MRow>; data: Merchant }>(null)
  const [msg, setMsg] = useState('')
  const [keyFor, setKeyFor] = useState<MRow | null>(null)
  const load = useCallback(async () => { const r = await api<{ items: MRow[] }>('/api/admin/merchants'); if (r.ok) setItems(r.data.items) }, [])
  useEffect(() => { load() }, [load])
  const importCode = async () => {
    const r = await api<{ added: number }>('/api/admin/merchants/import', { merchants: codeMerchants })
    setMsg(r.ok ? `${r.data.added} marchands importés. L’app lit maintenant cette liste.` : 'Import impossible.'); load()
  }
  const save = async (data: Merchant, active: boolean, sort: number) => {
    const r = await api('/api/admin/merchants', { id: data.id || data.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), data, active, sort })
    if (r.ok) { setEdit(null); setMsg('Marchand enregistré.'); load() } else setMsg('Enregistrement impossible : vérifiez le nom et l’adresse.')
  }
  const toggle = async (m: MRow) => { await api('/api/admin/merchants', { id: m.id, data: m.data, active: !m.active, sort: m.sort }); load() }
  // Ordre par glisser-déposer (ou boutons ↑/↓) : mise à jour immédiate à l'écran, puis enregistrement
  // de tout l'ordre d'un coup (renuméroté 10, 20, 30… côté serveur). Retour en arrière si l'API échoue.
  const itemsRef = useRef<MRow[] | null>(null)
  itemsRef.current = items
  const dragFrom = useRef<MRow[] | null>(null)
  const [savingOrder, setSavingOrder] = useState(false)
  const saveOrder = async (next: MRow[], prev: MRow[]) => {
    if (next.map(x => x.id).join() === prev.map(x => x.id).join()) return
    setItems(next.map((x, i) => ({ ...x, sort: (i + 1) * 10 })))
    setSavingOrder(true)
    const r = await api('/api/admin/merchants/order', { ids: next.map(x => x.id) })
    setSavingOrder(false)
    if (r.ok) setMsg('Ordre enregistré. L’app affiche les marchands dans cet ordre.')
    else { setItems(prev); setMsg('L’ordre n’a pas pu être enregistré. Rien n’a changé, réessayez.') }
  }
  const move = (i: number, d: -1 | 1) => {
    const cur = itemsRef.current; if (!cur) return
    const j = i + d; if (j < 0 || j >= cur.length) return
    const next = [...cur]; [next[i], next[j]] = [next[j], next[i]]
    saveOrder(next, cur)
  }
  const nextSort = () => ((items ?? []).reduce((mx, x) => Math.max(mx, x.sort), 0) + 10)
  const del = async (m: MRow) => { if (!confirm(`Supprimer ${m.data.name}?`)) return; await api(`/api/admin/merchants/${m.id}/delete`, {}); load() }
  const cat = (id: string) => categories.find(c => c.id === id)?.fr ?? id
  return (
    <div>
      <Header eyebrow="Admin" title="Marchands">
        <button className="btn-primary" onClick={() => setEdit({ row: { active: true, sort: nextSort() }, data: blankMerchant() })}><Plus size={18} />Ajouter un marchand</button>
      </Header>
      {msg && <p className="mb-4 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">{msg}</p>}
      {items && !items.length && (
        <div className="surface mb-6 p-6">
          <h2 className="h2">La liste n’est pas encore dans la base</h2>
          <p className="mt-1 text-sm muted">L’app affiche pour l’instant les {codeMerchants.length} marchands écrits dans le code. Importez-les pour pouvoir les modifier ici.</p>
          <button className="btn-dark mt-4" onClick={importCode}>Importer les {codeMerchants.length} marchands actuels</button>
        </div>
      )}
      {!!items?.length && items.length < codeMerchants.length && (
        <p className="mb-4 text-sm muted">Dès qu’un marchand est dans la base, l’app n’affiche que ceux de la base. <button className="min-h-11 font-semibold underline" onClick={importCode}>Importer les marchands du code qui manquent</button></p>
      )}
      {!!items?.length && (
        <>
          <p className="mb-3 flex items-center gap-2 text-sm muted"><GripVertical size={16} className="shrink-0" />Glissez une ligne par sa poignée pour changer l’ordre d’affichage dans l’app (ou utilisez les flèches). L’ordre est enregistré dès que vous relâchez.{savingOrder && <span className="font-semibold text-plum-600 dark:text-plum-200">Enregistrement…</span>}</p>
          <div className="surface overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs tracking-wide uppercase muted"><tr className="border-b border-plum-900/8 dark:border-white/8"><th className="w-12 py-3 pl-3"><span className="sr-only">Déplacer</span></th><th className="px-3 py-3">Ordre</th><th className="px-3 py-3">Marchand</th><th className="hidden px-3 py-3 xl:table-cell">Catégorie</th><th className="px-3 py-3">Options</th><th className="px-3 py-3">En ligne</th><th /></tr></thead>
              <Reorder.Group as="tbody" axis="y" values={items} onReorder={setItems}>
                {items.map((m, i) => (
                  <MerchantRow key={m.id} m={m} index={i} count={items.length}
                    onDragStart={() => { dragFrom.current = itemsRef.current }}
                    onDragEnd={() => { const from = dragFrom.current, cur = itemsRef.current; dragFrom.current = null; if (from && cur) saveOrder(cur, from) }}
                    onMove={d => move(i, d)}>
                    <td className="px-3 py-3"><p className="font-semibold">{m.data.name}</p><a className="-my-3 inline-block py-3 text-xs underline muted" href={m.data.url} target="_blank" rel="noreferrer">{m.data.domain || m.data.url}</a></td>
                    <td className="hidden px-3 py-3 xl:table-cell">{cat(m.data.category)}</td>
                    <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{m.data.payment && <Badge tone="green">Paiement</Badge>}{m.data.perks && <Badge tone="orange">Avantages</Badge>}{!!m.data.offers?.length && <Badge tone="plum">{m.data.offers.length} offre{m.data.offers.length > 1 ? 's' : ''}</Badge>}{m.ext_enabled && <Badge tone="gray">Lien externe · test</Badge>}</div></td>
                    <td className="px-3 py-3"><Toggle checked={m.active} onChange={() => toggle(m)} label={` en ligne`} /></td>
                    <td className="px-3 py-3"><div className="flex justify-end gap-1">
                      {isSuper && <button className={`grid h-11 w-11 place-items-center rounded-xl hover:bg-plum-900/5 ${(m as Row).api_key_hint ? 'text-emerald-600' : ''}`} aria-label={`Paiement TWIST et clé API de ${m.data.name}`} title={(m as Row).api_key_hint ? `Clé ${(m as Row).api_key_hint}` : 'Créer une clé API de paiement'} onClick={() => setKeyFor(m)}><KeySquare size={16} /></button>}
                      <button className="grid h-11 w-11 place-items-center rounded-xl hover:bg-plum-900/5" aria-label={`Modifier ${m.data.name}`} onClick={() => setEdit({ row: m, data: { ...blankMerchant(), ...m.data } })}><Pencil size={16} /></button>
                      {isSuper && <button className="grid h-11 w-11 place-items-center rounded-xl text-twist-magenta hover:bg-plum-900/5" aria-label={`Supprimer ${m.data.name}`} onClick={() => del(m)}><Trash2 size={16} /></button>}
                    </div></td>
                  </MerchantRow>
                ))}
              </Reorder.Group>
            </table>
          </div>
        </>
      )}
      {edit && <MerchantForm init={edit} onClose={() => setEdit(null)} onSave={save} />}
      {keyFor && <MerchantKey m={keyFor} onClose={() => { setKeyFor(null); load() }} />}
    </div>
  )
}

/** Ligne de marchand déplaçable : poignée (souris et tactile) + flèches ↑/↓ au clavier. */
function MerchantRow({ m, index, count, onDragStart, onDragEnd, onMove, children }:
  { m: MRow; index: number; count: number; onDragStart: () => void; onDragEnd: () => void; onMove: (d: -1 | 1) => void; children: ReactNode }) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)
  return (
    <Reorder.Item as="tr" value={m} dragListener={false} dragControls={controls}
      onDragStart={() => { setDragging(true); onDragStart() }} onDragEnd={() => { setDragging(false); onDragEnd() }}
      style={{ position: 'relative' }}
      className={`border-b border-plum-900/6 last:border-0 dark:border-white/6 ${dragging ? 'z-10 bg-twist-orange/10 shadow-[0_12px_32px_-8px_rgba(59,10,74,.35)] outline-2 outline-twist-orange dark:bg-plum-800' : 'bg-white dark:bg-transparent'}`}>
      <td className="py-3 pl-3">
        <button type="button" aria-label={`Glisser pour déplacer ${m.data.name}`} title="Glisser pour déplacer"
          onPointerDown={e => { e.preventDefault(); controls.start(e) }}
          className={`grid h-11 w-11 touch-none place-items-center rounded-xl text-plum-900/40 hover:bg-plum-900/5 hover:text-plum-900 dark:text-white/40 dark:hover:text-white ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}>
          <GripVertical size={18} />
        </button>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-1">
          <span className="w-6 text-right font-semibold tabular-nums">{index + 1}</span>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-plum-900/5 disabled:opacity-25" disabled={index === 0} aria-label={`Monter ${m.data.name}`} onClick={() => onMove(-1)}><ArrowUp size={15} /></button>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-plum-900/5 disabled:opacity-25" disabled={index === count - 1} aria-label={`Descendre ${m.data.name}`} onClick={() => onMove(1)}><ArrowDown size={15} /></button>
        </div>
      </td>
      {children}
    </Reorder.Item>
  )
}

function MerchantForm({ init, onClose, onSave }: { init: { row: Partial<MRow>; data: Merchant }; onClose: () => void; onSave: (d: Merchant, active: boolean, sort: number) => void }) {
  const [d, setD] = useState<Merchant>(init.data)
  const [active, setActive] = useState(init.row.active !== false)
  const sort = init.row.sort ?? 100
  const set = <K extends keyof Merchant>(k: K, v: Merchant[K]) => setD(x => ({ ...x, [k]: v }))
  const valid = d.name.trim() && /^https?:\/\/\S+\.\S+/.test(d.url)
  const field = (id: string, label: string, el: ReactNode) => <div><label htmlFor={id} className="label">{label}</label>{el}</div>
  return (
    <Modal open onClose={onClose} title={init.row.id ? `Modifier ${init.data.name}` : 'Nouveau marchand'} wide>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); if (valid) onSave({ ...d, domain: d.domain || d.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '') }, active, sort) }}>
        {field('mn', 'Nom', <input id="mn" className="input" value={d.name} onChange={e => set('name', e.target.value)} />)}
        {field('mu', 'Adresse du site', <input id="mu" className="input" value={d.url} onChange={e => set('url', e.target.value)} />)}
        {field('mc', 'Catégorie', <select id="mc" className="input" value={d.category} onChange={e => set('category', e.target.value as Merchant['category'])}>{categories.map(c => <option key={c.id} value={c.id}>{c.fr}</option>)}</select>)}
        {field('sf', 'Accroche (français)', <input id="sf" className="input" value={d.short.fr} onChange={e => set('short', { ...d.short, fr: e.target.value })} />)}
        {field('se', 'Accroche (anglais)', <input id="se" className="input" value={d.short.en} onChange={e => set('short', { ...d.short, en: e.target.value })} />)}
        <div className="sm:col-span-2">{field('md', 'Description', <textarea id="md" rows={4} className="input py-3" value={d.description} onChange={e => set('description', e.target.value)} />)}</div>
        {field('co', 'Couleur de la tuile', <input id="co" type="color" className="input h-12 p-1" value={d.color} onChange={e => set('color', e.target.value)} />)}
        {field('ci', 'Couleur du texte', <input id="ci" type="color" className="input h-12 p-1" value={d.ink} onChange={e => set('ink', e.target.value)} />)}
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Accepte le paiement TWIST<Toggle checked={d.payment} onChange={v => set('payment', v)} label="Paiement" /></label>
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Offre des avantages<Toggle checked={d.perks} onChange={v => set('perks', v)} label="Avantages" /></label>
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">En ligne dans l’app<Toggle checked={active} onChange={setActive} label="En ligne" /></label>
        <p className="self-center text-sm muted">L’ordre d’affichage se change en glissant la ligne dans la liste des marchands.</p>
        <OffersEditor offers={d.offers ?? []} onChange={o => set('offers', o)} />
        <div className="flex items-end justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={!valid}>Enregistrer</button></div>
      </form>
    </Modal>
  )
}

/** Offres du marchand (0 à 20) : affichées dans l'app sur la fiche du marchand, avec un badge « Offre » sur la tuile. */
const blankOffer = (): Offer => ({ id: 'of_' + Math.random().toString(36).slice(2, 10), title: { fr: '', en: '' }, text: { fr: '', en: '' }, code: '', url: '', ends: '', active: true })
function OffersEditor({ offers, onChange }: { offers: Offer[]; onChange: (o: Offer[]) => void }) {
  const today = new Date().toLocaleDateString('en-CA')
  const up = (i: number, p: Partial<Offer>) => onChange(offers.map((o, j) => j === i ? { ...o, ...p } : o))
  return (
    <fieldset className="grid gap-3 rounded-2xl border border-plum-900/10 p-4 sm:col-span-2 dark:border-white/10">
      <legend className="px-1 font-semibold">Offres du marchand</legend>
      <p className="-mt-1 text-sm muted">Optionnel. Les offres actives et non expirées s’affichent sur la fiche du marchand dans l’app, avec un badge « Offre » sur sa tuile.</p>
      {offers.map((o, i) => {
        const expired = !!o.ends && o.ends < today
        const n = i + 1
        return (
          <div key={o.id} className="grid gap-3 rounded-2xl bg-plum-900/4 p-3 sm:grid-cols-2 dark:bg-white/5">
            <div className="flex items-center justify-between gap-2 sm:col-span-2">
              <p className="flex items-center gap-2 text-sm font-semibold"><Tag size={15} />Offre {n}{expired && <Badge tone="gray">Expirée</Badge>}{!o.active && <Badge tone="gray">Désactivée</Badge>}</p>
              <div className="flex items-center gap-2">
                <Toggle checked={o.active !== false} onChange={v => up(i, { active: v })} label={` offre ${n} active`} />
                <button type="button" className="grid h-11 w-11 place-items-center rounded-xl text-twist-magenta hover:bg-plum-900/5" aria-label={`Retirer l’offre ${n}`} onClick={() => onChange(offers.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
              </div>
            </div>
            <div><label htmlFor={`of${i}tf`} className="label">Titre (français)</label><input id={`of${i}tf`} className="input" maxLength={120} placeholder="15 % sur tout le site" value={o.title.fr} onChange={e => up(i, { title: { ...o.title, fr: e.target.value } })} /></div>
            <div><label htmlFor={`of${i}te`} className="label">Titre (anglais)</label><input id={`of${i}te`} className="input" maxLength={120} placeholder="15% off sitewide" value={o.title.en} onChange={e => up(i, { title: { ...o.title, en: e.target.value } })} /></div>
            <div><label htmlFor={`of${i}df`} className="label">Description courte (français)</label><textarea id={`of${i}df`} rows={2} maxLength={400} className="input py-2" value={o.text?.fr ?? ''} onChange={e => up(i, { text: { fr: e.target.value, en: o.text?.en ?? '' } })} /></div>
            <div><label htmlFor={`of${i}de`} className="label">Description courte (anglais)</label><textarea id={`of${i}de`} rows={2} maxLength={400} className="input py-2" value={o.text?.en ?? ''} onChange={e => up(i, { text: { fr: o.text?.fr ?? '', en: e.target.value } })} /></div>
            <div><label htmlFor={`of${i}c`} className="label">Code promo (optionnel)</label><input id={`of${i}c`} className="input font-mono uppercase" maxLength={40} value={o.code ?? ''} onChange={e => up(i, { code: e.target.value.toUpperCase().replace(/\s+/g, '') })} /></div>
            <div><label htmlFor={`of${i}e`} className="label">Date de fin (optionnelle, incluse)</label><input id={`of${i}e`} type="date" className="input" value={o.ends ?? ''} onChange={e => up(i, { ends: e.target.value })} /></div>
            <div className="sm:col-span-2"><label htmlFor={`of${i}u`} className="label">Lien (optionnel, https)</label><input id={`of${i}u`} className="input" placeholder="https://boutique.ca/promo" value={o.url ?? ''} onChange={e => up(i, { url: e.target.value.trim() })} />
              {!!o.url && !/^https:\/\/\S+\.\S+/.test(o.url) && <p className="mt-1 text-xs font-semibold text-twist-magenta">Le lien doit commencer par https:// (sinon il sera ignoré).</p>}</div>
          </div>
        )
      })}
      {offers.length < 20 && <button type="button" className="btn-ghost justify-self-start" onClick={() => onChange([...offers, blankOffer()])}><Plus size={16} />Ajouter une offre</button>}
    </fieldset>
  )
}

/** Paiement TWIST externe (MODE TEST) : lien de paiement propre au marchand, avec le numéro de commande et le montant dans l'URL. */
function ExternalPay({ m }: { m: MRow }) {
  const [on, setOn] = useState(!!m.ext_enabled)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState('')
  const origin = location.origin
  const host = (m.data.domain || m.data.url.replace(/^https?:\/\//, '').replace(/\/.*$/, '')).replace(/^www\./, '')
  const base = `${origin}/#payer-ext/${m.id}`
  const template = `${base}?order=<no>&amount=<montant>&currency=CAD&return=<url retour>&sig=<signature>`
  const example = `${base}?order=1042&amount=149.99&currency=CAD&return=${encodeURIComponent(`https://${host}/merci`)}`
  const toggle = async (v: boolean) => {
    setBusy(true); setMsg('')
    const r = await api(`/api/admin/merchants/${m.id}/external`, { enabled: v, mode: 'test' })
    setBusy(false)
    if (r.ok) { setOn(v); setMsg(v ? 'Lien de paiement externe activé (mode test).' : 'Lien de paiement externe désactivé.') } else setMsg('Modification impossible.')
  }
  const copy = async (k: string, v: string) => { try { await navigator.clipboard.writeText(v); setCopied(k); setTimeout(() => setCopied(''), 1800) } catch { setMsg('Copie impossible : sélectionnez le texte.') } }
  return (
    <section className="grid gap-3 rounded-2xl border border-amber-300 p-4 dark:border-amber-500/40" aria-labelledby="ext-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="ext-h" className="flex items-center gap-2 font-bold"><Link2 size={16} />PAIEMENT TWIST EXTERNE <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">TEST</span></h3>
        <Toggle checked={on} onChange={v => !busy && toggle(v)} label="Paiement TWIST externe" />
      </div>
      <p className="muted">Un lien de paiement propre à ce marchand : le site tiers y envoie le client après une commande, avec le numéro de commande et le montant dans l’adresse. Le client voit le nom du marchand, la commande et le montant (non modifiables), puis entre sa carte, son TWIST CODE et le code SMS.</p>
      <div className="grid gap-1 sm:grid-cols-2">
        <p><span className="font-semibold">Mode :</span> Test <span className="muted">(aucun montant prélevé, crédit non réservé)</span></p>
        <p className="muted"><span className="font-semibold">Réel :</span> pas encore offert</p>
      </div>
      {msg && <p role="status" className="font-semibold">{msg}</p>}
      {on && (
        <>
          {!m.has_secret
            ? <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span><b>Liens non signés.</b> Ce marchand n’a pas encore de secret de signature : n’importe qui peut fabriquer un lien avec un autre montant. Acceptable en test seulement. Créez la clé API ci-dessous pour obtenir le secret, puis ajoutez <code>sig</code>. La signature sera obligatoire en mode réel.</span></p>
            : <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span>En test, <code>sig</code> est optionnel : un lien <b>sans</b> <code>sig</code> est accepté mais <b>non signé</b> (montant modifiable par le client). Si <code>sig</code> est présent, il est vérifié. Il sera obligatoire en mode réel.</span></p>}
          <div>
            <p className="label">Adresse du marchand</p>
            <div className="flex gap-2"><code className="input flex-1 overflow-x-auto py-3 font-mono text-xs whitespace-nowrap select-all">{template}</code>
              <button type="button" className="btn-ghost shrink-0" onClick={() => copy('t', template)}>{copied === 't' ? <CheckCircle2 size={16} /> : <Copy size={16} />}Copier</button></div>
          </div>
          <div>
            <p className="label">Exemple (non signé)</p>
            <div className="flex gap-2"><code className="input flex-1 overflow-x-auto py-3 font-mono text-xs whitespace-nowrap select-all">{example}</code>
              <button type="button" className="btn-ghost shrink-0" onClick={() => copy('e', example)}>{copied === 'e' ? <CheckCircle2 size={16} /> : <Copy size={16} />}Copier</button>
              <a className="btn-ghost shrink-0" href={example} target="_blank" rel="noreferrer"><ExternalLink size={16} />Ouvrir</a></div>
          </div>
          <details className="rounded-2xl bg-plum-900/4 p-4 dark:bg-white/5">
            <summary className="cursor-pointer font-semibold">Mini-guide (pour le développeur du site tiers)</summary>
            <pre className="mt-3 overflow-x-auto text-xs whitespace-pre-wrap">{`Paramètres (dans l’adresse, après #payer-ext/${m.id}?) :
  order     numéro de commande : 1 à 64 caractères, lettres, chiffres et . _ - : # /
  amount    montant en dollars, point décimal, 2 décimales max, entre 0,01 et 10 000 (ex. 149.99)
  currency  CAD (seule devise acceptée)
  return    adresse de retour https sur ${host} (ou un sous-domaine), encodée (encodeURIComponent)
  sig       signature HMAC-SHA256 en hexadécimal (optionnelle en test, obligatoire en réel)

Signature : HMAC-SHA256 du texte "order|amount|currency" avec le secret de signature
du marchand (le même que celui du webhook). Utilisez le montant exactement comme dans l’URL.

Node.js :
  const crypto = require('crypto')
  const order = '1042', amount = '149.99', currency = 'CAD'
  const sig = crypto.createHmac('sha256', SECRET).update(\`\${order}|\${amount}|\${currency}\`).digest('hex')
  const url = '${base}?order=' + encodeURIComponent(order) + '&amount=' + amount
    + '&currency=CAD&return=' + encodeURIComponent('https://${host}/merci') + '&sig=' + sig

PHP :
  $sig = hash_hmac('sha256', "$order|$amount|$currency", $secret);

Retour : le client revient sur return avec ?order=…&status=…&tx=…&test=1
  status = pending_approval (paiement accepté, en attente d’approbation TWIST), declined ou cancelled.
  Ne vous fiez pas qu’à l’URL : le webhook (si configuré) reçoit "transaction.<état>" avec "test": true.

Règles :
  • Une même commande + même montant réutilise la même transaction tant qu’elle n’est pas expirée.
  • Une commande déjà payée (en attente d’approbation ou approuvée) est refusée.
  • Mode test : aucun montant prélevé, le crédit du client n’est pas réservé, jamais « Reflétée ».`}</pre>
          </details>
        </>
      )}
    </section>
  )
}

/* ---------------- Admins (super admin) ---------------- */
function Admins({ me }: { me: Admin }) {
  const [items, setItems] = useState<Row[] | null>(null)
  const [edit, setEdit] = useState<Row | null>(null)
  const [err, setErr] = useState('')
  const load = useCallback(async () => { const r = await api<{ items: Row[] }>('/api/admin/admins'); if (r.ok) setItems(r.data.items) }, [])
  useEffect(() => { load() }, [load])
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    const r = await api('/api/admin/admins', edit)
    if (r.ok) { setEdit(null); load() }
    else setErr(r.data?.error === 'weak' ? 'Mot de passe : 12 caractères minimum.' : r.data?.error === 'exists' ? 'Ce courriel a déjà un compte.' : r.data?.error === 'self' ? 'Vous ne pouvez pas retirer vos propres droits.' : 'Enregistrement impossible.')
  }
  const isNew = useMemo(() => edit && !edit.id, [edit])
  return (
    <div>
      <Header eyebrow="Super admin" title="Admins"><button className="btn-primary" onClick={() => setEdit({ email: '', name: '', role: 'admin', password: '' })}><Plus size={18} />Ajouter un admin</button></Header>
      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs tracking-wide uppercase muted"><tr className="border-b border-plum-900/8 dark:border-white/8"><th className="px-5 py-3">Admin</th><th className="px-3 py-3">Rôle</th><th className="px-3 py-3">État</th><th className="px-3 py-3">Dernière connexion</th><th /></tr></thead>
          <tbody>{items?.map(a => (
            <tr key={a.id} className="border-b border-plum-900/6 last:border-0 dark:border-white/6">
              <td className="px-5 py-3"><p className="font-semibold">{a.name || '—'}{a.id === me.id && <span className="ml-2 text-xs muted">(vous)</span>}</p><p className="text-xs muted">{a.email}</p></td>
              <td className="px-3 py-3">{a.role === 'super_admin' ? <Badge tone="plum">Super admin</Badge> : <Badge tone="gray">Admin</Badge>}</td>
              <td className="px-3 py-3">{a.disabled ? <Badge tone="orange">Désactivé</Badge> : <Badge tone="green">Actif</Badge>}</td>
              <td className="px-3 py-3 text-xs muted">{fmtDate(a.last_login_at)}</td>
              <td className="px-3 py-3 text-right"><button className="grid h-11 w-11 place-items-center rounded-xl hover:bg-plum-900/5" aria-label={`Modifier ${a.email}`} onClick={() => setEdit({ id: a.id, email: a.email, name: a.name ?? '', role: a.role, disabled: a.disabled, password: '' })}><Pencil size={16} /></button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        <div className="surface p-5"><p className="font-bold">Admin</p><p className="mt-1 muted">Voit les clients, leurs fiches et le journal. Peut rafraîchir une fiche et gérer les marchands (sans les supprimer).</p></div>
        <div className="surface p-5"><p className="font-bold">Super admin</p><p className="mt-1 muted">Tout ce que fait un admin, plus bloquer ou débloquer un client, le déconnecter, réinitialiser son mot de passe, supprimer un marchand et gérer les admins.</p></div>
      </div>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={isNew ? 'Nouvel admin' : `Modifier ${edit.email}`}>
          <form className="grid gap-4" onSubmit={save}>
            <div><label htmlFor="ne" className="label">Courriel</label><input id="ne" className="input" type="email" value={edit.email} readOnly={!isNew} onChange={e => setEdit({ ...edit, email: e.target.value })} /></div>
            <div><label htmlFor="nn" className="label">Nom</label><input id="nn" className="input" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
            <div><label htmlFor="nr" className="label">Rôle</label><select id="nr" className="input" value={edit.role} onChange={e => setEdit({ ...edit, role: e.target.value })}><option value="admin">Admin</option><option value="super_admin">Super admin</option></select></div>
            <div><label htmlFor="np" className="label">{isNew ? 'Mot de passe temporaire (12 caractères min.)' : 'Nouveau mot de passe (laisser vide pour garder)'}</label><input id="np" className="input" type="password" autoComplete="new-password" value={edit.password} onChange={e => setEdit({ ...edit, password: e.target.value })} /></div>
            {!isNew && <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Compte désactivé<Toggle checked={!!edit.disabled} onChange={v => setEdit({ ...edit, disabled: v })} label="Désactivé" /></label>}
            {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>Annuler</button><button className="btn-primary">Enregistrer</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
