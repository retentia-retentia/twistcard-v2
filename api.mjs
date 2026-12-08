// API de l'aperçu TWIST v2.
// Lit les données du twist-status-server (lecture seule) et utilise le serveur OTP existant pour les SMS.
// N'écrit JAMAIS dans le status server ni dans ActiveCampaign.
//
// Variables : DATABASE_URL, STATUS_GET_KEY (= GET_API_KEY du status server),
//             STATUS_URL (défaut https://twist-status-server.onrender.com),
//             OTP_URL (défaut https://twilio-otp-server.onrender.com),
//             ALLOWED_PHONES (optionnel : 10 chiffres séparés par des virgules ; si présent, seuls ces numéros peuvent se connecter)
import pg from 'pg';
import { randomBytes, createHash } from 'node:crypto';

const STATUS_URL = (process.env.STATUS_URL || 'https://twist-status-server.onrender.com').replace(/\/$/, '');
const OTP_URL = (process.env.OTP_URL || 'https://twilio-otp-server.onrender.com').replace(/\/$/, '');
const STATUS_GET_KEY = process.env.STATUS_GET_KEY || '';
const ALLOWED = (process.env.ALLOWED_PHONES || '').split(',').map(s => s.replace(/\D/g, '').slice(-10)).filter(Boolean);
const SESSION_DAYS = 30;
const RESYNC_MS = 5 * 60 * 1000;

export const apiEnabled = Boolean(process.env.DATABASE_URL && STATUS_GET_KEY);

const pool = apiEnabled
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, ssl: /render\.com/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined })
  : null;

export async function migrate() {
  if (!pool) return;
  await pool.query(`
    create table if not exists clients (
      id            bigserial primary key,
      phone_last10  text unique not null,
      email         text,
      first_name    text,
      last_name     text,
      address_line1 text, address_line2 text, city text, province text, postal_code text,
      fin_user_id   text,
      created_at    timestamptz not null default now(),
      updated_at    timestamptz not null default now()
    );
    create table if not exists loans (
      loan_id             text primary key,
      client_id           bigint not null references clients(id) on delete cascade,
      contract_expiration text,
      product_code        text,
      product_description text,
      card_state          text,
      credit_limit        numeric(12,2),
      balance             numeric(12,2),
      processing_amount   numeric(12,2),
      available_credit    numeric(12,2),
      card_number         text,
      raw                 jsonb,
      source_updated_at   timestamptz,
      synced_at           timestamptz not null default now()
    );
    create index if not exists loans_client_idx on loans(client_id);
    create table if not exists sessions (
      token_hash  text primary key,
      client_id   bigint not null references clients(id) on delete cascade,
      created_at  timestamptz not null default now(),
      expires_at  timestamptz not null
    );
    create table if not exists audit (
      id         bigserial primary key,
      at         timestamptz not null default now(),
      client_id  bigint,
      event      text not null,
      detail     jsonb
    );
  `);
}

/* ---------- utilitaires ---------- */
const last10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const num = (v) => { const n = Number(String(v ?? '').replace(/[^0-9.-]/g, '')); return Number.isFinite(n) ? n : null; };
export const cardNumberFromLoan = (loanId) => {
  const d = String(loanId || '').replace(/\D/g, '');
  return d.length >= 6 ? `71461567${d.slice(-6)}` : null;
};

function json(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > 10_000) throw new Error('too_large'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}
function cookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}
const audit = (client_id, event, detail) =>
  pool.query('insert into audit (client_id, event, detail) values ($1,$2,$3)', [client_id, event, detail || null]).catch(() => {});

/* ---------- limites d'essais (en mémoire) ---------- */
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.since > windowMs) { buckets.set(key, { n: 1, since: now }); return false; }
  b.n++;
  return b.n > max;
}

/* ---------- status server (lecture seule) ---------- */
async function statusGet(path) {
  const r = await fetch(`${STATUS_URL}${path}`, { headers: { 'x-api-key': STATUS_GET_KEY }, signal: AbortSignal.timeout(20_000) });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}
async function phoneKnown(l10) {
  const { status, body } = await statusGet(`/lookup/by-phone?phone=${l10}`);
  return status === 200 && body.success && body.items?.length > 0;
}

