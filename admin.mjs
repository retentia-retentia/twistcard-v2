// Espace admin TWIST v2 : clients, journal des actions, marchands, comptes admin.
// Rôles : admin (voir les clients et le journal, rafraîchir une fiche, gérer les marchands)
//         super_admin (tout, plus bloquer/débloquer, déconnecter, réinitialiser un mot de passe, gérer les admins).
// Premier super admin : variables ADMIN_EMAIL et ADMIN_PASSWORD (créé au démarrage s'il n'existe aucun super admin).
import { randomBytes } from 'node:crypto';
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
  return d;
}


/* ---------- import de clients (liste ActiveCampaign) ----------
 * Reçoit les contacts (courriel, téléphone, prénom, nom, id AC) et, pour chacun :
 *  1) trouve la fiche au status server (par téléphone, sinon par courriel) — lecture seule;
 *  2) crée ou complète le client dans la BD avec les infos AC (comme le Zap AC → SuiteDash);
 *  3) copie la carte (loan_id, exp, produit, limite, solde, statut, crédit disponible, description, User ID).
 * Une seule tâche à la fois, en arrière-plan, avec une pause entre les appels pour ménager le status server. */
const IMPORT_PAUSE_MS = Number(process.env.IMPORT_PAUSE_MS || 700);
let importJob = null;
const l10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const torontoDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(d);

async function importOne(c, job) {
  const email = String(c.email || '').trim().toLowerCase();
  let phone = l10(c.phone);
  // Le status server connaît-il ce téléphone? Sinon, on essaie le courriel.
  let found = await statusGet(`/lookup/by-phone?phone=${phone}`).catch(() => ({ status: 0 }));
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
  const r = await pool.query(`
    insert into clients (phone_last10, email, first_name, last_name, ac_contact_id, source, imported_at, ac_updated_at)
    values ($1, nullif($2,''), nullif($3,''), nullif($4,''), $5, 'import_ac', now(), $6)
    on conflict (phone_last10) do update set
      email = coalesce(clients.email, excluded.email),
      first_name = coalesce(clients.first_name, excluded.first_name),
      last_name = coalesce(clients.last_name, excluded.last_name),
      ac_contact_id = excluded.ac_contact_id, imported_at = now(), ac_updated_at = excluded.ac_updated_at,
      source = coalesce(clients.source, 'import_ac'), updated_at = now()
    returning id`,
    [phone, email, cleanStr(c.firstName, 100).trim(), cleanStr(c.lastName, 100).trim(), c.acId ? String(c.acId) : null, c.udate ? new Date(c.udate) : null]);
  existed ? job.updated++ : job.created++;
  if (!items.length) { job.noStatus++; return; }
  if (items.some(i => i.updatedAt && torontoDay(new Date(i.updatedAt)) === job.today)) job.statusToday++;
  await sleep(IMPORT_PAUSE_MS);
  const id = await syncByPhone(phone).catch(() => null);
  if (id) job.withCard++; else job.noStatus++;
  if (id && id !== r.rows[0].id) job.merged++;
}

async function runImport(job, contacts) {
  for (const c of contacts) {
    if (job.cancel) break;
    try { await importOne(c, job); } catch (e) { job.errors++; job.lastError = String(e.message || e).slice(0, 200); }
    job.done++;
    await sleep(IMPORT_PAUSE_MS);
  }
  job.running = false; job.finishedAt = new Date().toISOString();
  audit(null, 'admin_clients_import_done', { total: job.total, created: job.created, updated: job.updated, withCard: job.withCard, noStatus: job.noStatus, errors: job.errors }, job.adminId, null);
}

