// API de l'aperçu TWIST v2.
// Lit les données du twist-status-server (lecture seule) et utilise le serveur OTP existant pour les SMS.
// N'écrit JAMAIS dans le status server ni dans ActiveCampaign.
//
// Variables : DATABASE_URL, STATUS_GET_KEY (= GET_API_KEY du status server),
//             STATUS_URL (défaut https://twist-status-server.onrender.com),
//             OTP_URL (défaut https://twilio-otp-server.onrender.com),
//             ALLOWED_PHONES (optionnel : 10 chiffres séparés par des virgules ; si présent, seuls ces numéros peuvent se connecter)
import pg from 'pg';
import { randomBytes, createHash, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { handleAdmin, bootstrapAdmin } from './admin.mjs';
import { handlePay, migratePay, reservedFor, settleReflected } from './pay.mjs';
const scrypt = promisify(_scrypt);

const STATUS_URL = (process.env.STATUS_URL || 'https://twist-status-server.onrender.com').replace(/\/$/, '');
const OTP_URL = (process.env.OTP_URL || 'https://twilio-otp-server.onrender.com').replace(/\/$/, '');
const STATUS_GET_KEY = process.env.STATUS_GET_KEY || '';
export const ALLOWED = (process.env.ALLOWED_PHONES || '').split(',').map(s => s.replace(/\D/g, '').slice(-10)).filter(Boolean);
const SESSION_DAYS = 30;
const RESYNC_MS = 5 * 60 * 1000;

export const apiEnabled = Boolean(process.env.DATABASE_URL && STATUS_GET_KEY);

export const pool = apiEnabled
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, ssl: /render\.com/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined })
  : null;

export async function migrate() {
  if (!pool) return;
  await migrateSchema();
  await migratePay();
  await bootstrapAdmin();
}
async function migrateSchema() {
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
    alter table sessions add column if not exists method text;
    alter table sessions add column if not exists user_agent text;
    alter table sessions add column if not exists admin_id bigint;
    alter table clients add column if not exists blocked boolean not null default false;
    alter table clients add column if not exists last_login_at timestamptz;
    alter table clients add column if not exists ac_contact_id text;
    alter table clients add column if not exists source text;
    alter table clients add column if not exists imported_at timestamptz;
    alter table clients add column if not exists ac_updated_at timestamptz;
    alter table clients add column if not exists ac_fields jsonb;
    alter table clients add column if not exists marketing_email boolean;
    alter table clients add column if not exists marketing_sms boolean;
    alter table clients add column if not exists tags text[] not null default '{}';
    alter table clients add column if not exists lang text;
    create table if not exists client_notes (
      id bigserial primary key, client_id bigint not null references clients(id) on delete cascade,
      admin_id bigint, body text not null, at timestamptz not null default now()
    );
    create table if not exists kv (k text primary key, v jsonb, updated_at timestamptz not null default now());
    alter table audit add column if not exists admin_id bigint;
    alter table audit add column if not exists ip text;
    create index if not exists audit_client_idx on audit(client_id, at desc);
    create index if not exists audit_at_idx on audit(at desc);
    create table if not exists admins (
      id            bigserial primary key,
      email         text unique not null,
      name          text,
      role          text not null check (role in ('admin','super_admin')),
      password_hash text not null,
      disabled      boolean not null default false,
      created_at    timestamptz not null default now(),
      last_login_at timestamptz
    );
    create table if not exists admin_sessions (
      token_hash  text primary key,
      admin_id    bigint not null references admins(id) on delete cascade,
      created_at  timestamptz not null default now(),
      expires_at  timestamptz not null
    );
    create table if not exists merchants (
      id          text primary key,
      data        jsonb not null,
      active      boolean not null default true,
      sort        int not null default 100,
      updated_at  timestamptz not null default now(),
      updated_by  bigint
    );
    alter table clients add column if not exists password_hash text;
    alter table clients add column if not exists password_set_at timestamptz;
    create index if not exists clients_email_idx on clients(lower(email));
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
export const sha = (s) => createHash('sha256').update(s).digest('hex');
const num = (v) => { const n = Number(String(v ?? '').replace(/[^0-9.-]/g, '')); return Number.isFinite(n) ? n : null; };
export const cardNumberFromLoan = (loanId) => {
  const d = String(loanId || '').replace(/\D/g, '');
  // Même règle que le portail actuel : 71461567 + {{LoanID}} (champ ActiveCampaign 80 = loan_id)
  return d ? `71461567${d}` : null;
};

export function json(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(headers)) {
    const prev = k === 'Set-Cookie' ? res.getHeader('Set-Cookie') : null; // garder les cookies déjà posés
    res.setHeader(k, prev ? [].concat(prev, v) : v);
  }
  res.end(JSON.stringify(body));
}
export async function readBody(req, max = 10_000) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > max) throw new Error('too_large'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}
export function cookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}
export const audit = (client_id, event, detail, admin_id = null, ip = null) =>
  pool.query('insert into audit (client_id, event, detail, admin_id, ip) values ($1,$2,$3,$4,$5)', [client_id, event, detail || null, admin_id, ip]).catch(() => {});