/** Va chercher la dernière fiche du client au status server et la copie dans la BD. */
async function syncByPhone(l10) {
  const { status, body } = await statusGet(`/admin/find-latest-by-phone?phone=${l10}`);
  if (status !== 200 || !body.success || !body.entry) return null;
  const e = body.entry;
  const c = await pool.query(`
    insert into clients (phone_last10, email, first_name, last_name, address_line1, address_line2, city, province, postal_code, fin_user_id)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    on conflict (phone_last10) do update set
      email = coalesce(nullif(excluded.email,''), clients.email),
      first_name = coalesce(nullif(excluded.first_name,''), clients.first_name),
      last_name = coalesce(nullif(excluded.last_name,''), clients.last_name),
      address_line1 = excluded.address_line1, address_line2 = excluded.address_line2,
      city = excluded.city, province = excluded.province, postal_code = excluded.postal_code,
      fin_user_id = coalesce(nullif(excluded.fin_user_id,''), clients.fin_user_id),
      updated_at = now()
    returning id`,
    [l10, String(e.email || '').toLowerCase(), e.first_name, e.last_name, e.address_line1, e.address_line2, e.city, e.province, e.postal_code || e.postal, e.user_id != null ? String(e.user_id) : null]);
  const clientId = c.rows[0].id;
  if (e.loan_id) {
    await pool.query(`
      insert into loans (loan_id, client_id, contract_expiration, product_code, product_description, card_state,
                         credit_limit, balance, processing_amount, available_credit, card_number, raw, source_updated_at, synced_at)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, now())
      on conflict (loan_id) do update set
        client_id = excluded.client_id, contract_expiration = excluded.contract_expiration,
        product_code = excluded.product_code, product_description = excluded.product_description,
        card_state = excluded.card_state, credit_limit = excluded.credit_limit, balance = excluded.balance,
        processing_amount = excluded.processing_amount, available_credit = excluded.available_credit,
        card_number = excluded.card_number, raw = excluded.raw, source_updated_at = excluded.source_updated_at, synced_at = now()`,
      [String(e.loan_id), clientId, e.contract_expiration, e.product_code, e.product_description,
       // le status server remplace parfois "state" par la province : on garde l'état seulement s'il ressemble à un statut
       /^[a-z_]+$/.test(String(e.state || '')) && String(e.state).length > 2 ? e.state : null,
       num(e.limit), num(e.balance), num(e.processing_amount), num(e.available_credit),
       cardNumberFromLoan(e.loan_id), e, body.timestamp ? new Date(body.timestamp) : null]);
  }
  return clientId;
}

