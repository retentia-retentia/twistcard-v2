import { CheckCircle2, Clock, Lock, ShieldCheck, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Logo } from '../components/Logo'
import { CodeInput } from '../components/ui'
import { api } from '../data'

type Tx = {
  id: string; status: string; amount: number; currency: string; order_id?: string; description?: string
  merchant: { id: string; name?: string; url?: string }; decline_reason?: string | null; expires_at: string
  return_url?: string | null; cancel_url?: string | null; phone_last4?: string | null
}
const money = (n: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(n)
const REASONS: Record<string, string> = {
  insufficient_credit: 'Le crédit disponible de la carte ne couvre pas ce montant.',
  card_inactive: 'Cette carte n’est pas active.',
  too_many_attempts: 'Trop d’essais. Le paiement a été annulé par sécurité.',
  admin: 'Le paiement a été refusé.',
}

/** Page de paiement TWIST hébergée : le marchand ne voit jamais la carte, le TWIST CODE ni le code SMS. */
export function Checkout({ id }: { id: string }) {
  const [tx, setTx] = useState<Tx | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [num, setNum] = useState(''); const [exp, setExp] = useState(''); const [code, setCode] = useState('')
  const [phone4, setPhone4] = useState<string | null>(null)
  const [key, setKey] = useState(0)

  const load = async () => {
    const r = await api<Tx>(`/api/pay/checkout/${id}`)
    if (!r.ok) { setTx(null); setErr('Ce lien de paiement est introuvable.'); return }
    setTx(r.data); if (r.data.phone_last4) setPhone4(r.data.phone_last4)
  }
  useEffect(() => { load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const fmtNum = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 14); return [d.slice(0, 3), d.slice(3, 7), d.slice(7, 10), d.slice(10)].filter(Boolean).join(' ') }
  const fmtExp = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }
  const valid = num.replace(/\D/g, '').length === 14 && /^\d{2}\/\d{2}$/.test(exp) && /^\d{4}$/.test(code)

  const sendCard = async (e: React.FormEvent) => {
    e.preventDefault(); if (!valid || busy) return
    setBusy(true); setErr('')
    const r = await api<{ phone_last4?: string; error?: string; closed?: boolean }>(`/api/pay/checkout/${id}/card`, { number: num, exp, twist_code: code })
    setBusy(false)
    if (r.ok) { setPhone4(r.data.phone_last4 ?? null); setKey(k => k + 1); return load() }
    if (r.data.closed) return load()
    setErr(r.status === 429 ? 'Trop d’essais. Réessayez dans quelques minutes.' : r.status === 502 ? 'Envoi du code SMS impossible pour le moment.' : 'Les informations de la carte ne correspondent pas.')
  }
  const confirm = async (otp: string) => {
    setBusy(true); setErr('')
    const r = await api<{ status?: string; error?: string; closed?: boolean }>(`/api/pay/checkout/${id}/confirm`, { code: otp })
    setBusy(false)
    if (r.ok || r.data.closed) return load()
    if (r.data.error === 'twist_code') { setErr('Le TWIST CODE ne correspond pas. Vérifiez-le et recommencez.'); setPhone4(null); setCode(''); return load() }
    setErr(r.status === 429 ? 'Trop d’essais. Réessayez dans quelques minutes.' : 'Code SMS invalide.'); setKey(k => k + 1)
  }

  const step = !tx ? 'none' : tx.status === 'created' || (tx.status === 'otp_sent' && !phone4) ? 'card' : tx.status === 'otp_sent' ? 'otp' : 'done'
  return (
    <div className="grid min-h-dvh place-items-center bg-plum-800 p-4">
      <main className="surface w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center justify-between"><Logo width={128} /><span className="flex items-center gap-1 text-xs font-semibold muted"><Lock size={14} />Paiement sécurisé</span></div>
        {!tx && <p className="mt-8 text-center muted">{err || 'Chargement…'}</p>}
        {tx && (
          <>
            <div className="mt-6 rounded-2xl bg-plum-900/4 p-4 dark:bg-white/5">
              <p className="text-sm muted">{tx.merchant.name || tx.merchant.id}{tx.order_id ? ` · commande ${tx.order_id}` : ''}</p>
              <p className="text-3xl font-extrabold tabular-nums tracking-tight">{money(tx.amount)}</p>
              {tx.description && <p className="mt-1 text-sm muted">{tx.description}</p>}
            </div>

            {step === 'card' && (
              <form className="mt-6 grid gap-4" onSubmit={sendCard} noValidate>
                <div><label htmlFor="cn" className="label">Numéro de la carte TWIST</label><input id="cn" inputMode="numeric" autoComplete="cc-number" className="input font-mono tracking-wider" placeholder="714 6156 ••• ••••" value={num} onChange={e => setNum(fmtNum(e.target.value))} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label htmlFor="ce" className="label">Expiration</label><input id="ce" inputMode="numeric" autoComplete="cc-exp" className="input font-mono" placeholder="MM/AA" value={exp} onChange={e => setExp(fmtExp(e.target.value))} /></div>
                  <div><label htmlFor="cc" className="label">TWIST CODE</label><input id="cc" inputMode="numeric" autoComplete="off" type="password" className="input font-mono tracking-[0.3em]" placeholder="••••" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} /></div>
                </div>
                {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
                <button className="btn-primary w-full" disabled={!valid || busy}>{busy ? 'Vérification…' : 'Continuer'}</button>
                <p className="flex items-start gap-2 text-xs muted"><ShieldCheck size={14} className="mt-0.5 shrink-0" />Un code SMS sera envoyé au cellulaire relié à la carte. Le marchand ne reçoit jamais ces informations.</p>
                {tx.cancel_url && <a href={tx.cancel_url} className="text-center text-sm font-semibold underline">Annuler et retourner chez {tx.merchant.name || 'le marchand'}</a>}
              </form>
            )}

            {step === 'otp' && (
              <div className="mt-6 grid gap-4 text-center">
                <p>Entrez le code envoyé par SMS au <span className="font-semibold">(•••) •••-{phone4}</span>.</p>
                <CodeInput key={key} onComplete={confirm} disabled={busy} />
                {busy && <p className="text-sm muted">Vérification du crédit disponible…</p>}
                {err && <p role="alert" className="text-sm font-semibold text-twist-magenta">{err}</p>}
                <button className="text-sm font-semibold underline" onClick={() => { setPhone4(null); setErr('') }}>Modifier la carte ou renvoyer un code</button>
              </div>
            )}

            {step === 'done' && (
              <div className="mt-6 grid gap-3 text-center">
                {tx.status === 'pending_approval' && <><Clock className="mx-auto text-twist-orange" size={40} /><h1 className="h2">Paiement autorisé, en attente d’approbation</h1><p className="text-sm muted">Le montant est réservé sur votre carte. {tx.merchant.name || 'Le marchand'} recevra la confirmation dès l’approbation par TWIST.</p></>}
                {(tx.status === 'approved' || tx.status === 'settled') && <><CheckCircle2 className="mx-auto text-emerald-600" size={40} /><h1 className="h2">Paiement approuvé</h1></>}
                {(tx.status === 'declined' || tx.status === 'expired' || tx.status === 'cancelled') && <><XCircle className="mx-auto text-twist-magenta" size={40} /><h1 className="h2">{tx.status === 'expired' ? 'Ce lien de paiement a expiré' : 'Paiement refusé'}</h1><p className="text-sm muted">{REASONS[tx.decline_reason || ''] || 'Aucun montant n’a été réservé.'}</p></>}
                {tx.return_url && <a href={tx.return_url} className="btn-primary mt-3 w-full">Retourner chez {tx.merchant.name || 'le marchand'}</a>}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
