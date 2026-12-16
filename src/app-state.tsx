import { api, hydrate, merchants, session, type Merchant } from './data'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'fr' | 'en'
export type Theme = 'light' | 'dark' | 'system'

export const ROUTES = [
  'accueil', 'carte', 'twist-code', 'recompenses', 'marchands', 'avance-de-fonds',
  'transfert-de-solde', 'documents', 'support', 'profil', 'securite', 'appareils', 'avantages',
] as const
export type Route = (typeof ROUTES)[number]

function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* stockage indisponible */ }
}

/** #route, ou #route/param (ex. #avantages/assistance-routiere), ou #route/param/ancre. */
function parseHash(): { route: Route; param: string | null; anchor: string | null } {
  const [r, param = null, anchor = null] = location.hash.replace('#', '').split('/')
  return (ROUTES as readonly string[]).includes(r) ? { route: r as Route, param, anchor } : { route: 'accueil', param: null, anchor: null }
}

type Ctx = {
  lang: Lang; setLang: (l: Lang) => void
  theme: Theme; setTheme: (t: Theme) => void
  authed: boolean; ready: boolean; live: boolean
  signIn: (remember: boolean) => void; signInReal: (me: any) => void; signOut: () => void
  route: Route; param: string | null; go: (r: Route) => void
  twistCodeUnlockedUntil: number; unlockTwistCode: () => void
  toast: string | null; showToast: (m: string) => void
}
const AppCtx = createContext<Ctx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangS] = useState<Lang>(() => read('tw.lang', 'fr'))
  const [theme, setThemeS] = useState<Theme>(() => read('tw.theme', 'system'))
  const [authed, setAuthed] = useState<boolean>(() => read('tw.auth', false) || (() => { try { return sessionStorage.getItem('tw.auth') === '1' } catch { return false } })())
  const [loc, setLoc] = useState(() => {
    // Ouverture de l'app (nouvel onglet ou relance) : on ne rouvre jamais sur Paramètres, on part de l'Accueil.
    try {
      if (!sessionStorage.getItem('tw.open')) {
        sessionStorage.setItem('tw.open', '1')
        if (/^#(profil|securite|appareils)(\/|$)/.test(location.hash)) history.replaceState(null, '', '#accueil')
      }
    } catch { /* stockage indisponible */ }
    return parseHash()
  })
  const { route, param } = loc
  const [ready, setReady] = useState(false)
  const [live, setLive] = useState(false)

  // Mode réel : si l'API répond, on reprend la session du client (cookie) ; sinon on reste en démo.
  useEffect(() => {
    (async () => {
      const cfg = await api<{ live: boolean }>('/api/config')
      if (cfg.ok && cfg.data.live) {
        session.live = true; setLive(true)
        // Marchands gérés dans l'admin (si la liste en base n'est pas vide)
        const ml = await api<{ merchants: Partial<Merchant>[] }>('/api/merchants')
        if (ml.ok && ml.data.merchants?.length) merchants.splice(0, merchants.length, ...ml.data.merchants.map((m: Partial<Merchant>) => ({ short: { fr: '', en: '' }, description: '', color: '#ffffff', ink: '#1c1c1c', domain: '', payment: true, perks: false, ...m } as Merchant)))
        const me = await api('/api/me')
        if (me.ok) { hydrate(me.data); setAuthed(true) }
        else if (!read('tw.demo', false)) setAuthed(false)
      }
      setReady(true)
    })()
  }, [])
  const [twistCodeUnlockedUntil, setUnlock] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const on = () => {
      const next = parseHash()
      setLoc(prev => (prev.route === next.route && prev.param === next.param && prev.anchor === next.anchor ? prev : next))
      // Ancre dans la page (ex. #avantages/assistance-routiere/territoire-couvert) : on y défile, sinon retour en haut.
      if (next.anchor) setTimeout(() => document.getElementById(next.anchor!)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
      else window.scrollTo({ top: 0 })
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const viewer = root.getAttribute('data-theme')
      const dark = theme === 'dark' || (theme === 'system' && (viewer ? viewer === 'dark' : mq.matches))
      root.classList.toggle('dark', dark)
    }
    apply(); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  useEffect(() => { document.documentElement.lang = lang }, [lang])

  const setLang = useCallback((l: Lang) => { setLangS(l); write('tw.lang', l) }, [])
  const setTheme = useCallback((t: Theme) => { setThemeS(t); write('tw.theme', t) }, [])
  const signIn = useCallback((remember: boolean) => {
    setAuthed(true)
    if (session.live) write('tw.demo', true)
    if (remember) write('tw.auth', true)
    try { sessionStorage.setItem('tw.auth', '1') } catch { /* */ }
  }, [])
  const signInReal = useCallback((me: any) => {
    hydrate(me); write('tw.demo', false); setAuthed(true)
  }, [])
  const signOut = useCallback(() => {
    write('tw.auth', false); write('tw.demo', false)
    try { sessionStorage.removeItem('tw.auth') } catch { /* */ }
    if (session.impersonation) { const id = session.impersonation.clientId; api('/api/auth/logout', {}).finally(() => { location.hash = `admin/clients/${id}`; location.reload() }); return }
    if (session.real) { api('/api/auth/logout', {}).finally(() => { location.hash = ''; location.reload() }); return }
    setAuthed(false)
    location.hash = ''
  }, [])
  const go = useCallback((r: Route) => { location.hash = r }, [])
  const unlockTwistCode = useCallback(() => setUnlock(Date.now() + 60_000), [])
  const showToast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 2600) }, [])

  const value = useMemo(() => ({ lang, setLang, theme, setTheme, authed, ready, live, signIn, signInReal, signOut, route, param, go, twistCodeUnlockedUntil, unlockTwistCode, toast, showToast }),
    [lang, setLang, theme, setTheme, authed, ready, live, signIn, signInReal, signOut, route, param, go, twistCodeUnlockedUntil, unlockTwistCode, toast, showToast])
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export function useApp() {
  const c = useContext(AppCtx)
  if (!c) throw new Error('AppProvider manquant')
  return c
}

/** Traduction en ligne : t('Bonjour', 'Hello') */
export function useT() {
  // Hors de l'app client (espace admin), on reste en français.
  const lang = useContext(AppCtx)?.lang ?? 'fr'
  return useCallback((fr: string, en: string) => (lang === 'fr' ? fr : en), [lang])
}

export function money(n: number, lang: Lang) {
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(n)
}
