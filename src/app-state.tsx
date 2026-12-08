import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'fr' | 'en'
export type Theme = 'light' | 'dark' | 'system'

export const ROUTES = [
  'accueil', 'carte', 'twist-code', 'recompenses', 'marchands', 'avance-de-fonds',
  'transfert-de-solde', 'documents', 'support', 'profil', 'securite', 'appareils', 'installer',
] as const
export type Route = (typeof ROUTES)[number]

function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* stockage indisponible */ }
}

function routeFromHash(): Route {
  const h = location.hash.replace('#', '') as Route
  return (ROUTES as readonly string[]).includes(h) ? h : 'accueil'
}

type Ctx = {
  lang: Lang; setLang: (l: Lang) => void
  theme: Theme; setTheme: (t: Theme) => void
  authed: boolean; signIn: (remember: boolean) => void; signOut: () => void
  route: Route; go: (r: Route) => void
  twistCodeUnlockedUntil: number; unlockTwistCode: () => void
  toast: string | null; showToast: (m: string) => void
}
const AppCtx = createContext<Ctx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangS] = useState<Lang>(() => read('tw.lang', 'fr'))
  const [theme, setThemeS] = useState<Theme>(() => read('tw.theme', 'system'))
  const [authed, setAuthed] = useState<boolean>(() => read('tw.auth', false) || (() => { try { return sessionStorage.getItem('tw.auth') === '1' } catch { return false } })())
  const [route, setRoute] = useState<Route>(routeFromHash)
  const [twistCodeUnlockedUntil, setUnlock] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const on = () => { setRoute(routeFromHash()); window.scrollTo({ top: 0 }) }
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
    if (remember) write('tw.auth', true)
    try { sessionStorage.setItem('tw.auth', '1') } catch { /* */ }
  }, [])
  const signOut = useCallback(() => {
    setAuthed(false); write('tw.auth', false)
    try { sessionStorage.removeItem('tw.auth') } catch { /* */ }
    location.hash = ''
  }, [])
  const go = useCallback((r: Route) => { location.hash = r }, [])
  const unlockTwistCode = useCallback(() => setUnlock(Date.now() + 60_000), [])
  const showToast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 2600) }, [])

  const value = useMemo(() => ({ lang, setLang, theme, setTheme, authed, signIn, signOut, route, go, twistCodeUnlockedUntil, unlockTwistCode, toast, showToast }),
    [lang, setLang, theme, setTheme, authed, signIn, signOut, route, go, twistCodeUnlockedUntil, unlockTwistCode, toast, showToast])
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export function useApp() {
  const c = useContext(AppCtx)
  if (!c) throw new Error('AppProvider manquant')
  return c
}

/** Traduction en ligne : t('Bonjour', 'Hello') */
export function useT() {
  const { lang } = useApp()
  return useCallback((fr: string, en: string) => (lang === 'fr' ? fr : en), [lang])
}

export function money(n: number, lang: Lang) {
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(n)
}