/** CSV simple (en-têtes : email, phone, firstName/prenom, lastName/nom) ou JSON. */
function parseContacts(body) {
  if (Array.isArray(body.contacts)) return body.contacts;
  if (typeof body.csv !== 'string') return [];
  const lines = body.csv.split(/\r?\n/).filter(l => l.trim());
  const split = (l) => l.split(/[;,\t]/).map(x => x.trim().replace(/^"|"$/g, ''));
  const head = split(lines.shift() || '').map(h => h.toLowerCase());
  const col = (...names) => head.findIndex(h => names.includes(h));
  const ie = col('email', 'courriel'), ip = col('phone', 'téléphone', 'telephone', 'cellulaire'), ifn = col('firstname', 'first_name', 'prénom', 'prenom'), iln = col('lastname', 'last_name', 'nom');
  return lines.map(l => { const v = split(l); return { email: v[ie], phone: v[ip], firstName: v[ifn], lastName: v[iln] }; });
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
      (select count(*) from clients where source='import_ac')::int imported,
      (select count(*) from loans where card_state='active')::int active_cards,
      (select count(distinct client_id) from audit where event like 'login%' and at > now() - interval '7 days')::int logins_7d,
      (select count(*) from audit where event='twist_code_shown' and at > now() - interval '7 days')::int codes_7d,
      (select count(*) from audit where event='password_fail' and at > now() - interval '24 hours')::int fails_24h,
      (select count(*) from merchants where active)::int merchants`)).rows[0];
    return json(res, 200, r);
  }


  /* ---- import de clients ---- */
  if (p === '/api/admin/clients/import' && req.method === 'GET') return json(res, 200, { job: importJob });
  if (p === '/api/admin/clients/import' && req.method === 'POST') {
    if (!isSuper) return deny();
    if (importJob?.running) return json(res, 409, { error: 'running', job: importJob });
    let body; try { body = await readBody(req, 2_000_000); } catch { return json(res, 413, { error: 'too_large' }); }
    const contacts = parseContacts(body).filter(c => c && (l10(c.phone).length === 10 || /\S+@\S+/.test(String(c.email || '')))).slice(0, 5000);
    if (!contacts.length) return json(res, 400, { error: 'empty' });
    importJob = { running: true, total: contacts.length, done: 0, created: 0, updated: 0, withCard: 0, noStatus: 0, statusToday: 0, merged: 0, skipped: 0, errors: 0,
      label: cleanStr(body.label, 120), startedAt: new Date().toISOString(), today: torontoDay(new Date()), adminId: admin.id, by: admin.email };
    log(null, 'admin_clients_import', { total: contacts.length, label: importJob.label });
    runImport(importJob, contacts);
    return json(res, 202, { job: importJob });
  }
  if (p === '/api/admin/clients/import/cancel' && req.method === 'POST') {
    if (!isSuper) return deny();
    if (importJob?.running) importJob.cancel = true;
    return json(res, 200, { job: importJob });
  }
  /* ---- clients ---- */
  if (req.method === 'GET' && p === '/api/admin/clients') {
    const term = cleanStr(q.get('q'), 100).trim().toLowerCase();
    const page = Math.max(0, Number(q.get('page')) || 0);
    const like = `%${term.replace(/[%_]/g, '')}%`;
    const digits = term.replace(/\D/g, '');
    const r = await pool.query(`
      select c.id, c.first_name, c.last_name, c.email, c.phone_last10, c.blocked, c.last_login_at, c.created_at, c.source,
             (c.password_hash is not null) has_password,
             l.loan_id, l.card_number, l.product_description, l.card_state, l.credit_limit, l.available_credit, l.balance, l.synced_at
      from clients c
      left join lateral (select * from loans where client_id=c.id order by synced_at desc limit 1) l on true
      where $1 = '' or lower(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) like $2 or lower(coalesce(c.email,'')) like $2
            or ($3 <> '' and (c.phone_last10 like '%' || $3 || '%' or l.loan_id like '%' || $3 || '%' or l.card_number like '%' || $3 || '%'))
      order by coalesce(c.last_login_at, c.created_at) desc
      limit ${PAGE + 1} offset $4`, [term, like, digits, page * PAGE]);
    return json(res, 200, { items: r.rows.slice(0, PAGE), more: r.rows.length > PAGE });
  }

  let m;
  if ((m = p.match(/^\/api\/admin\/clients\/(\d+)$/)) && req.method === 'GET') {
    const id = Number(m[1]);
    const c = (await pool.query(`select id, first_name, last_name, email, phone_last10, address_line1, address_line2, city, province, postal_code,
      fin_user_id, blocked, created_at, updated_at, last_login_at, password_set_at, ac_contact_id, source, imported_at, ac_updated_at, (password_hash is not null) has_password from clients where id=$1`, [id])).rows[0];
    if (!c) return json(res, 404, { error: 'not_found' });
    const loans = (await pool.query('select loan_id, card_number, contract_expiration, product_code, product_description, card_state, credit_limit, balance, processing_amount, available_credit, raw, source_updated_at, synced_at from loans where client_id=$1 order by synced_at desc', [id])).rows;
    const sessions = (await pool.query(`select method, created_at, expires_at from sessions where client_id=$1 and expires_at > now() and method is distinct from 'impersonate' order by created_at desc`, [id])).rows;
    const activity = (await pool.query(`select a.at, a.event, a.detail, a.ip, ad.email admin_email from audit a left join admins ad on ad.id=a.admin_id
      where a.client_id=$1 order by a.at desc limit 200`, [id])).rows;
    log(id, 'admin_view_client');
    return json(res, 200, { client: c, loans, sessions, activity });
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
    const r = await pool.query('select id, data, active, sort, updated_at from merchants order by sort, id');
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
