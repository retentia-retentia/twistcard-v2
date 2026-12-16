import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
// L'admin est chargé à part (fichier séparé) : les clients ne le téléchargent jamais.
const AdminApp = lazy(() => import('./admin/Admin').then(m => ({ default: m.AdminApp })))
const Spinner = () => <div className="grid min-h-dvh place-items-center"><span className="h-8 w-8 animate-spin rounded-full border-2 border-twist-orange border-t-transparent" /></div>
import { Checkout } from './pay/Checkout'
import { ExternalCheckout, parseExtHash } from './pay/ExternalCheckout'
import { AppProvider, useApp } from './app-state'
import { Shell } from './components/Shell'
import { CardPage, TwistCodePage } from './pages/Card'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { BenefitPage } from './pages/Benefit'
import { Merchants } from './pages/Merchants'
import { Profile } from './pages/Profile'
import { Rewards } from './pages/Rewards'
import { BalanceTransfer, CashAdvance, Documents, Support } from './pages/Services'

function Router() {
  const { authed, ready, route } = useApp()
  if (!ready) return <div className="grid min-h-dvh place-items-center"><span className="h-8 w-8 animate-spin rounded-full border-2 border-twist-orange border-t-transparent" /></div>
  if (!authed) return <Login />
  const page = (() => {
    switch (route) {
      case 'carte': return <CardPage />
      case 'twist-code': return <TwistCodePage />
      case 'recompenses': return <Rewards />
      case 'avantages': return <BenefitPage />
      case 'marchands': return <Merchants />
      case 'avance-de-fonds': return <CashAdvance />
      case 'transfert-de-solde': return <BalanceTransfer />
      case 'documents': return <Documents />
      case 'support': return <Support />
      case 'profil': case 'securite': case 'appareils': return <Profile />
      default: return <Home />
    }
  })()
  return <Shell>{page}</Shell>
}

const isAdminHash = () => /^#admin(\/|$)/.test(window.location.hash)
const payId = () => window.location.hash.match(/^#payer\/(tx_[\w-]+)/)?.[1] ?? null

export default function App() {
  const [admin, setAdmin] = useState(isAdminHash)
  const [pay, setPay] = useState(payId)
  const [hash, setHash] = useState(() => window.location.hash)
  const ext = useMemo(() => parseExtHash(hash), [hash])
  useEffect(() => {
    const on = () => { setAdmin(isAdminHash()); setPay(payId()); setHash(window.location.hash) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  if (pay) return <Checkout id={pay} />
  if (ext) return <ExternalCheckout p={ext} />
  if (admin) return <Suspense fallback={<Spinner />}><AdminApp /></Suspense>
  return <AppProvider><Router /></AppProvider>
}