/* ---------- limites d'essais (en mémoire) ---------- */
const buckets = new Map();
export function limited(key, max, windowMs) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.since > windowMs) { buckets.set(key, { n: 1, since: now }); return false; }
  b.n++;
  return b.n > max;
}

/* ---------- status server (lecture seule) ---------- */
export async function statusGet(path) {
  const r = await fetch(`${STATUS_URL}${path}`, { headers: { 'x-api-key': STATUS_GET_KEY }, signal: AbortSignal.timeout(20_000) });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}
async function phoneKnown(l10) {
  const { status, body } = await statusGet(`/lookup/by-phone?phone=${l10}`);
  return status === 200 && body.success && body.items?.length > 0;
}

/** Va chercher la dernière fiche du client au status server et la copie dans la BD. */
export async function syncByPhone(l10) {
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
    await settleReflected(e.loan_id, num(e.available_credit)).catch(err => console.error('settle', err.message));
  }
  return clientId;
}

/* ---------- mots de passe (scrypt) ---------- */
export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
export async function checkPassword(pw, stored) {
  const [alg, s, k] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !s || !k) return false;
  const key = await scrypt(pw, Buffer.from(s, 'base64'), 64, { N: 16384, r: 8, p: 1 });
  const ref = Buffer.from(k, 'base64');
  return ref.length === key.length && timingSafeEqual(ref, key);
}
export const DUMMY_HASH = 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

/** Trouve le client par courriel : d'abord dans la BD, sinon au status server (puis copie dans la BD). */
async function clientByEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(e)) return null;
  let row = (await pool.query('select id, phone_last10, password_hash, blocked from clients where lower(email)=$1 order by updated_at desc limit 1', [e])).rows[0];
  if (row) return row;
  const { status, body } = await statusGet(`/lookup/by-email?email=${encodeURIComponent(e)}`);
  if (status !== 200 || !body.success) return null;
  const phone = body.items?.flatMap(i => i.phones || [])[0];
  if (!phone) return null;
  const id = await syncByPhone(last10(phone));
  if (!id) return null;
  row = (await pool.query('select id, phone_last10, password_hash, blocked from clients where id=$1', [id])).rows[0];
  return row || null;
}
export async function sendSms(l10) {
  const r = await fetch(`${OTP_URL}/send-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: l10 }), signal: AbortSignal.timeout(20_000) });
  const j = await r.json().catch(() => ({}));
  return Boolean(j.success);
}
export async function checkSms(l10, code) {
  const r = await fetch(`${OTP_URL}/verify-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: l10, code }), signal: AbortSignal.timeout(20_000) });
  const j = await r.json().catch(() => ({}));
  return j.success ? { ok: true, middle4: j.middle4 } : { ok: false };
}

