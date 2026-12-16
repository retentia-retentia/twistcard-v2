// Espace admin TWIST v2 : clients, journal des actions, marchands, comptes admin.
// Rôles : admin (voir les clients et le journal, rafraîchir une fiche, gérer les marchands)
//         super_admin (tout, plus bloquer/débloquer, déconnecter, réinitialiser un mot de passe, gérer les admins).
// Premier super admin : variables ADMIN_EMAIL et ADMIN_PASSWORD (créé au démarrage s'il n'existe aucun super admin).
import { randomBytes } from 'node:crypto';
import { newMerchantKey, notifyMerchant, reservedFor, RESERVING, cardIsActive } from './pay.mjs';
import { pool, json, readBody, cookie, audit, limited, sha, hashPassword, checkPassword, DUMMY_HASH, syncByPhone, statusGet, me } from './api.mjs';

const ADMIN_HOURS = 12;

export async function bootstrapAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const pw = String(process.env.ADMIN_PASSWORD || '');
  const n = (await pool.query(`select count(*)::int n from admins where role='super_admin' and not disabled`)).rows[0].n;
  if (n > 0) return;
  if (!email || pw.length < 12) { console.log('Aucun super admin : définir ADMIN_EMAIL et ADMIN_PASSWORD (12 caractères min.) pour le créer.'); return; }
  await pool.query(`insert into admins (email, name, role, password_hash) values ($1, $2, 'super_admin', $3)
    on conflict (email) do update set role='super_admin', disabled=false, password_hash=excluded.password_hash`, [email, 'Super admin', await hashPassword(pw)]);
  console.log('Super admin créé pour', email.replace(/(.).*@/, '$1…@'));
}

async function adminFromReq(req) {
  const tok = cookie(req, 'tw_a');
  if (!tok) return null;
  const r = await pool.query(`select a.id, a.email, a.name, a.role from admin_sessions s join admins a on a.id=s.admin_id
    where s.token_hash=$1 and s.expires_at > now() and not a.disabled`, [sha(tok)]);
  return r.rows[0] || null;
}

