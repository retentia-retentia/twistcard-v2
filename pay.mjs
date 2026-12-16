// Paiement TWIST pour les marchands externes (ex. Taiga Gym).
//
// 1) Le serveur du marchand crée une demande de paiement :
//      POST /api/pay/intents   Authorization: Bearer <clé du marchand>
//      { amount, currency?: "CAD", order_id, order_url?, description?, return_url }
//    → { id, status, checkout_url }
// 2) Le client est envoyé sur checkout_url (page hébergée ici, le marchand ne voit jamais la carte ni le TWIST CODE) :
//    numéro de carte + expiration + TWIST CODE (4 chiffres), puis code SMS au cellulaire du dossier.
// 3) Si tout est valide et que le crédit disponible moins la réserve couvre le montant, la transaction passe
//    « en attente d'approbation » et le montant est réservé. Le client revient sur return_url.
// 4) Un admin approuve ou refuse dans /#admin/transactions. Le marchand le voit par GET /api/pay/intents/:id
//    ou par webhook signé (HMAC-SHA256 dans l'en-tête X-Twist-Signature) si une adresse est configurée.
//
// available_credit vient du fournisseur et n'est JAMAIS modifié ici. La réserve est calculée :
//   somme des transactions « pending_approval » et « approved » (pas encore reflétées par le fournisseur).
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { pool, json, readBody, audit, limited, sha, syncByPhone, sendSms, checkSms, expiryMMYY, ALLOWED } from './api.mjs';

const CHECKOUT_MIN = 30;
export const RESERVING = ['pending_approval', 'approved'];

const SHOP_COLORS = {
  taigagym: ['#17191C', '#FF5A1F'], minoumaison: ['#C8643B', '#FBF4EA'], bureaubrio: ['#2F5D8C', '#E8DCCB'],
  gramme: ['#C6F135', '#111111'], cabriole: ['#FFD23F', '#24263A'], galerieetjardin: ['#2C4535', '#E8DCCB'],
  bivouac: ['#1F3B2D', '#FFFFFF'], souschef: ['#2F3B34', '#FBF8F3']
};
/** Adresses en ligne des 8 boutiques : remplacent les anciennes adresses locales (localhost) déjà importées dans la base. */
const SHOP_HOSTS = {
  taigagym: 'taigagym.vercel.app',
  minoumaison: 'minoumaison.vercel.app',
  bureaubrio: 'bureaubrio.vercel.app',
  gramme: 'gramme-boutique.vercel.app',
  cabriole: 'cabriole-boutique.vercel.app',
  galerieetjardin: 'galerieetjardin.vercel.app',
  bivouac: 'bivouac-boutique.vercel.app',
  souschef: 'souschef-boutique.vercel.app'
};

const SHOP_RENAMES = {
  minoumaison: ['Minou Maison', 'Moustache'],
  bureaubrio: ['Bureau Brio', 'Studio Brio'],
  galerieetjardin: ['Galerie & Jardin', 'Verano']
};
/** Bivouac et Sous-Chef : mêmes données que dans src/data.ts (twistShops). */
const NEW_SHOPS = [
  { id: 'bivouac', name: 'Bivouac', domain: 'bivouac-boutique.vercel.app', url: 'https://bivouac-boutique.vercel.app', category: 'loisirs', payment: true, perks: false, products: 48, color: '#1F3B2D', ink: '#FFFFFF',
    short: { fr: 'Votre camp de base. Camping et plein air.', en: 'Your base camp. Camping and outdoors.' },
    description: 'Tentes, réchauds, glacières et équipement de camping pour partir en forêt ou en camping sauvage, partout au Québec et au Canada. Livraison 15 $, gratuite dès 150 $.' },
  { id: 'souschef', name: 'Sous-Chef', domain: 'souschef-boutique.vercel.app', url: 'https://souschef-boutique.vercel.app', category: 'maison', payment: true, perks: false, products: 39, color: '#2F3B34', ink: '#FBF8F3',
    short: { fr: 'Votre aide en cuisine. Équipement de cuisine maison.', en: 'Your kitchen helper. Home kitchen equipment.' },
    description: 'Petits électros, rangement et ustensiles pour la cuisine de la maison, avec les mesures sur chaque fiche. Livraison 15 $, gratuite dès 150 $.' }
];