/* ---------- sessions ---------- */
/** Mode « voir comme le client » : cookie tw_v, session courte créée par un admin, lecture seule. */
async function viewInfo(req) {
  const tok = cookie(req, 'tw_v');
  if (!tok) return null;
  const r = await pool.query(`select s.client_id, s.method, s.created_at, s.expires_at, s.admin_id, a.email admin_email
    from sessions s join admins a on a.id=s.admin_id and not a.disabled
    where s.token_hash=$1 and s.method='impersonate' and s.expires_at > now()`, [sha(tok)]);
  return r.rows[0] ?? null;
}
async function sessionInfo(req) {
  const v = await viewInfo(req);
  if (v) return v;
  const tok = cookie(req, 'tw_s');
  if (!tok) return null;
  const r = await pool.query('select s.client_id, s.method, s.created_at from sessions s join clients c on c.id=s.client_id where s.token_hash=$1 and s.expires_at > now() and not c.blocked', [sha(tok)]);
  return r.rows[0] ?? null;
}
async function sessionClient(req) { return (await sessionInfo(req))?.client_id ?? null; }
async function newSession(clientId, method = 'sms', remember = true) {
  const tok = randomBytes(32).toString('base64url');
  const days = remember ? SESSION_DAYS : 1;
  pool.query('update clients set last_login_at=now() where id=$1', [clientId]).catch(() => {});
  await pool.query(`insert into sessions (token_hash, client_id, expires_at, method) values ($1,$2, now() + interval '${days} days', $3)`, [sha(tok), clientId, method]);
  // sans « rester connecté » : cookie de session (effacé à la fermeture du navigateur)
  return `tw_s=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict${remember ? `; Max-Age=${SESSION_DAYS * 86400}` : ''}`;
}

export function expiryMMYY(v) {
  const s = String(v || '').trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})/))) return `${m[2]}/${m[1].slice(2)}`;
  if ((m = s.match(/^(\d{2})\/?(\d{2})$/))) return `${m[1]}/${m[2]}`;
  return s || null;
}