const PAGE = 50;
const cleanStr = (v, max = 2000) => String(v ?? '').slice(0, max);
/** Logo SVG en texte : refusé s'il contient du script ; logoUrl : https seulement. */
function safeMerchant(d) {
  if (d.logo && (typeof d.logo !== 'string' || !/^\s*<svg[\s>]/i.test(d.logo) || /<script|<foreignObject|\son\w+\s*=|javascript:/i.test(d.logo))) delete d.logo;
  if (d.logoUrl && !/^https:\/\/[^\s"'<>]+$/i.test(String(d.logoUrl))) delete d.logoUrl;
  if (d.url && !/^https?:\/\/[^\s"'<>]+$/i.test(String(d.url))) d.url = '';
  d.offers = safeOffers(d.offers);
  if (!d.offers.length) delete d.offers;
  return d;
}
/** Offres du marchand : 0 à 20, champs bornés, liens https seulement, date de fin AAAA-MM-JJ. */
function safeOffers(list) {
  if (!Array.isArray(list)) return [];
  const txt = (v, max) => ({ fr: cleanStr(v?.fr, max).trim(), en: cleanStr(v?.en, max).trim() });
  return list.slice(0, 20).map((o, i) => ({
    id: cleanStr(o?.id, 40).replace(/[^\w-]/g, '') || `o${Date.now().toString(36)}${i}`,
    title: txt(o?.title, 120),
    text: txt(o?.text, 400),
    code: cleanStr(o?.code, 40).trim() || undefined,
    url: /^https:\/\/[^\s"'<>]+$/i.test(String(o?.url || '')) ? cleanStr(o.url, 500) : undefined,
    ends: /^\d{4}-\d{2}-\d{2}$/.test(String(o?.ends || '')) ? String(o.ends) : undefined,
    active: o?.active !== false,
  })).filter(o => o.title.fr || o.title.en);
}


/* ---------- synchro automatique des clients ----------
 * Toutes les AC_SYNC_MINUTES (15 par défaut) et au démarrage, le serveur lit dans ActiveCampaign (GET seulement)
 * les contacts de la liste AC_LIST_ID (1467, « TWIST Card - Active Users ») modifiés depuis la dernière synchro.
 * Pour chacun, comme le Zap AC → SuiteDash : il crée ou complète le compte (prénom, nom, courriel, téléphone),
 * garde les champs TWIST d'AC (78 à 88, 72), puis copie la carte depuis le status server (lecture seule).
 * Variables : AC_API_URL et AC_API_KEY (les mêmes que sur le status server). Rien n'est écrit dans AC ni au status server. */
const AC_URL = String(process.env.AC_API_URL || '').replace(/\/$/, '');
const AC_KEY = process.env.AC_API_KEY || '';
const AC_LIST = Number(process.env.AC_LIST_ID || 1467);
const SYNC_MIN = Math.max(5, Number(process.env.AC_SYNC_MINUTES || 15));
const PAUSE_MS = Number(process.env.SYNC_PAUSE_MS || 500);
// Champs AC copiés dans SuiteDash aujourd'hui (et quelques champs TWIST utiles)
const AC_FIELDS = { 78: 'available_credit', 79: 'twistcarduser', 80: 'loan_id', 81: 'balance', 82: 'limit', 83: 'postal_code', 84: 'product', 85: 'status', 86: 'exp', 87: 'lang', 88: 'desc', 72: 'user_id' };
export const acSyncConfigured = () => Boolean(AC_URL && AC_KEY);
let syncJob = null;
let lastSync = null;
const l10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const torontoDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(d);
function torontoMidnightIso() {
  const day = torontoDay(new Date());
  const off = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', timeZoneName: 'longOffset' }).formatToParts(new Date()).find(x => x.type === 'timeZoneName')?.value.replace('GMT', '') || '-05:00';
  return `${day}T00:00:00${off}`;
}

async function acGet(path) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`${AC_URL}/api/3/${path}`, { headers: { 'Api-Token': AC_KEY }, signal: AbortSignal.timeout(30_000) });
    if (r.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
    if (!r.ok) throw new Error(`ActiveCampaign ${r.status}`);
    return r.json();
  }
  throw new Error('ActiveCampaign 429');
}
async function kvGet(k) { return (await pool.query('select v from kv where k=$1', [k])).rows[0]?.v ?? null; }
async function kvSet(k, v) { await pool.query('insert into kv (k, v, updated_at) values ($1,$2,now()) on conflict (k) do update set v=excluded.v, updated_at=now()', [k, JSON.stringify(v)]); }

async function syncOne(c, acFields, job) {
  const email = String(c.email || '').trim().toLowerCase();
  let phone = l10(c.phone);
  // Le status server connaît-il ce téléphone? Sinon, on essaie le courriel.
  const found = phone.length === 10 ? await statusGet(`/lookup/by-phone?phone=${phone}`).catch(() => ({ status: 0 })) : { status: 0 };
  let items = found.status === 200 && found.body?.success ? found.body.items || [] : [];
  if (!items.length && email) {
    const byEmail = await statusGet(`/lookup/by-email?email=${encodeURIComponent(email)}`).catch(() => ({ status: 0 }));
    if (byEmail.status === 200 && byEmail.body?.success && byEmail.body.items?.length) {
      items = byEmail.body.items;
      const p2 = l10(items.flatMap(i => i.phones || [])[0]);
      if (p2.length === 10) phone = p2;
    }
  }
  if (phone.length !== 10) { job.skipped++; return; }
  const existed = (await pool.query('select 1 from clients where phone_last10=$1', [phone])).rowCount > 0;
  await pool.query(`
    insert into clients (phone_last10, email, first_name, last_name, ac_contact_id, ac_fields, source, imported_at, ac_updated_at)
    values ($1, nullif($2,''), nullif($3,''), nullif($4,''), $5, $6, 'sync_ac', now(), $7)
    on conflict (phone_last10) do update set
      email = coalesce(clients.email, excluded.email),
      first_name = coalesce(clients.first_name, excluded.first_name),
      last_name = coalesce(clients.last_name, excluded.last_name),
      ac_contact_id = excluded.ac_contact_id, ac_fields = excluded.ac_fields, imported_at = now(), ac_updated_at = excluded.ac_updated_at,
      source = coalesce(clients.source, 'sync_ac'), updated_at = now()`,
    [phone, email, cleanStr(c.firstName, 100).trim(), cleanStr(c.lastName, 100).trim(), String(c.id), acFields, c.udate ? new Date(c.udate) : null]);
  existed ? job.updated++ : job.created++;
  if (!items.length) { job.noStatus++; return; }
  await sleep(PAUSE_MS);
  const id = await syncByPhone(phone).catch(() => null);
  id ? job.withCard++ : job.noStatus++;
}

export async function runAcSync(trigger = 'auto') {
  if (!acSyncConfigured() || syncJob?.running) return syncJob;
  const since = (await kvGet('ac_sync_cursor')) || torontoMidnightIso();
  const job = syncJob = { running: true, trigger, since, total: null, done: 0, created: 0, updated: 0, withCard: 0, noStatus: 0, skipped: 0, errors: 0, startedAt: new Date().toISOString() };
  let maxU = since;
  try {
    for (let offset = 0; ; offset += 100) {
      const q = `contacts?listid=${AC_LIST}&filters[updated_after]=${encodeURIComponent(since)}&orders[udate]=ASC&limit=100&offset=${offset}`;
      const page = await acGet(q);
      job.total = Number(page.meta?.total ?? 0);
      const contacts = page.contacts || [];
      for (const c of contacts) {
        try {
          const fv = await acGet(`contacts/${c.id}/fieldValues`);
          const acFields = {};
          for (const v of fv.fieldValues || []) if (AC_FIELDS[v.field] && v.value !== '') acFields[AC_FIELDS[v.field]] = v.value;
          await syncOne(c, acFields, job);
        } catch (e) { job.errors++; job.lastError = String(e.message || e).slice(0, 200); }
        if (c.udate && new Date(c.udate) > new Date(maxU)) maxU = c.udate;
        job.done++;
        await sleep(PAUSE_MS);
      }
      if (contacts.length < 100) break;
    }
    if (!job.errors || job.done > job.errors) await kvSet('ac_sync_cursor', maxU);
  } catch (e) { job.errors++; job.lastError = String(e.message || e).slice(0, 200); }
  job.running = false; job.finishedAt = new Date().toISOString(); job.cursor = maxU;
  // Rien de nouveau : on garde le résumé de la dernière synchro utile, avec l'heure de vérification.
  if (!job.done && !job.errors && lastSync) syncJob = { ...lastSync, checkedAt: job.finishedAt };
  else lastSync = job;
  if (job.done || job.errors) audit(null, 'clients_sync', { trigger, since, done: job.done, created: job.created, updated: job.updated, withCard: job.withCard, noStatus: job.noStatus, errors: job.errors });
  return job;
}

export function startAcSync() {
  if (!acSyncConfigured()) { console.log('Synchro ActiveCampaign désactivée : ajouter AC_API_URL et AC_API_KEY.'); return; }
  console.log(`Synchro ActiveCampaign : liste ${AC_LIST}, toutes les ${SYNC_MIN} min.`);
  setTimeout(() => runAcSync('boot').catch(e => console.error('sync', e.message)), 5_000);
  setInterval(() => runAcSync('auto').catch(e => console.error('sync', e.message)), SYNC_MIN * 60_000);
}

export async function handleAdmin(req, res, url, ip) {
  const p = url.pathname;
  const q = url.searchParams;
  const deny = () => json(res, 403, { error: 'forbidden' });

  /* ---- connexion ---- */
  if (req.method === 'POST' && p === '/api/admin/login') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (limited(`adm:em:${email}`, 5, 900_000) || limited(`adm:ip:${ip}`, 20, 3600_000)) return json(res, 429, { error: 'rate' });
    const a = (await pool.query('select id, password_hash, disabled from admins where email=$1', [email])).rows[0];
    const ok = await checkPassword(String(body.password || ''), a?.password_hash || DUMMY_HASH);
    if (!a || !ok || a.disabled) { audit(null, 'admin_login_fail', { email }, a?.id ?? null, ip); return json(res, 401, { error: 'credentials' }); }
    const tok = randomBytes(32).toString('base64url');
    await pool.query(`insert into admin_sessions (token_hash, admin_id, expires_at) values ($1,$2, now() + interval '${ADMIN_HOURS} hours')`, [sha(tok), a.id]);
    await pool.query('update admins set last_login_at=now() where id=$1', [a.id]);
    audit(null, 'admin_login', null, a.id, ip);
    return json(res, 200, { ok: true }, { 'Set-Cookie': `tw_a=${tok}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${ADMIN_HOURS * 3600}` });
  }

  const admin = await adminFromReq(req);
  if (!admin) return json(res, 401, { error: 'auth' });
  const isSuper = admin.role === 'super_admin';
  const log = (client_id, event, detail) => audit(client_id, event, detail, admin.id, ip);

  if (req.method === 'POST' && p === '/api/admin/logout') {
    await pool.query('delete from admin_sessions where token_hash=$1', [sha(cookie(req, 'tw_a'))]);
    return json(res, 200, { ok: true }, { 'Set-Cookie': 'tw_a=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
  }
  if (req.method === 'GET' && p === '/api/admin/me') return json(res, 200, { admin });

  /* ---- tableau de bord ---- */
  if (req.method === 'GET' && p === '/api/admin/stats') {
    const r = (await pool.query(`select
      (select count(*) from clients)::int clients,
      (select count(*) from clients where password_hash is not null)::int with_password,
      (select count(*) from clients where blocked)::int blocked,
      (select count(*) from clients where source in ('sync_ac','import_ac'))::int imported,
      (select count(*) from loans where card_state='active')::int active_cards,
      (select count(distinct client_id) from audit where event like 'login%' and at > now() - interval '7 days')::int logins_7d,
      (select count(*) from audit where event='twist_code_shown' and at > now() - interval '7 days')::int codes_7d,
      (select count(*) from audit where event='password_fail' and at > now() - interval '24 hours')::int fails_24h,
      (select count(*) from merchants where active)::int merchants,
      (select count(*) from pay_tx where status='pending_approval')::int tx_pending,
      (select coalesce(sum(amount),0)::float from pay_tx where status = any('{pending_approval,approved}') and not is_test)::float reserved_total`)).rows[0];
    return json(res, 200, r);
  }


  /* ---- synchro des clients ---- */
  if (p === '/api/admin/sync' && req.method === 'GET') {
    return json(res, 200, { configured: acSyncConfigured(), list: AC_LIST, everyMinutes: SYNC_MIN, job: syncJob, cursor: await kvGet('ac_sync_cursor') });
  }
  if (p === '/api/admin/sync' && req.method === 'POST') {
    if (!acSyncConfigured()) return json(res, 400, { error: 'not_configured' });
    log(null, 'admin_sync_now');
    runAcSync('admin').catch(e => console.error('sync', e.message));
    await sleep(300);
    return json(res, 202, { job: syncJob });
  }
  /* ---- clients ---- */
  if (req.method === 'GET' && p === '/api/admin/clients') {
    const term = cleanStr(q.get('q'), 100).trim().toLowerCase();
    const page = Math.max(0, Number(q.get('page')) || 0);
    const like = `%${term.replace(/[%_]/g, '')}%`;
    const digits = term.replace(/\D/g, '');
    const r = await pool.query(`
      select c.id, c.first_name, c.last_name, c.email, c.phone_last10, c.blocked, c.last_login_at, c.created_at, c.source, c.tags,
             (c.password_hash is not null) has_password,
             l.loan_id, l.card_number, l.product_description, l.card_state, l.credit_limit, l.available_credit, l.balance, l.synced_at
      from clients c
      left join lateral (select * from loans where client_id=c.id order by synced_at desc limit 1) l on true
      where ($5 = '' or $5 = any(c.tags)) and ($1 = '' or lower(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) like $2 or lower(coalesce(c.email,'')) like $2
            or ($3 <> '' and (c.phone_last10 like '%' || $3 || '%' or l.loan_id like '%' || $3 || '%' or l.card_number like '%' || $3 || '%'))
      )
      order by coalesce(c.last_login_at, c.created_at) desc
      limit ${PAGE + 1} offset $4`, [term, like, digits, page * PAGE, cleanStr(q.get('tag'), 40).trim().toLowerCase()]);
    return json(res, 200, { items: r.rows.slice(0, PAGE), more: r.rows.length > PAGE });
  }

  let m;

  /* ---- clé API d'un marchand (paiement TWIST) ---- */
  if ((m = p.match(/^\/api\/admin\/merchants\/([a-z0-9-]+)\/api-key$/)) && req.method === 'POST') {
    if (!isSuper) return deny();
    const body = await readBody(req);
    const mer = (await pool.query('select id from merchants where id=$1', [m[1]])).rows[0];
    if (!mer) return json(res, 404, { error: 'not_found' });
    const hook = String(body.webhook_url || '').trim();
    if (hook && !/^https:\/\/[^\s"'<>]+$/i.test(hook) && !/^http:\/\/(localhost|127\.0\.0\.1|[\w-]+\.localhost)(:\d+)?\//i.test(hook)) return json(res, 400, { error: 'webhook_url' });
    if (body.rotate === false) {
      await pool.query('update merchants set webhook_url=$2 where id=$1', [mer.id, hook || null]);
      log(null, 'admin_merchant_webhook', { merchant: mer.id });
      return json(res, 200, { ok: true });
    }
    const k = newMerchantKey();
    await pool.query('update merchants set api_key_hash=$2, api_key_hint=$3, signing_secret=$4, webhook_url=$5 where id=$1', [mer.id, k.hash, k.hint, k.secret, hook || null]);
    log(null, 'admin_merchant_key', { merchant: mer.id, hint: k.hint });
    return json(res, 200, { api_key: k.key, signing_secret: k.secret, hint: k.hint });
  }
  /* ---- paiement TWIST externe d'un marchand (super admin). Mode test seulement pour l'instant. ---- */
  if ((m = p.match(/^\/api\/admin\/merchants\/([a-z0-9-]+)\/external$/)) && req.method === 'POST') {
    if (!isSuper) return deny();
    const body = await readBody(req);
    const mode = body.mode === 'live' ? 'live' : 'test';
    if (mode === 'live') return json(res, 400, { error: 'live_disabled' });
    const r = await pool.query('update merchants set ext_enabled=$2, ext_mode=$3 where id=$1 returning id', [m[1], body.enabled === true, mode]);
    if (!r.rowCount) return json(res, 404, { error: 'not_found' });
    log(null, 'admin_merchant_external', { merchant: m[1], enabled: body.enabled === true, mode });
    return json(res, 200, { ok: true, enabled: body.enabled === true, mode });
  }
  if ((m = p.match(/^\/api\/admin\/merchants\/([a-z0-9-]+)\/api-key\/revoke$/)) && req.method === 'POST') {
    if (!isSuper) return deny();
    await pool.query('update merchants set api_key_hash=null, api_key_hint=null, signing_secret=null where id=$1', [m[1]]);
    log(null, 'admin_merchant_key_revoked', { merchant: m[1] });
    return json(res, 200, { ok: true });
  }

  /* ---- transactions marchands ---- */
  if (req.method === 'GET' && p === '/api/admin/transactions') {
    const st = cleanStr(q.get('status'), 30);
    const page = Math.max(0, Number(q.get('page')) || 0);
    const r = await pool.query(`select t.id, t.status, t.amount, t.currency, t.order_id, t.order_url, t.merchant_id, t.card_last4, t.created_at, t.authorized_at, t.decided_at, t.decline_reason,
        t.available_at_auth, t.reserved_at_auth, t.is_test, t.source, mer.data->>'name' merchant_name, mer.data->>'url' merchant_url, c.id client_id, c.first_name, c.last_name
      from pay_tx t left join merchants mer on mer.id=t.merchant_id left join clients c on c.id=t.client_id
      where ($1 = '' and t.status not in ('created','expired')) or t.status = $1 or ($1 = 'all')
      order by coalesce(t.authorized_at, t.created_at) desc limit ${PAGE + 1} offset $2`, [st, page * PAGE]);
    return json(res, 200, { items: r.rows.slice(0, PAGE), more: r.rows.length > PAGE });
  }
  if ((m = p.match(/^\/api\/admin\/transactions\/(tx_[\w-]+)$/)) && req.method === 'GET') {
    const t = (await pool.query('select * from pay_tx where id=$1', [m[1]])).rows[0];
    if (!t) return json(res, 404, { error: 'not_found' });
    const mer = (await pool.query('select id, data, api_key_hint, webhook_url from merchants where id=$1', [t.merchant_id])).rows[0];
    const c = t.client_id ? (await pool.query('select id, first_name, last_name, email, phone_last10, blocked, ac_fields from clients where id=$1', [t.client_id])).rows[0] : null;
    const loan = t.loan_id ? (await pool.query('select loan_id, card_number, card_state, credit_limit, available_credit, balance, synced_at from loans where loan_id=$1', [t.loan_id])).rows[0] : null;
    const reserved = await reservedFor(t.loan_id);
    const activity = (await pool.query(`select a.at, a.event, a.detail, a.ip, ad.email admin_email from audit a left join admins ad on ad.id=a.admin_id where a.detail->>'tx' = $1 order by a.at desc limit 50`, [t.id])).rows;
    const decider = t.decided_by ? (await pool.query('select email from admins where id=$1', [t.decided_by])).rows[0]?.email : null;
    return json(res, 200, { tx: { ...t, decided_by_email: decider }, merchant: mer, client: c, loan, reserved, cardActive: loan ? cardIsActive(loan.card_state, c?.ac_fields) : null, activity });
  }
  if ((m = p.match(/^\/api\/admin\/transactions\/(tx_[\w-]+)\/(approve|decline|settle|release)$/)) && req.method === 'POST') {
    const body = await readBody(req);
    const note = cleanStr(body.note, 500).trim() || null;
    const [id, action] = [m[1], m[2]];
    const from = { approve: ['pending_approval'], decline: ['pending_approval'], settle: ['approved'], release: ['approved'] }[action];
    const to = { approve: 'approved', decline: 'declined', settle: 'settled', release: 'cancelled' }[action];
    // Une transaction TEST (paiement externe en mode test) ne peut jamais être « reflétée » comme un vrai achat.
    if (action === 'settle' && (await pool.query('select is_test from pay_tx where id=$1', [id])).rows[0]?.is_test) return json(res, 409, { error: 'test' });
    const r = await pool.query(`update pay_tx set status=$2, decided_at=case when $3 in ('approve','decline') then now() else decided_at end,
        decided_by=case when $3 in ('approve','decline') then $4 else decided_by end, decision_note=coalesce($5, decision_note),
        decline_reason=case when $3='decline' then 'admin' else decline_reason end, settled_at=case when $3 in ('settle','release') then now() else settled_at end
      where id=$1 and status = any($6) returning client_id, amount, merchant_id`, [id, to, action, admin.id, note, from]);
    if (!r.rowCount) return json(res, 409, { error: 'state' });
    log(r.rows[0].client_id, `admin_tx_${action}`, { tx: id, amount: Number(r.rows[0].amount), merchant: r.rows[0].merchant_id, note });
    if (action !== 'settle') notifyMerchant(id).catch(() => {});
    return json(res, 200, { ok: true, status: to });
  }

  /* ---- fiche client : marketing ---- */
  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)\/marketing$/)) && req.method === 'POST') {
    const id = Number(m[1]); const b = await readBody(req);
    const tags = Array.isArray(b.tags) ? [...new Set(b.tags.map(t => cleanStr(t, 40).trim().toLowerCase()).filter(Boolean))].slice(0, 30) : null;
    const r = await pool.query(`update clients set marketing_email=$2, marketing_sms=$3, tags=coalesce($4, tags), lang=$5 where id=$1 returning id`,
      [id, typeof b.marketing_email === 'boolean' ? b.marketing_email : null, typeof b.marketing_sms === 'boolean' ? b.marketing_sms : null, tags, ['fr', 'en'].includes(b.lang) ? b.lang : null]);
    if (!r.rowCount) return json(res, 404, { error: 'not_found' });
    log(id, 'admin_marketing_update', { marketing_email: b.marketing_email, marketing_sms: b.marketing_sms, tags, lang: b.lang });
    return json(res, 200, { ok: true });
  }
  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)\/notes$/)) && req.method === 'POST') {
    const id = Number(m[1]); const b = await readBody(req);
    const text = cleanStr(b.body, 2000).trim();
    if (!text) return json(res, 400, { error: 'empty' });
    await pool.query('insert into client_notes (client_id, admin_id, body) values ($1,$2,$3)', [id, admin.id, text]);
    log(id, 'admin_note');
    return json(res, 200, { ok: true });
  }
  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)\/ac$/)) && req.method === 'GET') {
    const c = (await pool.query('select ac_contact_id from clients where id=$1', [Number(m[1])])).rows[0];
    if (!c?.ac_contact_id || !acSyncConfigured()) return json(res, 200, { available: false });
    try {
      const cid = c.ac_contact_id;
      const [ct, tagsR, listsR] = await Promise.all([acGet(`contacts/${cid}`), acGet(`contacts/${cid}/contactTags`), acGet(`contacts/${cid}/contactLists`)]);
      const tagIds = (tagsR.contactTags || []).slice(0, 25).map(x => x.tag);
      const tags = (await Promise.all(tagIds.map(t => acGet(`tags/${t}`).then(x => x.tag?.tag).catch(() => null)))).filter(Boolean);
      const lists = await Promise.all((listsR.contactLists || []).slice(0, 15).map(async x => ({ id: x.list, status: { 1: 'abonné', 2: 'désabonné', 3: 'non confirmé', 0: 'non confirmé' }[x.status] ?? x.status, name: await acGet(`lists/${x.list}`).then(y => y.list?.name).catch(() => `Liste ${x.list}`) })));
      const k = ct.contact || {};
      const appHost = AC_URL.replace(/^https?:\/\/([^.]+)\..*$/, '$1');
      return json(res, 200, { available: true, url: `https://${appHost}.activehosted.com/app/contacts/${cid}`, tags, lists,
        lastOpen: k.last_open_date || null, lastClick: k.last_click_date || null, sent: k.sentcnt ?? null, smsConsent: k.sms_consent ?? null, created: k.cdate || null, updated: k.udate || null });
    } catch (e) { return json(res, 200, { available: false, error: String(e.message).slice(0, 100) }); }
  }
  if (req.method === 'GET' && p === '/api/admin/clients/export') {
    if (!isSuper) return deny();
    const tag = cleanStr(q.get('tag'), 40).trim().toLowerCase();
    const consent = q.get('consent'); // email | sms | ''
    const r = await pool.query(`select c.first_name, c.last_name, c.email, c.phone_last10, c.lang, array_to_string(c.tags, ' ') tags, c.marketing_email, c.marketing_sms,
        l.product_description, l.card_state, l.credit_limit, l.available_credit
      from clients c left join lateral (select * from loans where client_id=c.id order by synced_at desc limit 1) l on true
      where not c.blocked and ($1 = '' or $1 = any(c.tags)) and ($2 = '' or ($2 = 'email' and c.marketing_email) or ($2 = 'sms' and c.marketing_sms))
      order by c.last_name, c.first_name`, [tag, consent === 'email' || consent === 'sms' ? consent : '']);
    const esc = (v) => { const x = v == null ? '' : String(v); return /[",;\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const head = ['prenom', 'nom', 'courriel', 'telephone', 'langue', 'etiquettes', 'ok_courriel', 'ok_sms', 'produit', 'etat_carte', 'limite', 'credit_disponible'];
    const csv = [head.join(','), ...r.rows.map(x => [x.first_name, x.last_name, x.email, x.phone_last10, x.lang, x.tags, x.marketing_email, x.marketing_sms, x.product_description, x.card_state, x.credit_limit, x.available_credit].map(esc).join(','))].join('\n');
    log(null, 'admin_clients_export', { tag, consent, rows: r.rowCount });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="clients-twist${tag ? '-' + tag.replace(/[^a-z0-9-]/g, '') : ''}.csv"`);
    return res.end('﻿' + csv);
  }
  if (req.method === 'GET' && p === '/api/admin/tags') {
    const r = await pool.query(`select t, count(*)::int n from clients, unnest(tags) t group by t order by n desc limit 100`);
    return json(res, 200, { items: r.rows });
  }
  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)$/)) && req.method === 'GET') {
    const id = Number(m[1]);
    const c = (await pool.query(`select id, first_name, last_name, email, phone_last10, address_line1, address_line2, city, province, postal_code,
      fin_user_id, blocked, created_at, updated_at, last_login_at, password_set_at, ac_contact_id, ac_fields, source, imported_at, ac_updated_at, marketing_email, marketing_sms, tags, lang, (password_hash is not null) has_password from clients where id=$1`, [id])).rows[0];
    if (!c) return json(res, 404, { error: 'not_found' });
    const loans = (await pool.query('select loan_id, card_number, contract_expiration, product_code, product_description, card_state, credit_limit, balance, processing_amount, available_credit, raw, source_updated_at, synced_at from loans where client_id=$1 order by synced_at desc', [id])).rows;
    const sessions = (await pool.query(`select method, created_at, expires_at from sessions where client_id=$1 and expires_at > now() and method is distinct from 'impersonate' order by created_at desc`, [id])).rows;
    const activity = (await pool.query(`select a.at, a.event, a.detail, a.ip, ad.email admin_email from audit a left join admins ad on ad.id=a.admin_id
      where a.client_id=$1 order by a.at desc limit 200`, [id])).rows;
    const tx = (await pool.query(`select t.id, t.status, t.amount, t.created_at, t.authorized_at, t.order_id, t.order_url, mer.data->>'name' merchant_name
      from pay_tx t left join merchants mer on mer.id=t.merchant_id where t.client_id=$1 and t.status not in ('created') order by t.created_at desc limit 50`, [id])).rows;
    const notes = (await pool.query('select n.id, n.body, n.at, a.email admin_email from client_notes n left join admins a on a.id=n.admin_id where n.client_id=$1 order by n.at desc limit 50', [id])).rows;
    const reserved = await reservedFor(loans[0]?.loan_id);
    const stats = (await pool.query(`select
        (select count(*) from audit where client_id=$1 and event like 'login%')::int logins,
        (select count(*) from audit where client_id=$1 and event='twist_code_shown')::int codes,
        (select count(*) from pay_tx where client_id=$1 and status in ('approved','settled') and not is_test)::int purchases,
        (select coalesce(sum(amount),0)::float from pay_tx where client_id=$1 and status in ('approved','settled') and not is_test) spent`, [id])).rows[0];
    log(id, 'admin_view_client');
    return json(res, 200, { client: c, loans, sessions, activity, tx, notes, reserved, stats, cardActive: loans[0] ? cardIsActive(loans[0].card_state, c.ac_fields) : null });
  }

  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)\/impersonate$/)) && req.method === 'POST') {
    const id = Number(m[1]);
    const c = (await pool.query('select id from clients where id=$1', [id])).rows[0];
    if (!c) return json(res, 404, { error: 'not_found' });
    const tok = randomBytes(32).toString('base64url');
    await pool.query(`insert into sessions (token_hash, client_id, expires_at, method, admin_id) values ($1,$2, now() + interval '30 minutes', 'impersonate', $3)`, [sha(tok), id, admin.id]);
    log(id, 'admin_impersonate_start');
    return json(res, 200, { ok: true }, { 'Set-Cookie': `tw_v=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=1800` });
  }
  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)\/(refresh|block|unblock|logout|reset-password)$/)) && req.method === 'POST') {
    const id = Number(m[1]); const action = m[2];
    const c = (await pool.query('select id, phone_last10 from clients where id=$1', [id])).rows[0];
    if (!c) return json(res, 404, { error: 'not_found' });
    if (action === 'refresh') {
      await syncByPhone(c.phone_last10);
      log(id, 'admin_refresh');
      return json(res, 200, { ok: true, me: await me(id) });
    }
    if (!isSuper) return deny();
    if (action === 'block' || action === 'unblock') {
      await pool.query('update clients set blocked=$1 where id=$2', [action === 'block', id]);
      if (action === 'block') await pool.query('delete from sessions where client_id=$1', [id]);
      log(id, action === 'block' ? 'admin_block' : 'admin_unblock');
    } else if (action === 'logout') {
      await pool.query('delete from sessions where client_id=$1', [id]);
      log(id, 'admin_force_logout');
    } else if (action === 'reset-password') {
      await pool.query('update clients set password_hash=null, password_set_at=null where id=$1', [id]);
      await pool.query('delete from sessions where client_id=$1', [id]);
      log(id, 'admin_reset_password');
    }
    return json(res, 200, { ok: true });
  }

  /* ---- journal ---- */
  if (req.method === 'GET' && p === '/api/admin/activity') {
    const type = cleanStr(q.get('type'), 40);
    const page = Math.max(0, Number(q.get('page')) || 0);
    const filter = type === 'client' ? 'a.admin_id is null' : type === 'admin' ? 'a.admin_id is not null' : type === 'security' ? `a.event in ('password_fail','admin_login_fail','admin_block','admin_reset_password','admin_force_logout')` : 'true';
    const r = await pool.query(`select a.id, a.at, a.event, a.detail, a.ip, a.client_id, c.first_name, c.last_name, c.email, ad.email admin_email
      from audit a left join clients c on c.id=a.client_id left join admins ad on ad.id=a.admin_id
      where ${filter} and a.event <> 'admin_view_client'
      order by a.at desc limit ${PAGE + 1} offset $1`, [page * PAGE]);
    return json(res, 200, { items: r.rows.slice(0, PAGE), more: r.rows.length > PAGE });
  }

  /* ---- marchands ---- */
  if (req.method === 'GET' && p === '/api/admin/merchants') {
    const r = await pool.query('select id, data, active, sort, updated_at, api_key_hint, webhook_url, ext_enabled, ext_mode, (signing_secret is not null) has_secret from merchants order by sort, id');
    return json(res, 200, { items: r.rows });
  }
  if (req.method === 'POST' && p === '/api/admin/merchants/import') {
    const body = await readBody(req, 2_000_000);
    const list = Array.isArray(body.merchants) ? body.merchants : [];
    let n = 0;
    for (const [i, mm] of list.entries()) {
      if (!mm?.id || !mm?.name) continue;
      safeMerchant(mm);
      const r = await pool.query('insert into merchants (id, data, sort, updated_by) values ($1,$2,$3,$4) on conflict (id) do nothing', [String(mm.id).slice(0, 60), mm, (i + 1) * 10, admin.id]);
      n += r.rowCount;
    }
    log(null, 'admin_merchants_import', { added: n });
    return json(res, 200, { added: n });
  }
  if (req.method === 'POST' && p === '/api/admin/merchants') {
    const body = await readBody(req, 500_000);
    const d = safeMerchant(body.data || {});
    const id = String(body.id || d.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
    if (!id || !d.name) return json(res, 400, { error: 'input' });
    d.id = id;
    await pool.query(`insert into merchants (id, data, active, sort, updated_by, updated_at) values ($1,$2,$3,$4,$5, now())
      on conflict (id) do update set data=excluded.data, active=excluded.active, sort=excluded.sort, updated_by=excluded.updated_by, updated_at=now()`,
      [id, d, body.active !== false, Number(body.sort) || 100, admin.id]);
    log(null, 'admin_merchant_save', { id, name: d.name, active: body.active !== false });
    return json(res, 200, { ok: true, id });
  }
  // Ordre d'affichage par glisser-déposer : reçoit la liste complète des id dans l'ordre voulu
  // et renumérote tout (10, 20, 30…) dans une transaction. Un id inconnu est ignoré ; un marchand
  // absent de la liste garde sa place relative, après ceux reçus.
  if (req.method === 'POST' && p === '/api/admin/merchants/order') {
    const body = await readBody(req, 100_000);
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.map(x => String(x).slice(0, 60)))] : [];
    if (!ids.length || ids.length > 2000) return json(res, 400, { error: 'input' });
    const db = await pool.connect();
    let final;
    try {
      await db.query('begin');
      const all = (await db.query('select id from merchants order by sort, id for update')).rows.map(r => r.id);
      const known = new Set(all);
      const wanted = ids.filter(id => known.has(id));
      const placed = new Set(wanted);
      final = [...wanted, ...all.filter(id => !placed.has(id))];
      await db.query(`update merchants m set sort = v.ord * 10
        from unnest($1::text[]) with ordinality as v(id, ord) where m.id = v.id and m.sort <> v.ord * 10`, [final]);
      await db.query('commit');
    } catch (e) {
      await db.query('rollback').catch(() => {});
      throw e;
    } finally {
      db.release();
    }
    log(null, 'admin_merchants_order', { count: final.length, ids: final });
    return json(res, 200, { ok: true, ids: final });
  }
  if ((m = p.match(/^\/api\/admin\/merchants\/([a-z0-9-]+)\/delete$/)) && req.method === 'POST') {
    if (!isSuper) return deny();
    await pool.query('delete from merchants where id=$1', [m[1]]);
    log(null, 'admin_merchant_delete', { id: m[1] });
    return json(res, 200, { ok: true });
  }

  /* ---- admins (super admin) ---- */
  if (p === '/api/admin/admins' && req.method === 'GET') {
    if (!isSuper) return deny();
    const r = await pool.query('select id, email, name, role, disabled, created_at, last_login_at from admins order by created_at');
    return json(res, 200, { items: r.rows });
  }
  if (p === '/api/admin/admins' && req.method === 'POST') {
    if (!isSuper) return deny();
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const role = body.role === 'super_admin' ? 'super_admin' : 'admin';
    if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'email' });
    if (body.id) {
      const id = Number(body.id);
      if (id === admin.id && (body.disabled || role !== 'super_admin')) return json(res, 400, { error: 'self' });
      await pool.query('update admins set name=$1, role=$2, disabled=$3 where id=$4', [cleanStr(body.name, 100), role, Boolean(body.disabled), id]);
      if (body.password) {
        if (String(body.password).length < 12) return json(res, 400, { error: 'weak' });
        await pool.query('update admins set password_hash=$1 where id=$2', [await hashPassword(String(body.password)), id]);
      }
      if (body.disabled || body.password) await pool.query('delete from admin_sessions where admin_id=$1', [id]);
      log(null, 'admin_account_update', { id, email, role, disabled: Boolean(body.disabled), password_changed: Boolean(body.password) });
      return json(res, 200, { ok: true });
    }
    if (String(body.password || '').length < 12) return json(res, 400, { error: 'weak' });
    try {
      await pool.query('insert into admins (email, name, role, password_hash) values ($1,$2,$3,$4)', [email, cleanStr(body.name, 100), role, await hashPassword(String(body.password))]);
    } catch { return json(res, 409, { error: 'exists' }); }
    log(null, 'admin_account_create', { email, role });
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'not_found' });
}