export async function migratePay() {
  await pool.query(`
    alter table merchants add column if not exists api_key_hash text;
    alter table merchants add column if not exists api_key_hint text;
    alter table merchants add column if not exists signing_secret text;
    alter table merchants add column if not exists webhook_url text;
    create table if not exists pay_tx (
      id               text primary key,
      merchant_id      text not null,
      amount           numeric(12,2) not null check (amount > 0),
      currency         text not null default 'CAD',
      order_id         text,
      order_url        text,
      description      text,
      return_url       text,
      status           text not null default 'created',
      client_id        bigint,
      loan_id          text,
      card_last4       text,
      available_at_auth numeric(12,2),
      reserved_at_auth  numeric(12,2),
      fail_count       int not null default 0,
      decline_reason   text,
      created_at       timestamptz not null default now(),
      expires_at       timestamptz not null default now() + interval '${CHECKOUT_MIN} minutes',
      authorized_at    timestamptz,
      decided_at       timestamptz,
      decided_by       bigint,
      decision_note    text,
      settled_at       timestamptz,
      ip               text,
      webhook_status   text
    );
    create index if not exists pay_tx_status_idx on pay_tx(status, created_at desc);
    create index if not exists pay_tx_loan_idx on pay_tx(loan_id);
    create index if not exists pay_tx_client_idx on pay_tx(client_id);
    create unique index if not exists merchants_key_idx on merchants(api_key_hash) where api_key_hash is not null;
    -- Paiement TWIST externe (lien propre au marchand, paramètres dans l'URL). Mode test seulement pour l'instant.
    alter table merchants add column if not exists ext_enabled boolean not null default false;
    alter table merchants add column if not exists ext_mode text not null default 'test';
    alter table pay_tx add column if not exists is_test boolean not null default false;
    alter table pay_tx add column if not exists source text not null default 'api';
    create index if not exists pay_tx_ext_order_idx on pay_tx(merchant_id, order_id) where source <> 'api';
  `);
  // Pas d'image de logo dans le listing : couleurs de marque des 6 boutiques (seulement si encore sur fond blanc par défaut).
  for (const [id, [color, ink]] of Object.entries(SHOP_COLORS)) {
    await pool.query(`update merchants set data = (data - 'logo' - 'logoUrl') || $2::jsonb where id=$1 and lower(coalesce(data->>'color','#ffffff'))='#ffffff'`, [id, JSON.stringify({ color, ink })]);
  }
  await pool.query(`update merchants set data = data - 'logo' - 'logoUrl' where data ? 'logo' or data ? 'logoUrl'`);
  for (const [id, host] of Object.entries(SHOP_HOSTS)) {
    await pool.query(`update merchants set data = data || $2::jsonb where id=$1 and data->>'url' like '%localhost%'`, [id, JSON.stringify({ domain: host, url: `https://${host}` })]);
  }
  // Nouveaux noms des boutiques (2026-12-13) : seulement si la fiche porte encore l'ancien nom. Adresses inchangées.
  for (const [id, [from, to]] of Object.entries(SHOP_RENAMES)) {
    await pool.query(`update merchants set data = jsonb_set(data, '{name}', to_jsonb($3::text)) where id=$1 and data->>'name'=$2`, [id, from, to]);
  }
  // Boutiques ajoutées après l'import initial : insérées si absentes (même forme que src/data.ts)
  for (const [i, m] of NEW_SHOPS.entries()) {
    await pool.query('insert into merchants (id, data, sort) values ($1,$2,$3) on conflict (id) do nothing', [m.id, m, 70 + i * 10]);
  }
}

/** Le fournisseur a appliqué l'achat : available_credit a baissé d'au moins le montant approuvé.
 *  On passe alors la transaction approuvée à "settled", ce qui libère la réserve (sinon l'achat compterait deux fois). */
export async function settleReflected(loanId, availableNow) {
  if (!loanId || availableNow == null || !Number.isFinite(Number(availableNow))) return 0;
  const avail = Number(availableNow);
  const { rows } = await pool.query(`select id, client_id, amount::float amount, available_at_auth::float base from pay_tx
    where loan_id=$1 and status='approved' and not is_test and available_at_auth is not null order by created_at`, [String(loanId)]);
  if (!rows.length) return 0;
  const base = rows[0].base;
  let cum = 0, n = 0;
  for (const t of rows) {
    cum += t.amount;
    if (avail > base - cum + 0.005) break;
    const u = await pool.query(`update pay_tx set status='settled', settled_at=now(),
      decision_note=coalesce(decision_note,'') || ' [auto : crédit mis à jour par le fournisseur]' where id=$1 and status='approved'`, [t.id]);
    if (u.rowCount) { n++; audit(t.client_id, 'admin_tx_settle', { tx: t.id, auto: true, available: avail }, null, null); }
  }
  return n;
}

