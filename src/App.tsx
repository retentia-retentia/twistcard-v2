import { AppProvider, useApp } from './app-state'
import { Shell } from './components/Shell'
import { CardPage, TwistCodePage } from './pages/Card'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { Merchants } from './pages/Merchants'
import { Install, Profile } from './pages/Profile'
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
      case 'marchands': return <Merchants />
      case 'avance-de-fonds': return <CashAdvance />
      case 'transfert-de-solde': return <BalanceTransfer />
      case 'documents': return <Documents />
      case 'support': return <Support />
      case 'profil': case 'securite': case 'appareils': return <Profile />
      case 'installer': return <Install />
      default: return <Home />
    }
  })()
  return <Shell>{page}</Shell>
}

export default function App() {
  return <AppProvider><Router /></AppProvider>
}