export async function me(clientId) {
  const c = (await pool.query('select * from clients where id=$1', [clientId])).rows[0];
  if (!c) return null;
  const l = (await pool.query('select * from loans where client_id=$1 order by synced_at desc limit 1', [clientId])).rows[0];
  const n = l?.card_number || '';
  const reserved = l ? await reservedFor(l.loan_id) : 0;
  return {
    user: {
      firstName: c.first_name || '', lastName: c.last_name || '', email: c.email || '',
      phoneMasked: `(•••) •••-${c.phone_last10.slice(-4)}`, phoneLast4: c.phone_last10.slice(-4),
      hasPassword: Boolean(c.password_hash),
    },
    card: l ? {
      product: l.product_description || 'TWIST',
      // groupes 3-4-3-4 comme sur les cartes officielles (14 chiffres)
      numberMasked: n ? (n.length === 14 ? `${n.slice(0, 3)} •••• ••• ${n.slice(-4)}` : `${n.slice(0, 4)} •••• ${n.slice(-4)}`) : '',
      numberFull: n ? (n.length === 14 ? `${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7, 10)} ${n.slice(10)}` : n.replace(/(\d{4})(?=\d)/g, '$1 ')) : '',
      expiry: expiryMMYY(l.contract_expiration),
      holder: [c.first_name, c.last_name].filter(Boolean).join(' '),
      limit: Number(l.credit_limit ?? 0),
      available: Number(l.available_credit ?? 0),
      reserved,
      availableAfterReserve: Math.round((Number(l.available_credit ?? 0) - reserved) * 100) / 100,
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
  if (p.startsWith('/api/admin/')) return handleAdmin(req, res, url, ip);
  if (p.startsWith('/api/pay/')) return handlePay(req, res, url, ip);

  try {
    // Admin en mode « voir comme le client » : aucune action ne passe, sauf quitter ce mode.
    const view = cookie(req, 'tw_v') ? await viewInfo(req) : null;
    if (view && req.method !== 'GET' && p !== '/api/auth/logout') {
      // Une vraie connexion client dans ce navigateur ferme d'abord le mode « voir comme le client ».
      if (p.startsWith('/api/auth/')) {
        await pool.query(`delete from sessions where token_hash=$1 and method='impersonate'`, [sha(cookie(req, 'tw_v'))]);
        audit(view.client_id, 'admin_impersonate_end', { reason: 'client_login' }, view.admin_id, ip);
        res.setHeader('Set-Cookie', 'tw_v=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
        req.headers.cookie = String(req.headers.cookie || '').replace(/(^|;\s*)tw_v=[^;]*/, '');
      } else return json(res, 403, { error: 'read_only' });
    }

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
        audit(cid, 'twist_code_shown', null, null, ip);
        return json(res, 200, { middle4: j.middle4 });
      }
      const clientId = await syncByPhone(l10);
      if (!clientId) return json(res, 404, { error: 'no_client' });
      if ((await pool.query('select blocked from clients where id=$1', [clientId])).rows[0]?.blocked) return json(res, 401, { error: 'code' });
      audit(clientId, 'login_sms', null, null, ip);
      return json(res, 200, await me(clientId), { 'Set-Cookie': await newSession(clientId) });
    }


    /* --- Connexion par courriel : mot de passe si le client en a un, sinon code SMS au cellulaire du dossier --- */
    if (req.method === 'POST' && p === '/api/auth/start') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (limited(`start:ip:${ip}`, 20, 3600_000) || limited(`start:em:${email}`, 6, 600_000)) return json(res, 429, { error: 'rate' });
      let c = await clientByEmail(email);
      if (c?.blocked) c = null; // accès bloqué par un admin : même réponse neutre
      if (c && ALLOWED.length && !ALLOWED.includes(c.phone_last10)) return json(res, 200, { method: 'sms', phoneLast4: null });
      if (c?.password_hash && !body.forceSms) return json(res, 200, { method: 'password' });
      if (!c) return json(res, 200, { method: 'sms', phoneLast4: null }); // réponse neutre : on ne révèle pas qui est client
      if (limited(`send:ph:${c.phone_last10}`, 3, 600_000)) return json(res, 429, { error: 'rate' });
      if (!(await sendSms(c.phone_last10))) return json(res, 502, { error: 'sms' });
      return json(res, 200, { method: 'sms', phoneLast4: c.phone_last10.slice(-4) });
    }

    if (req.method === 'POST' && p === '/api/auth/password') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (limited(`pw:em:${email}`, 6, 900_000) || limited(`pw:ip:${ip}`, 30, 3600_000)) return json(res, 429, { error: 'rate' });
      const c = await clientByEmail(email);
      const ok = await checkPassword(String(body.password || ''), c?.password_hash || DUMMY_HASH);
      if (!c || !ok || c.blocked || (ALLOWED.length && !ALLOWED.includes(c.phone_last10))) { audit(c?.id ?? null, 'password_fail', { email }, null, ip); return json(res, 401, { error: 'credentials' }); }
      await syncByPhone(c.phone_last10).catch(() => {});
      audit(c.id, 'login_password', null, null, ip);
      return json(res, 200, await me(c.id), { 'Set-Cookie': await newSession(c.id, 'password', body.remember !== false) });
    }

    if (req.method === 'POST' && p === '/api/auth/email-code') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const code = String(body.code || '').replace(/\D/g, '');
      // Même recherche qu'à l'étape 1 : le courriel tapé peut différer du courriel du dernier envoi du fournisseur
      const c = await clientByEmail(email);
      if (!c || c.blocked || code.length < 4) return json(res, 401, { error: 'code' });
      if (limited(`verify:ph:${c.phone_last10}`, 5, 600_000) || limited(`verify:ip:${ip}`, 20, 3600_000)) return json(res, 429, { error: 'rate' });
      if (!(await checkSms(c.phone_last10, code)).ok) return json(res, 401, { error: 'code' });
      await syncByPhone(c.phone_last10).catch(() => {});
      audit(c.id, 'login_sms', null, null, ip);
      const m = await me(c.id);
      m.user.canResetPassword = true;
      return json(res, 200, m, { 'Set-Cookie': await newSession(c.id, 'sms') });
    }

    /* --- Créer ou changer son mot de passe (client connecté) --- */
    if (req.method === 'POST' && p === '/api/me/password') {
      const si = await sessionInfo(req);
      const cid = si?.client_id;
      if (!cid) return json(res, 401, { error: 'auth' });
      const body = await readBody(req);
      const pw = String(body.password || '');
      // Mot de passe oublié : juste après une connexion par code SMS (15 min), pas besoin de l'ancien mot de passe
      const recentSms = si.method === 'sms' && Date.now() - new Date(si.created_at).getTime() < 15 * 60_000;
      if (pw.length < 10 || pw.length > 200) return json(res, 400, { error: 'weak' });
      if (limited(`pwset:${cid}`, 5, 900_000)) return json(res, 429, { error: 'rate' });
      const cur = (await pool.query('select password_hash from clients where id=$1', [cid])).rows[0]?.password_hash;
      if (cur && !recentSms && !(await checkPassword(String(body.current || ''), cur))) return json(res, 401, { error: 'current' });
      await pool.query('update clients set password_hash=$1, password_set_at=now() where id=$2', [await hashPassword(pw), cid]);
      audit(cid, 'password_set', null, null, ip);
      return json(res, 200, { ok: true });
    }

    if (req.method === 'GET' && p === '/api/me') {
      const cid = await sessionClient(req);
      if (!cid) return json(res, 401, { error: 'auth' });
      const l = (await pool.query('select max(synced_at) s from loans where client_id=$1', [cid])).rows[0];
      if (!l?.s || Date.now() - new Date(l.s).getTime() > RESYNC_MS) {
        const ph = (await pool.query('select phone_last10 from clients where id=$1', [cid])).rows[0]?.phone_last10;
        if (ph) await syncByPhone(ph).catch(e => console.error('resync', e.message));
      }
      const m = await me(cid);
      const si = await sessionInfo(req);
      if (m) m.user.canResetPassword = si?.method === 'sms' && Date.now() - new Date(si.created_at).getTime() < 15 * 60_000;
      if (m && si?.method === 'impersonate') {
        // Infos sensibles cachées : numéro de carte complet, TWIST CODE (bloqué plus haut), changement de mot de passe.
        m.card && (m.card.numberFull = m.card.numberMasked);
        m.user.canResetPassword = false;
        m.impersonation = { admin: si.admin_email, until: si.expires_at, clientId: String(cid) };
      }
      return json(res, 200, m);
    }

    if (req.method === 'GET' && p === '/api/merchants') {
      const r = await pool.query('select data from merchants where active order by sort, id');
      return json(res, 200, { merchants: r.rows.map(x => x.data) });
    }

    if (req.method === 'POST' && p === '/api/auth/logout' && cookie(req, 'tw_v')) {
      const v = await viewInfo(req);
      await pool.query(`delete from sessions where token_hash=$1 and method='impersonate'`, [sha(cookie(req, 'tw_v'))]);
      if (v) audit(v.client_id, 'admin_impersonate_end', null, v.admin_id, ip);
      return json(res, 200, { ok: true, clientId: v ? String(v.client_id) : null }, { 'Set-Cookie': 'tw_v=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
    }
    if (req.method === 'POST' && p === '/api/auth/logout') {
      const tok = cookie(req, 'tw_s');
      const cid = await sessionClient(req);
      if (cid) audit(cid, 'logout', null, null, ip);
      if (tok) await pool.query('delete from sessions where token_hash=$1', [sha(tok)]);
      return json(res, 200, { ok: true }, { 'Set-Cookie': 'tw_s=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
    }

    return json(res, 404, { error: 'not_found' });
  } catch (e) {
    console.error('API error', p, e.message);
    return json(res, 500, { error: 'server' });
  }
}