export async function reservedFor(loanId) {
  if (!loanId) return 0;
  const r = await pool.query(`select coalesce(sum(amount),0)::float s from pay_tx where loan_id=$1 and status = any($2) and not is_test`, [String(loanId), RESERVING]);
  return Number(r.rows[0].s);
}

export function newMerchantKey() {
  const key = `tw_live_${randomBytes(24).toString('base64url')}`;
  return { key, hash: sha(key), hint: `${key.slice(0, 12)}…${key.slice(-4)}`, secret: randomBytes(32).toString('base64url') };
}

const digits = (v) => String(v || '').replace(/\D/g, '');
const mmyy = (v) => digits(expiryMMYY(v));
const safeEq = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const okUrl = (u) => !u || /^https?:\/\/[^\s"'<>]+$/i.test(String(u));
/** Carte active : état du fournisseur « active »; s'il manque, champs AC (status = active ou TWISTCARDUSER = YES). */
export function cardIsActive(cardState, acFields) {
  if (cardState) return /^active$/i.test(String(cardState));
  const af = acFields || {};
  return /^active$/i.test(String(af.status || '')) || /^yes$/i.test(String(af.twistcarduser || ''));
}
const money = (n) => Math.round(Number(n) * 100) / 100;

async function merchantFromKey(req) {
  const h = String(req.headers.authorization || '');
  if (!h.startsWith('Bearer ')) return null;
  const r = await pool.query('select id, data, active, signing_secret, webhook_url from merchants where api_key_hash=$1', [sha(h.slice(7).trim())]);
  const m = r.rows[0];
  return m && m.active ? m : null;
}

/** Vue publique d'une transaction (pour le marchand et la page de paiement). */
function publicTx(t, merchant) {
  return {
    id: t.id, status: t.status, amount: Number(t.amount), currency: t.currency, order_id: t.order_id, description: t.description,
    merchant: merchant ? { id: merchant.id, name: merchant.data?.name, url: merchant.data?.url } : { id: t.merchant_id },
    card_last4: t.card_last4 || null, created_at: t.created_at, authorized_at: t.authorized_at, decided_at: t.decided_at,
    decline_reason: t.decline_reason || null, expires_at: t.expires_at, test: !!t.is_test,
  };
}

export async function notifyMerchant(txId) {
  const t = (await pool.query('select * from pay_tx where id=$1', [txId])).rows[0];
  if (!t) return;
  const m = (await pool.query('select id, data, signing_secret, webhook_url from merchants where id=$1', [t.merchant_id])).rows[0];
  if (!m?.webhook_url || !m.signing_secret) return;
  const body = JSON.stringify({ type: `transaction.${t.status}`, test: !!t.is_test, data: publicTx(t, m), sent_at: new Date().toISOString() });
  const sig = createHmac('sha256', m.signing_secret).update(body).digest('hex');
  let status = 'failed';
  try {
    const r = await fetch(m.webhook_url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Twist-Signature': sig }, body, signal: AbortSignal.timeout(10_000) });
    status = r.ok ? `ok ${r.status}` : `http ${r.status}`;
  } catch (e) { status = `failed ${String(e.message).slice(0, 60)}`; }
  await pool.query('update pay_tx set webhook_status=$1 where id=$2', [status, txId]);
}

function returnUrl(t) {
  if (!t.return_url) return null;
  const u = new URL(t.return_url);
  if (t.source && t.source !== 'api') { // paiement externe : ?order=…&status=…&tx=…
    u.searchParams.set('order', t.order_id || '');
    u.searchParams.set('status', t.status);
    u.searchParams.set('tx', t.id);
    if (t.is_test) u.searchParams.set('test', '1');
    return u.toString();
  }
  u.searchParams.set('twist_tx', t.id);
  u.searchParams.set('twist_status', t.status);
  return u.toString();
}

async function loadTx(id) {
  const t = (await pool.query('select * from pay_tx where id=$1', [String(id)])).rows[0];
  if (t && ['created', 'otp_sent'].includes(t.status) && new Date(t.expires_at) < new Date()) {
    await pool.query(`update pay_tx set status='expired' where id=$1`, [t.id]);
    t.status = 'expired';
  }
  return t;
}

async function fail(t, reason, ip) {
  const r = await pool.query(`update pay_tx set fail_count=fail_count+1, decline_reason=$2 where id=$1 returning fail_count`, [t.id, reason]);
  audit(t.client_id ?? null, 'pay_fail', { tx: t.id, reason }, null, ip);
  if (r.rows[0].fail_count >= 5) {
    await pool.query(`update pay_tx set status='declined', decline_reason='too_many_attempts' where id=$1`, [t.id]);
    notifyMerchant(t.id).catch(() => {});
    return true;
  }
  return false;
}

/* ---------- Paiement TWIST externe ----------
 * Lien propre à chaque marchand : https://<app>/#payer-ext/<id-du-marchand>?order=<no>&amount=<montant>&currency=CAD&return=<url https>&sig=<signature>
 * - amount : montant en dollars, au plus 2 décimales (ex. 84.50), plafond EXT_MAX_AMOUNT.
 * - return : adresse https de retour, sur le domaine du marchand. Le client y revient avec ?order=…&status=…&tx=…(&test=1).
 * - sig : HMAC-SHA256 (hex) de "order|amount|currency" avec le secret de signature du marchand, amount écrit avec
 *         2 décimales (84.5 -> "84.50"). En test : facultative, mais vérifiée si présente. En réel : obligatoire.
 * Les transactions créées en test (is_test) ne réservent jamais le crédit réel et ne peuvent pas être « reflétées ». */
export const EXT_MAX_AMOUNT = 10_000;
const ORDER_RE = /^[A-Za-z0-9][A-Za-z0-9._:#/-]{0,63}$/;
export const extSignature = (secret, order, amount, currency) => createHmac('sha256', secret).update(`${order}|${amount}|${currency}`).digest('hex');
function merchantHost(mer) {
  let h = String(mer?.data?.domain || '').trim().toLowerCase();
  if (!h && mer?.data?.url) { try { h = new URL(mer.data.url).hostname.toLowerCase(); } catch { h = ''; } }
  return h.replace(/^www\./, '').replace(/\/.*$/, '');
}
/** Valide les paramètres d'un lien externe (sans base de données : testable). */
export function checkExtParams(mer, q) {
  if (!mer || !mer.active) return { error: 'not_found' };
  if (!mer.ext_enabled) return { error: 'disabled' };
  const mode = mer.ext_mode === 'live' ? 'live' : 'test';
  if (mode === 'live') return { error: 'live_disabled' }; // le mode réel n'est pas encore ouvert
  const order = String(q?.order ?? '').trim();
  if (!ORDER_RE.test(order)) return { error: 'order' };
  const raw = String(q?.amount ?? '').trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(raw)) return { error: 'amount' };
  const n = Number(raw);
  if (!(n > 0 && n <= EXT_MAX_AMOUNT)) return { error: 'amount' };
  const amount = n.toFixed(2);
  const currency = String(q?.currency || 'CAD').trim().toUpperCase();
  if (currency !== 'CAD') return { error: 'currency' };
  let u;
  try { u = new URL(String(q?.return ?? '').trim()); } catch { return { error: 'return_url' }; }
  if (u.protocol !== 'https:' || u.username || u.password || String(q.return).length > 500) return { error: 'return_url' };
  const host = merchantHost(mer), rh = u.hostname.toLowerCase();
  if (!host || !(rh === host || rh.endsWith(`.${host}`))) return { error: 'return_domain' };
  const sig = String(q?.sig ?? '').trim().toLowerCase();
  if (sig || mode === 'live') {
    if (!mer.signing_secret || !/^[0-9a-f]{64}$/.test(sig) || !safeEq(sig, extSignature(mer.signing_secret, order, raw, currency))) return { error: 'signature' };
  }
  return { ok: true, mode, order, amount, currency, returnUrl: u.toString(), signed: !!sig };
}
async function extMerchant(id) {
  return (await pool.query('select id, data, active, signing_secret, ext_enabled, ext_mode from merchants where id=$1', [id])).rows[0] || null;
}

export async function handlePay(req, res, url, ip) {
  const p = url.pathname;
  let m;

  /* ---- API marchand (clé secrète, de serveur à serveur) ---- */
  if (p === '/api/pay/intents' && req.method === 'POST') {
    const mer = await merchantFromKey(req);
    if (!mer) return json(res, 401, { error: 'invalid_api_key' });
    if (limited(`intent:${mer.id}`, 120, 3600_000)) return json(res, 429, { error: 'rate' });
    const b = await readBody(req, 20_000);
    const amount = money(b.amount);
    if (!(amount > 0 && amount <= 100_000)) return json(res, 400, { error: 'amount' });
    if (!b.return_url || !okUrl(b.return_url) || !okUrl(b.order_url)) return json(res, 400, { error: 'url' });
    const id = `tx_${randomBytes(12).toString('base64url')}`;
    const t = (await pool.query(`insert into pay_tx (id, merchant_id, amount, currency, order_id, order_url, description, return_url, ip)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [id, mer.id, amount, String(b.currency || 'CAD').toUpperCase().slice(0, 3), String(b.order_id || '').slice(0, 120) || null,
       b.order_url ? String(b.order_url).slice(0, 500) : null, String(b.description || '').slice(0, 300) || null, String(b.return_url).slice(0, 500), ip])).rows[0];
    audit(null, 'pay_intent', { tx: id, merchant: mer.id, amount }, null, ip);
    const host = String(req.headers.host || ''); const origin = `${req.headers['x-forwarded-proto'] || (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? 'http' : 'https')}://${host}`;
    return json(res, 201, { ...publicTx(t, mer), checkout_url: `${origin}/#payer/${id}` });
  }
  if ((m = p.match(/^\/api\/pay\/intents\/(tx_[\w-]+)$/)) && req.method === 'GET') {
    const mer = await merchantFromKey(req);
    if (!mer) return json(res, 401, { error: 'invalid_api_key' });
    const t = await loadTx(m[1]);
    if (!t || t.merchant_id !== mer.id) return json(res, 404, { error: 'not_found' });
    return json(res, 200, publicTx(t, mer));
  }

  /* ---- Paiement TWIST externe : lien propre au marchand, paramètres dans l'URL (mode test seulement) ---- */
  if ((m = p.match(/^\/api\/pay\/ext\/([a-z0-9-]{1,60})$/)) && req.method === 'GET') {
    const mer = await extMerchant(m[1]);
    if (!mer || !mer.active) return json(res, 404, { error: 'not_found' });
    if (!mer.ext_enabled) return json(res, 404, { error: 'disabled' });
    return json(res, 200, { id: mer.id, name: mer.data?.name, url: mer.data?.url, color: mer.data?.color || null, ink: mer.data?.ink || null, mode: mer.ext_mode === 'live' ? 'live' : 'test' });
  }
  if ((m = p.match(/^\/api\/pay\/ext\/([a-z0-9-]{1,60})\/intent$/)) && req.method === 'POST') {
    if (limited(`ext:ip:${ip}`, 60, 3600_000)) return json(res, 429, { error: 'rate' });
    const mer = await extMerchant(m[1]);
    const b = await readBody(req, 10_000);
    const v = checkExtParams(mer, b);
    if (!v.ok) { audit(null, 'pay_ext_refused', { merchant: m[1], error: v.error, order: String(b?.order ?? '').slice(0, 64) }, null, ip); return json(res, v.error === 'not_found' || v.error === 'disabled' ? 404 : 400, { error: v.error }); }
    const db = await pool.connect();
    let out;
    try {
      await db.query('begin');
      await db.query('select pg_advisory_xact_lock(hashtext($1))', [`ext:${mer.id}:${v.order}`]); // une création à la fois par commande
      const paid = (await db.query(`select id from pay_tx where merchant_id=$1 and order_id=$2 and source <> 'api' and status in ('pending_approval','approved','settled') limit 1`, [mer.id, v.order])).rows[0];
      if (paid) { await db.query('rollback'); audit(null, 'pay_ext_refused', { merchant: mer.id, error: 'order_paid', order: v.order, tx: paid.id }, null, ip); return json(res, 409, { error: 'order_paid' }); }
      const open = (await db.query(`select * from pay_tx where merchant_id=$1 and order_id=$2 and source <> 'api' and status in ('created','otp_sent') and expires_at > now() order by created_at desc`, [mer.id, v.order])).rows;
      const same = open.find(t => Number(t.amount).toFixed(2) === v.amount && t.currency === v.currency && t.return_url === v.returnUrl);
      if (same) out = { id: same.id, reused: true };
      else {
        // Même commande, autre montant : l'ancien lien ouvert est annulé (une seule demande active par commande).
        if (open.length) await db.query(`update pay_tx set status='cancelled', decline_reason='replaced' where id = any($1)`, [open.map(t => t.id)]);
        const id = `tx_${randomBytes(12).toString('base64url')}`;
        await db.query(`insert into pay_tx (id, merchant_id, amount, currency, order_id, return_url, ip, is_test, source) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [id, mer.id, v.amount, v.currency, v.order, v.returnUrl, ip, v.mode === 'test', v.mode === 'test' ? 'external_test' : 'external']);
        out = { id, reused: false };
      }
      await db.query('commit');
    } catch (e) { await db.query('rollback').catch(() => {}); throw e; } finally { db.release(); }
    if (!out.reused) audit(null, 'pay_intent', { tx: out.id, merchant: mer.id, amount: Number(v.amount), order: v.order, external: true, test: v.mode === 'test', signed: v.signed }, null, ip);
    return json(res, out.reused ? 200 : 201, { ...out, test: v.mode === 'test', signed: v.signed });
  }

  /* ---- Page de paiement hébergée (client) ---- */
  if ((m = p.match(/^\/api\/pay\/checkout\/(tx_[\w-]+)$/)) && req.method === 'GET') {
    const t = await loadTx(m[1]);
    if (!t) return json(res, 404, { error: 'not_found' });
    const mer = (await pool.query('select id, data from merchants where id=$1', [t.merchant_id])).rows[0];
    const out = publicTx(t, mer);
    out.return_url = ['created', 'otp_sent'].includes(t.status) ? null : returnUrl(t);
    out.cancel_url = t.return_url ? returnUrl({ ...t, status: 'cancelled' }) : null;
    if (t.source && t.source !== 'api') {
      out.external = true;
      out.merchant = { ...out.merchant, color: mer?.data?.color || null, ink: mer?.data?.ink || null };
    }
    if (t.status === 'otp_sent' && t.client_id) {
      const c = (await pool.query('select phone_last10 from clients where id=$1', [t.client_id])).rows[0];
      out.phone_last4 = c?.phone_last10?.slice(-4) ?? null;
    }
    return json(res, 200, out);
  }

  // Étape 1 : carte + expiration + TWIST CODE → envoi du code SMS
  if ((m = p.match(/^\/api\/pay\/checkout\/(tx_[\w-]+)\/card$/)) && req.method === 'POST') {
    const t = await loadTx(m[1]);
    if (!t) return json(res, 404, { error: 'not_found' });
    if (!['created', 'otp_sent'].includes(t.status)) return json(res, 409, { error: 'closed', status: t.status });
    if (limited(`paycard:ip:${ip}`, 20, 3600_000)) return json(res, 429, { error: 'rate' });
    const b = await readBody(req);
    const number = digits(b.number), exp = digits(b.exp), code = digits(b.twist_code);
    if (number.length < 12 || exp.length !== 4 || code.length !== 4) return json(res, 400, { error: 'input' });
    if (limited(`paycard:card:${number}`, 5, 900_000)) return json(res, 429, { error: 'rate' });
    const loan = (await pool.query(`select l.loan_id, l.client_id, l.contract_expiration, l.card_state, c.phone_last10, c.blocked, c.ac_fields
      from loans l join clients c on c.id=l.client_id where l.card_number=$1 order by l.synced_at desc limit 1`, [number])).rows[0];
    // Réponse identique pour carte inconnue, expiration fausse ou accès bloqué : on ne révèle rien.
    if (!loan || loan.blocked || mmyy(loan.contract_expiration) !== exp) {
      const closed = await fail(t, 'card', ip);
      return json(res, 402, { error: 'card', closed });
    }
    if (ALLOWED.length && !ALLOWED.includes(loan.phone_last10)) { await fail(t, 'card', ip); return json(res, 402, { error: 'card' }); }
    if (!cardIsActive(loan.card_state, loan.ac_fields)) {
      await pool.query(`update pay_tx set status='declined', decline_reason='card_inactive', client_id=$2, loan_id=$3, card_last4=$4 where id=$1`, [t.id, loan.client_id, loan.loan_id, number.slice(-4)]);
      audit(loan.client_id, 'pay_declined', { tx: t.id, reason: 'card_inactive' }, null, ip);
      notifyMerchant(t.id).catch(() => {});
      return json(res, 402, { error: 'card_inactive', closed: true });
    }
    if (limited(`send:ph:${loan.phone_last10}`, 3, 600_000)) return json(res, 429, { error: 'rate' });
    if (!(await sendSms(loan.phone_last10))) return json(res, 502, { error: 'sms' });
    // Le TWIST CODE est comparé à l'étape SMS : le serveur OTP ne donne les 4 chiffres qu'après un code SMS valide.
    await pool.query(`update pay_tx set status='otp_sent', client_id=$2, loan_id=$3, card_last4=$4, decline_reason=null where id=$1`,
      [t.id, loan.client_id, loan.loan_id, number.slice(-4)]);
    await pool.query(`insert into kv (k, v, updated_at) values ($1, $2, now()) on conflict (k) do update set v=excluded.v, updated_at=now()`,
      [`paycode:${t.id}`, JSON.stringify(sha(`${t.id}:${code}`))]);
    audit(loan.client_id, 'pay_otp_sent', { tx: t.id }, null, ip);
    return json(res, 200, { ok: true, phone_last4: loan.phone_last10.slice(-4) });
  }

  // Étape 2 : code SMS → vérif du TWIST CODE, du crédit disponible moins la réserve → en attente d'approbation
  if ((m = p.match(/^\/api\/pay\/checkout\/(tx_[\w-]+)\/confirm$/)) && req.method === 'POST') {
    const t = await loadTx(m[1]);
    if (!t) return json(res, 404, { error: 'not_found' });
    if (t.status !== 'otp_sent') return json(res, 409, { error: 'closed', status: t.status });
    const b = await readBody(req);
    const otp = digits(b.code);
    const c = (await pool.query('select id, phone_last10, blocked from clients where id=$1', [t.client_id])).rows[0];
    if (!c || c.blocked || otp.length < 4) return json(res, 400, { error: 'input' });
    if (limited(`verify:ph:${c.phone_last10}`, 5, 600_000) || limited(`verify:ip:${ip}`, 20, 3600_000)) return json(res, 429, { error: 'rate' });
    const v = await checkSms(c.phone_last10, otp);
    if (!v.ok) { const closed = await fail(t, 'otp', ip); return json(res, 401, { error: 'otp', closed }); }
    const want = (await pool.query('select v from kv where k=$1', [`paycode:${t.id}`])).rows[0]?.v;
    if (!want || !v.middle4 || !safeEq(want, sha(`${t.id}:${digits(v.middle4)}`))) {
      const closed = await fail(t, 'twist_code', ip);
      return json(res, 402, { error: 'twist_code', closed });
    }
    await pool.query('delete from kv where k=$1', [`paycode:${t.id}`]);
    // Données fraîches du fournisseur (lecture seule), puis contrôle du crédit
    await syncByPhone(c.phone_last10).catch(() => {});
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query('select pg_advisory_xact_lock(hashtext($1))', [`loan:${t.loan_id}`]); // une autorisation à la fois par carte
      const l = (await client.query('select l.available_credit, l.card_state, c.ac_fields from loans l join clients c on c.id=l.client_id where l.loan_id=$1', [t.loan_id])).rows[0];
      const reserved = Number((await client.query(`select coalesce(sum(amount),0)::float s from pay_tx where loan_id=$1 and status = any($2) and not is_test`, [t.loan_id, RESERVING])).rows[0].s);
      const available = Number(l?.available_credit ?? 0);
      const inactive = !l || !cardIsActive(l.card_state, l.ac_fields); // revérifiée après la synchro
      const ok = !inactive && available - reserved >= Number(t.amount);
      await client.query(`update pay_tx set status=$2, authorized_at=now(), available_at_auth=$3, reserved_at_auth=$4, decline_reason=$5 where id=$1`,
        [t.id, ok ? 'pending_approval' : 'declined', available, reserved, ok ? null : inactive ? 'card_inactive' : 'insufficient_credit']);
      await client.query('commit');
      audit(t.client_id, ok ? 'pay_authorized' : 'pay_declined', { tx: t.id, merchant: t.merchant_id, amount: Number(t.amount), available, reserved }, null, ip);
    } catch (e) { await client.query('rollback').catch(() => {}); throw e; } finally { client.release(); }
    notifyMerchant(t.id).catch(() => {});
    const done = await loadTx(t.id);
    return json(res, 200, { status: done.status, decline_reason: done.decline_reason, return_url: returnUrl(done) });
  }

  return json(res, 404, { error: 'not_found' });
}
