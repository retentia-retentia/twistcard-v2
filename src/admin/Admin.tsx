// Espace admin TWIST : #admin, #admin/clients, #admin/clients/<id>, #admin/journal, #admin/marchands, #admin/admins
import { Activity, ArrowLeft, Eye, Ban, CheckCircle2, ChevronRight, CreditCard, KeyRound, LayoutDashboard, LogOut, Pencil, Plus, RefreshCw, Search, ShieldCheck, Store, Trash2, UserCog, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, categories, merchants as codeMerchants, type Merchant } from '../data'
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
  admin_impersonate_start: { fr: 'Vue « comme le client » ouverte', tone: 'orange' },
  admin_impersonate_end: { fr: 'Vue « comme le client » fermée', tone: 'gray' },
  admin_clients_import: { fr: 'Import de clients lancé', tone: 'plum' },
  admin_clients_import_done: { fr: 'Import de clients terminé', tone: 'plum' },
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
        <Logo />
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
    { id: 'journal', label: 'Journal des actions', icon: Activity },
    { id: 'marchands', label: 'Marchands', icon: Store },
    ...(isSuper ? [{ id: 'admins', label: 'Admins', icon: UserCog }] : []),
  ]
  const page = (() => {
    if (section === 'clients' && parts[2]) return <ClientDetail id={parts[2]} isSuper={isSuper} />
    if (section === 'clients') return <Clients isSuper={isSuper} />
    if (section === 'journal') return <Journal />
    if (section === 'marchands') return <Merchants isSuper={isSuper} />
    if (section === 'admins' && isSuper) return <Admins me={admin} />
    return <Dashboard />
  })()
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="flex items-center gap-2 overflow-x-auto bg-plum-800 px-3 py-3 text-white lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:px-4 lg:py-6">
        <div className="hidden px-2 lg:block"><Logo inverted /><p className="mt-2 text-xs font-semibold tracking-wider text-twist-orange uppercase">Admin</p></div>
        <nav className="flex gap-1 lg:mt-8 lg:flex-1 lg:flex-col" aria-label="Navigation admin">
          {nav.map(n => (
            <a key={n.id} href={`#admin/${n.id === 'tableau' ? '' : n.id}`} aria-current={section === n.id ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${section === n.id ? 'bg-white text-plum-900' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
              <n.icon size={18} /><span>{n.label}</span>
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:block">
          <div className="hidden rounded-2xl bg-white/8 p-3 text-sm lg:block">
            <p className="truncate font-semibold">{admin.name || admin.email}</p>
            <p className="text-white/60">{isSuper ? 'Super admin' : 'Admin'}</p>
          </div>
          <button onClick={onLogout} className="flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 lg:mt-2 lg:w-full"><LogOut size={16} />Déconnexion</button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-10">{page}</main>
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
    { label: 'Clients dans la base', value: s.clients, sub: `${s.imported} importés · ${s.with_password} avec mot de passe` },
    { label: 'Cartes actives', value: s.active_cards, sub: 'selon le fournisseur' },
    { label: 'Clients connectés (7 j)', value: s.logins_7d, sub: `${s.codes_7d} TWIST CODE affichés` },
    { label: 'Mots de passe ratés (24 h)', value: s.fails_24h, sub: `${s.blocked} accès bloqués`, warn: s.fails_24h > 10 },
    { label: 'Marchands en ligne', value: s.merchants, sub: s.merchants ? 'gérés ici' : 'liste du code (à importer)' },
  ] : []
  return (
    <div>
      <Header eyebrow="Admin" title="Tableau de bord" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {tiles.map(t => (
          <div key={t.label} className="surface p-5">
            <p className="text-sm muted">{t.label}</p>
            <p className={`mt-1 text-3xl font-extrabold tabular-nums tracking-tight ${t.warn ? 'text-twist-magenta' : ''}`}>{t.value}</p>
            <p className="mt-1 text-xs muted">{t.sub}</p>
          </div>
        ))}
        {!s && Array.from({ length: 5 }).map((_, i) => <div key={i} className="surface h-28 animate-pulse" />)}
      </div>
      <section className="surface mt-6 p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Dernières actions des clients</h2><a href="#admin/journal" className="text-sm font-semibold underline">Tout le journal</a></div>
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
          {showClient && a.client_id && <a href={`#admin/clients/${a.client_id}`} className="font-semibold hover:underline">{[a.first_name, a.last_name].filter(Boolean).join(' ') || a.email || `Client ${a.client_id}`}</a>}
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
  useEffect(() => {
    const id = setTimeout(async () => {
      const r = await api<{ items: Row[]; more: boolean }>(`/api/admin/clients?q=${encodeURIComponent(q)}&page=${page}`)
      if (r.ok) { setItems(r.data.items); setMore(r.data.more) }
    }, 250)
    return () => clearTimeout(id)
  }, [q, page, tick])
  return (
    <div>
      <Header eyebrow="Admin" title="Clients" />
      <ImportPanel isSuper={isSuper} onDone={refresh} />
      <div className="relative mb-4 max-w-md">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 muted" />
        <input className="input pl-11" placeholder="Nom, courriel, téléphone, no de prêt ou de carte" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} aria-label="Rechercher un client" />
      </div>
      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="text-xs tracking-wide uppercase muted"><tr className="border-b border-plum-900/8 dark:border-white/8">
            <th className="px-5 py-3 font-semibold">Client</th><th className="px-3 py-3 font-semibold">Carte</th><th className="px-3 py-3 font-semibold">Disponible / limite</th><th className="px-3 py-3 font-semibold">Accès</th><th className="px-3 py-3 font-semibold">Dernière connexion</th><th />
          </tr></thead>
          <tbody>
            {items?.map(c => (
              <tr key={c.id} className="cursor-pointer border-b border-plum-900/6 last:border-0 hover:bg-plum-50/60 dark:border-white/6 dark:hover:bg-white/4" onClick={() => { location.hash = `admin/clients/${c.id}` }}>
                <td className="px-5 py-3"><a href={`#admin/clients/${c.id}`} className="font-semibold hover:underline" onClick={e => e.stopPropagation()}>{[c.first_name, c.last_name].filter(Boolean).join(' ') || '—'}</a><p className="text-xs muted">{c.email || '—'} · {phone(c.phone_last10)}</p></td>
                <td className="px-3 py-3"><p className="font-mono text-xs">{cardNo(c.card_number)}</p><p className="text-xs muted">{c.product_description || '—'}</p></td>
                <td className="px-3 py-3 tabular-nums">{money(c.available_credit)} <span className="muted">/ {money(c.credit_limit)}</span></td>
                <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{c.blocked ? <Badge tone="orange">Bloqué</Badge> : <Badge tone="green">Actif</Badge>}{c.has_password ? <Badge tone="plum">Mot de passe</Badge> : <Badge tone="gray">SMS seulement</Badge>}{c.source === 'import_ac' && <Badge tone="gray">Importé</Badge>}</div></td>
                <td className="px-3 py-3 text-xs muted">{fmtDate(c.last_login_at)}</td>
                <td className="px-3 py-3"><ChevronRight size={16} className="muted" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {items && !items.length && <div className="p-6"><Empty>{q ? 'Aucun client ne correspond.' : 'Aucun client dans la base pour l’instant.'}</Empty></div>}
        {!items && <div className="p-10 text-center muted">Chargement…</div>}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost !min-h-10" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Précédent</button>
        <button className="btn-ghost !min-h-10" disabled={!more} onClick={() => setPage(p => p + 1)}>Suivant</button>
      </div>
    </div>
  )
}


type ImportJob = { running: boolean; total: number; done: number; created: number; updated: number; withCard: number; noStatus: number; statusToday: number; skipped: number; errors: number; lastError?: string; label?: string; startedAt: string; finishedAt?: string; by?: string; cancel?: boolean }

function ImportPanel({ isSuper, onDone }: { isSuper: boolean; onDone: () => void }) {
  const [job, setJob] = useState<ImportJob | null>(null)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const load = useCallback(async () => { const r = await api<{ job: ImportJob | null }>('/api/admin/clients/import'); if (r.ok) setJob(r.data.job) }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!job?.running) return
    const t = setInterval(async () => { const r = await api<{ job: ImportJob | null }>('/api/admin/clients/import'); if (r.ok) { setJob(r.data.job); if (!r.data.job?.running) onDone() } }, 2000)
    return () => clearInterval(t)
  }, [job?.running, onDone])
  const onFile = async (f: File) => {
    setMsg('')
    const text = await f.text()
    let body: Record<string, unknown>
    if (/\.json$/i.test(f.name)) {
      try { const j = JSON.parse(text); body = { contacts: Array.isArray(j) ? j : j.contacts, label: f.name } } catch { setMsg('Fichier JSON illisible.'); return }
    } else body = { csv: text, label: f.name }
    const r = await api<{ job: ImportJob; error?: string }>('/api/admin/clients/import', body)
    if (r.ok) { setJob(r.data.job); setOpen(false) }
    else setMsg(r.status === 409 ? 'Un import est déjà en cours.' : r.status === 413 ? 'Fichier trop gros (2 Mo max).' : r.status === 403 ? 'Réservé au super admin.' : 'Aucun contact valide dans ce fichier.')
  }
  const pct = job ? Math.round((job.done / Math.max(1, job.total)) * 100) : 0
  if (!isSuper && !job) return null
  return (
    <section className="surface mb-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="h2">Importer des clients</h2>
          <p className="text-sm muted">Crée un compte pour chaque contact (courriel, téléphone, prénom, nom) et copie sa carte depuis le status server, en lecture seule.</p>
        </div>
        {isSuper && !job?.running && <button className="btn-dark" onClick={() => setOpen(o => !o)}>Choisir un fichier</button>}
        {isSuper && job?.running && <button className="btn-ghost" onClick={async () => { await api('/api/admin/clients/import/cancel', {}); load() }}>Arrêter</button>}
      </div>
      {open && (
        <div className="mt-4 rounded-2xl bg-plum-900/4 p-4 text-sm dark:bg-white/5">
          <label htmlFor="impf" className="label">Fichier JSON (fourni par Claude) ou CSV avec les colonnes email, phone, firstName, lastName</label>
          <input id="impf" type="file" accept=".json,.csv,text/csv,application/json" className="mt-2 block" onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
        </div>
      )}
      {msg && <p role="alert" className="mt-3 text-sm font-semibold text-twist-magenta">{msg}</p>}
      {job && (
        <div className="mt-4" role="status">
          <div className="flex justify-between text-sm"><span className="font-semibold">{job.running ? `Import en cours${job.label ? ` : ${job.label}` : ''}` : `Dernier import${job.label ? ` : ${job.label}` : ''}`}</span><span className="tabular-nums muted">{job.done} / {job.total}</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-plum-900/8 dark:bg-white/10"><div className="h-full bg-twist-orange transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2 text-sm muted">
            {job.created} comptes créés · {job.updated} déjà présents, complétés · {job.withCard} avec carte copiée · {job.noStatus} sans fiche au status server
            {job.statusToday ? ` · ${job.statusToday} mis à jour aujourd’hui par le serveur` : ''}{job.errors ? ` · ${job.errors} erreurs` : ''}
            {!job.running && job.finishedAt ? ` · terminé le ${fmtDate(job.finishedAt)}` : ''}
          </p>
          {job.running && <p className="mt-1 text-xs muted">Environ {Math.ceil(((job.total - job.done) * 2) / 60)} min restantes. Gardez cette page ouverte : elle empêche le serveur gratuit de s’endormir.</p>}
        </div>
      )}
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
  const c = d.client; const loan = d.loans[0]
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
      <a href="#admin/clients" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold muted hover:underline"><ArrowLeft size={16} />Clients</a>
      <Header eyebrow={`Client #${c.id}`} title={name}>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary !min-h-10" onClick={impersonate}><Eye size={16} />Voir comme le client</button>{c.blocked ? <Badge tone="orange">Accès bloqué</Badge> : <Badge tone="green">Accès actif</Badge>}{c.has_password ? <Badge tone="plum">Mot de passe créé</Badge> : <Badge tone="gray">Connexion SMS seulement</Badge>}</div>
      </Header>
      {msg && <p className="mb-4 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">{msg}</p>}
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
          {loan?.raw && <button className="mt-3 text-sm font-semibold underline" onClick={() => setRaw(r => !r)}>{raw ? 'Masquer' : 'Voir'} les données brutes du fournisseur</button>}
          {raw && <pre className="mt-3 max-h-80 overflow-auto rounded-2xl bg-plum-950 p-4 text-xs text-plum-50">{JSON.stringify(loan.raw, null, 2)}</pre>}
        </section>
      </div>
      <section className="surface mt-6 p-5 sm:p-6">
        <h2 className="h2">Champs de la fiche SuiteDash</h2>
        <p className="mb-3 text-sm muted">Les mêmes champs qu’ActiveCampaign envoie aujourd’hui dans le contact SuiteDash, remplis à partir du status server.</p>
        <Dl rows={[
          ['desc', loan?.product_description], ['exp', loan?.contract_expiration], ['product', loan?.product_code],
          ['limit', loan ? money(loan.credit_limit) : null], ['balance', loan ? money(loan.balance) : null], ['status', loan?.card_state ?? loan?.raw?.state],
          ['available_credit', loan ? money(loan.available_credit) : null], ['Loan ID', loan?.loan_id], ['User ID', c.fin_user_id],
          ['Contact ActiveCampaign', c.ac_contact_id ? `#${c.ac_contact_id}` : null], ['Importé le', c.imported_at ? fmtDate(c.imported_at) : null],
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
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={type === k} onClick={() => { setType(k); setPage(0) }} className={`rounded-full px-4 py-2 text-sm font-semibold ${type === k ? 'bg-plum-800 text-white' : 'bg-plum-900/5 dark:bg-white/8'}`}>{l}</button>)}
      </div>
      <section className="surface p-5 sm:p-6">{items ? (items.length ? <ActivityList items={items} showClient /> : <Empty>Rien à afficher.</Empty>) : <p className="muted">Chargement…</p>}</section>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost !min-h-10" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Plus récent</button>
        <button className="btn-ghost !min-h-10" disabled={!more} onClick={() => setPage(p => p + 1)}>Plus ancien</button>
      </div>
    </div>
  )
}

/* ---------------- Marchands ---------------- */
type MRow = { id: string; data: Merchant; active: boolean; sort: number; updated_at: string }
const blankMerchant = (): Merchant => ({ id: '', name: '', domain: '', url: 'https://', category: 'mode', payment: true, perks: true, color: '#ffffff', ink: '#1c1c1c', short: { fr: '', en: '' }, description: '' })

function Merchants({ isSuper }: { isSuper: boolean }) {
  const [items, setItems] = useState<MRow[] | null>(null)
  const [edit, setEdit] = useState<null | { row: Partial<MRow>; data: Merchant }>(null)
  const [msg, setMsg] = useState('')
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
  const del = async (m: MRow) => { if (!confirm(`Supprimer ${m.data.name}?`)) return; await api(`/api/admin/merchants/${m.id}/delete`, {}); load() }
  const cat = (id: string) => categories.find(c => c.id === id)?.fr ?? id
  return (
    <div>
      <Header eyebrow="Admin" title="Marchands">
        <button className="btn-primary" onClick={() => setEdit({ row: { active: true, sort: 100 }, data: blankMerchant() })}><Plus size={18} />Ajouter un marchand</button>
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
        <p className="mb-4 text-sm muted">Dès qu’un marchand est dans la base, l’app n’affiche que ceux de la base. <button className="font-semibold underline" onClick={importCode}>Importer les marchands du code qui manquent</button></p>
      )}
      {!!items?.length && (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs tracking-wide uppercase muted"><tr className="border-b border-plum-900/8 dark:border-white/8"><th className="px-5 py-3">Marchand</th><th className="px-3 py-3">Catégorie</th><th className="px-3 py-3">Options</th><th className="px-3 py-3">Ordre</th><th className="px-3 py-3">En ligne</th><th /></tr></thead>
            <tbody>
              {items.map(m => (
                <tr key={m.id} className="border-b border-plum-900/6 last:border-0 dark:border-white/6">
                  <td className="px-5 py-3"><p className="font-semibold">{m.data.name}</p><a className="text-xs underline muted" href={m.data.url} target="_blank" rel="noreferrer">{m.data.domain || m.data.url}</a></td>
                  <td className="px-3 py-3">{cat(m.data.category)}</td>
                  <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{m.data.payment && <Badge tone="green">Paiement</Badge>}{m.data.perks && <Badge tone="orange">Avantages</Badge>}</div></td>
                  <td className="px-3 py-3 tabular-nums">{m.sort}</td>
                  <td className="px-3 py-3"><Toggle checked={m.active} onChange={() => toggle(m)} label={`${m.data.name} en ligne`} /></td>
                  <td className="px-3 py-3"><div className="flex justify-end gap-1">
                    <button className="grid h-9 w-9 place-items-center rounded-xl hover:bg-plum-900/5" aria-label={`Modifier ${m.data.name}`} onClick={() => setEdit({ row: m, data: { ...blankMerchant(), ...m.data } })}><Pencil size={16} /></button>
                    {isSuper && <button className="grid h-9 w-9 place-items-center rounded-xl text-twist-magenta hover:bg-plum-900/5" aria-label={`Supprimer ${m.data.name}`} onClick={() => del(m)}><Trash2 size={16} /></button>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <MerchantForm init={edit} onClose={() => setEdit(null)} onSave={save} />}
    </div>
  )
}

function MerchantForm({ init, onClose, onSave }: { init: { row: Partial<MRow>; data: Merchant }; onClose: () => void; onSave: (d: Merchant, active: boolean, sort: number) => void }) {
  const [d, setD] = useState<Merchant>(init.data)
  const [active, setActive] = useState(init.row.active !== false)
  const [sort, setSort] = useState(init.row.sort ?? 100)
  const set = <K extends keyof Merchant>(k: K, v: Merchant[K]) => setD(x => ({ ...x, [k]: v }))
  const valid = d.name.trim() && /^https?:\/\/\S+\.\S+/.test(d.url)
  const field = (id: string, label: string, el: ReactNode) => <div><label htmlFor={id} className="label">{label}</label>{el}</div>
  return (
    <Modal open onClose={onClose} title={init.row.id ? `Modifier ${init.data.name}` : 'Nouveau marchand'} wide>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); if (valid) onSave({ ...d, domain: d.domain || d.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '') }, active, sort) }}>
        {field('mn', 'Nom', <input id="mn" className="input" value={d.name} onChange={e => set('name', e.target.value)} />)}
        {field('mu', 'Adresse du site', <input id="mu" className="input" value={d.url} onChange={e => set('url', e.target.value)} />)}
        {field('mc', 'Catégorie', <select id="mc" className="input" value={d.category} onChange={e => set('category', e.target.value as Merchant['category'])}>{categories.map(c => <option key={c.id} value={c.id}>{c.fr}</option>)}</select>)}
        {field('ml', 'Logo (adresse https d’une image, optionnel)', <input id="ml" className="input" value={d.logoUrl ?? ''} onChange={e => set('logoUrl', e.target.value || undefined)} placeholder="https://…/logo.png" />)}
        {field('sf', 'Accroche (français)', <input id="sf" className="input" value={d.short.fr} onChange={e => set('short', { ...d.short, fr: e.target.value })} />)}
        {field('se', 'Accroche (anglais)', <input id="se" className="input" value={d.short.en} onChange={e => set('short', { ...d.short, en: e.target.value })} />)}
        <div className="sm:col-span-2">{field('md', 'Description', <textarea id="md" rows={4} className="input py-3" value={d.description} onChange={e => set('description', e.target.value)} />)}</div>
        {field('co', 'Couleur de la tuile', <input id="co" type="color" className="input h-12 p-1" value={d.color} onChange={e => set('color', e.target.value)} />)}
        {field('ci', 'Couleur du texte', <input id="ci" type="color" className="input h-12 p-1" value={d.ink} onChange={e => set('ink', e.target.value)} />)}
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Accepte le paiement TWIST<Toggle checked={d.payment} onChange={v => set('payment', v)} label="Paiement" /></label>
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">Offre des avantages<Toggle checked={d.perks} onChange={v => set('perks', v)} label="Avantages" /></label>
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-plum-900/4 p-3 text-sm font-medium dark:bg-white/5">En ligne dans l’app<Toggle checked={active} onChange={setActive} label="En ligne" /></label>
        {field('so', 'Ordre d’affichage (plus petit = plus haut)', <input id="so" type="number" className="input" value={sort} onChange={e => setSort(Number(e.target.value))} />)}
        <div className="flex items-end justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={!valid}>Enregistrer</button></div>
      </form>
    </Modal>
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
              <td className="px-3 py-3 text-right"><button className="grid h-9 w-9 place-items-center rounded-xl hover:bg-plum-900/5" aria-label={`Modifier ${a.email}`} onClick={() => setEdit({ id: a.id, email: a.email, name: a.name ?? '', role: a.role, disabled: a.disabled, password: '' })}><Pencil size={16} /></button></td>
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
