import { Lock, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Logo } from '../components/Logo'
import { api } from '../data'
import { Checkout, MerchantBand, TestBanner } from './Checkout'

/**
 * Paiement TWIST externe : #payer-ext/<marchand>?order=…&amount=…&currency=CAD&return=…&sig=…
 * Un site tiers envoie le client ici après une commande. Le serveur vérifie tout (montant, commande,
 * adresse de retour, signature, option activée) puis crée ou réutilise la transaction ; on affiche
 * ensuite le même formulaire sécurisé que la page de paiement hébergée.
 */
export type ExtParams = { slug: string; order: string; amount: string; currency: string; ret: string; sig: string }

export function parseExtHash(hash: string): ExtParams | null {
  const m = hash.match(/^#payer-ext\/([a-z0-9][a-z0-9-]{0,63})(?:\?(.*))?$/i)
  if (!m) return null
  const q = new URLSearchParams(m[2] ?? '')
  return { slug: m[1], order: q.get('order') ?? '', amount: q.get('amount') ?? '', currency: (q.get('currency') ?? 'CAD').toUpperCase(), ret: q.get('return') ?? '', sig: q.get('sig') ?? '' }
}

const ERRORS: Record<string, string> = {
  not_found: 'Ce marchand n’existe pas.',
  disabled: 'Le paiement TWIST externe n’est pas activé pour ce marchand.',
  live_disabled: 'Le paiement réel n’est pas encore offert pour ce marchand.',
  order: 'Le numéro de commande est absent ou invalide.',
  amount: 'Le montant est absent ou invalide (entre 0,01 $ et 10 000 $, 2 décimales au plus).',
  currency: 'Seuls les paiements en dollars canadiens (CAD) sont acceptés.',
  return_url: 'L’adresse de retour est absente ou invalide (https seulement).',
  return_domain: 'L’adresse de retour n’est pas sur le site du marchand.',
  signature: 'La signature du lien est invalide. Le lien a peut-être été modifié.',
  order_paid: 'Cette commande a déjà été payée.',
  rate: 'Trop de tentatives. Réessayez dans quelques minutes.',
}

type Mer = { id: string; name: string; url?: string; color?: string; ink?: string; mode: string }

export function ExternalCheckout({ p }: { p: ExtParams }) {
  const [mer, setMer] = useState<Mer | null>(null)
  const [tx, setTx] = useState<string | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    let live = true
    setTx(null); setErr(''); setMer(null)
    ;(async () => {
      const m = await api<Mer & { error?: string }>(`/api/pay/ext/${encodeURIComponent(p.slug)}`)
      if (!live) return
      if (!m.ok) { setErr(ERRORS[m.data?.error ?? ''] || 'Ce lien de paiement est invalide.'); return }
      setMer(m.data)
      const r = await api<{ id?: string; error?: string }>(`/api/pay/ext/${encodeURIComponent(p.slug)}/intent`, { order: p.order, amount: p.amount, currency: p.currency, return: p.ret, sig: p.sig || undefined })
      if (!live) return
      if (r.ok && r.data.id) setTx(r.data.id)
      else setErr(r.status === 429 ? ERRORS.rate : ERRORS[r.data?.error ?? ''] || 'Ce lien de paiement est invalide.')
    })()
    return () => { live = false }
  }, [p.slug, p.order, p.amount, p.currency, p.ret, p.sig])

  if (tx) return <Checkout id={tx} />
  const isTest = !mer || mer.mode !== 'live'
  return (
    <div className="flex min-h-dvh flex-col bg-plum-800">
      {isTest && <TestBanner />}
      <div className="grid flex-1 place-items-center p-4">
        <main className="surface w-full max-w-md p-6 sm:p-8">
          <div className="flex items-center justify-between"><Logo width={128} /><span className="flex items-center gap-1 text-xs font-semibold muted"><Lock size={14} />Paiement sécurisé</span></div>
          {mer && <MerchantBand name={mer.name} color={mer.color} ink={mer.ink} />}
          {!err && <p className="mt-8 text-center muted" aria-live="polite">Préparation du paiement…</p>}
          {err && (
            <div className="mt-6 grid gap-3 text-center" role="alert">
              <XCircle className="mx-auto text-twist-magenta" size={40} />
              <h1 className="h2">Paiement impossible</h1>
              <p className="text-sm muted">{err}</p>
              <p className="text-xs muted">Aucun montant n’a été réservé. Retournez sur le site du marchand pour recommencer.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