/* ---------- sessions ---------- */
async function sessionClient(req) {
  const tok = cookie(req, 'tw_s');
  if (!tok) return null;
  const r = await pool.query('select client_id from sessions where token_hash=$1 and expires_at > now()', [sha(tok)]);
  return r.rows[0]?.client_id ?? null;
}
async function newSession(clientId) {
  const tok = randomBytes(32).toString('base64url');
  await pool.query(`insert into sessions (token_hash, client_id, expires_at) values ($1,$2, now() + interval '${SESSION_DAYS} days')`, [sha(tok), clientId]);
  return `tw_s=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}

function expiryMMYY(v) {
  const s = String(v || '').trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})/))) return `${m[2]}/${m[1].slice(2)}`;
  if ((m = s.match(/^(\d{2})\/?(\d{2})$/))) return `${m[1]}/${m[2]}`;
  return s || null;
}

async function me(clientId) {
  const c = (await pool.query('select * from clients where id=$1', [clientId])).rows[0];
  if (!c) return null;
  const l = (await pool.query('select * from loans where client_id=$1 order by synced_at desc limit 1', [clientId])).rows[0];
  const n = l?.card_number || '';
  return {
    user: {
      firstName: c.first_name || '', lastName: c.last_name || '', email: c.email || '',
      phoneMasked: `(•••) •••-${c.phone_last10.slice(-4)}`, phoneLast4: c.phone_last10.slice(-4),
    },
    card: l ? {
      product: l.product_description || 'TWIST',
      numberMasked: n ? `${n.slice(0, 4)} •••• •••• ${n.slice(-4)}` : '',
      numberFull: n ? n.replace(/(\d{4})(?=\d)/g, '$1 ') : '',
      expiry: expiryMMYY(l.contract_expiration),
      holder: [c.first_name, c.last_name].filter(Boolean).join(' '),
      limit: Number(l.credit_limit ?? 0),
      available: Number(l.available_credit ?? 0),
      balance: Number(l.balance ?? 0),
      processing: Number(l.processing_amount ?? 0),
      state: l.card_state,
      syncedAt: l.synced_at,
    } : null,
  };
}

/* ---------- routes ---------- */
export async function handleApi(req, res, url, ip) {
  const p = url.pathname;
  if (p === '/api/config') return json(res, 200, { live: apiEnabled });
  if (!apiEnabled) return json(res, 503, { error: 'api_off' });

  try {
    if (req.method === 'POST' && (p === '/api/auth/send' || p === '/api/twist-code/send')) {
      const body = await readBody(req);
      let l10;
      if (p === '/api/twist-code/send') {
        const cid = await sessionClient(req);
        if (!cid) return json(res, 401, { error: 'auth' });
        l10 = (await pool.query('select phone_last10 from clients where id=$1', [cid])).rows[0]?.phone_last10;
      } else {
        l10 = last10(body.phone);
      }
      if (!l10 || l10.length !== 10) return json(res, 400, { error: 'phone' });
      if (limited(`send:ip:${ip}`, 10, 3600_000) || limited(`send:ph:${l10}`, 3, 600_000)) return json(res, 429, { error: 'rate' });
      if (ALLOWED.length && !ALLOWED.includes(l10)) return json(res, 200, { ok: true }); // réponse neutre
      if (!(await phoneKnown(l10))) return json(res, 200, { ok: true });                // réponse neutre : on ne révèle pas qui est client
      const r = await fetch(`${OTP_URL}/send-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: l10 }), signal: AbortSignal.timeout(20_000) });
      const j = await r.json().catch(() => ({}));
      if (!j.success) return json(res, 502, { error: 'sms' });
      return json(res, 200, { ok: true });
    }

    if (req.method === 'POST' && (p === '/api/auth/verify' || p === '/api/twist-code/verify')) {
      const body = await readBody(req);
      const code = String(body.code || '').replace(/\D/g, '');
      let l10, cid = null;
      if (p === '/api/twist-code/verify') {
        cid = await sessionClient(req);
        if (!cid) return json(res, 401, { error: 'auth' });
        l10 = (await pool.query('select phone_last10 from clients where id=$1', [cid])).rows[0]?.phone_last10;
      } else {
        l10 = last10(body.phone);
      }
      if (!l10 || l10.length !== 10 || code.length < 4) return json(res, 400, { error: 'input' });
      if (limited(`verify:ph:${l10}`, 5, 600_000) || limited(`verify:ip:${ip}`, 20, 3600_000)) return json(res, 429, { error: 'rate' });
      if (ALLOWED.length && !ALLOWED.includes(l10)) return json(res, 401, { error: 'code' });
      const r = await fetch(`${OTP_URL}/verify-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: l10, code }), signal: AbortSignal.timeout(20_000) });
      const j = await r.json().catch(() => ({}));
      // Le serveur OTP répond success:true + middle4 seulement si Twilio a approuvé le code.
      if (!j.success) return json(res, 401, { error: 'code' });
      if (p === '/api/twist-code/verify') {
        audit(cid, 'twist_code_shown');
        return json(res, 200, { middle4: j.middle4 });
      }
      const clientId = await syncByPhone(l10);
      if (!clientId) return json(res, 404, { error: 'no_client' });
      audit(clientId, 'login');
      return json(res, 200, await me(clientId), { 'Set-Cookie': await newSession(clientId) });
    }

    if (req.method === 'GET' && p === '/api/me') {
      const cid = await sessionClient(req);
      if (!cid) return json(res, 401, { error: 'auth' });
      const l = (await pool.query('select max(synced_at) s from loans where client_id=$1', [cid])).rows[0];
      if (!l?.s || Date.now() - new Date(l.s).getTime() > RESYNC_MS) {
        const ph = (await pool.query('select phone_last10 from clients where id=$1', [cid])).rows[0]?.phone_last10;
        if (ph) await syncByPhone(ph).catch(e => console.error('resync', e.message));
      }
      return json(res, 200, await me(cid));
    }

    if (req.method === 'POST' && p === '/api/auth/logout') {
      const tok = cookie(req, 'tw_s');
      if (tok) await pool.query('delete from sessions where token_hash=$1', [sha(tok)]);
      return json(res, 200, { ok: true }, { 'Set-Cookie': 'tw_s=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
    }

    return json(res, 404, { error: 'not_found' });
  } catch (e) {
    console.error('API error', p, e.message);
    return json(res, 500, { error: 'server' });
  }
}
