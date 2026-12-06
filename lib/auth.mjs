import { cache } from 'react';
import { cookies } from 'next/headers';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { asActor, demo } from './db.mjs';

const cookieName = 'truth_academy_session';
const lifetime = 60 * 60;
const networkRoles = ['sales_manager', 'master', 'supermaster'];
const demoAccounts = [
  ['anna', 'venditore'], ['marco', 'venditore'], ['elena', 'area_manager'],
  ['luca', 'sales_manager'], ['sara', 'store_manager'], ['giorgio', 'master'],
  ['giulia', 'supermaster'], ['paolo', 'venditore'],
];

export const roleLabels = {
  venditore: 'Venditore', store_manager: 'Store Manager', area_manager: 'Area Manager',
  sales_manager: 'Sales Manager', master: 'Master', supermaster: 'Supermaster',
};
export const canMonitor = role => role === 'area_manager' || networkRoles.includes(role);

function demoIdentity(index) {
  const [, role] = demoAccounts[index];
  return {
    id: '10000000-0000-4000-8000-00000000000' + (index + 1), role,
    scope: role === 'area_manager' ? ['10000000-0000-4000-8000-000000000001'] : [],
  };
}

function digest(payload) {
  globalThis.academyDemoSigningKey ??= randomBytes(32);
  return createHmac('sha256', globalThis.academyDemoSigningKey).update(payload).digest();
}

function readDemoToken(token) {
  const [index, expiry, signature, extra] = token.split('.');
  if (extra !== undefined || !/^[0-7]$/.test(index) || !/^\d+$/.test(expiry) ||
      Number(expiry) < Date.now() || !/^[a-f0-9]{64}$/.test(signature ?? '')) return null;
  return timingSafeEqual(digest(index + '.' + expiry), Buffer.from(signature, 'hex'))
    ? demoIdentity(Number(index)) : null;
}

async function verum(endpoint, token, init) {
  const base = process.env.ACADEMY_AUTH_URL;
  const key = process.env.ACADEMY_AUTH_KEY;
  if (!key || !base || new URL(base).origin !== base || !base.startsWith('https://')) {
    throw new Error('Academy identity provider is not configured');
  }
  const headers = { apikey: key, ...init?.headers };
  if (token) headers.Authorization = 'Bearer ' + token;
  return fetch(base + endpoint, { ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(8000) });
}

async function projection(table, fields, token, filters) {
  const rows = [];
  const params = new URLSearchParams({ select: fields, ...filters });
  // Page by the actual number returned so a lower server limit cannot expand the scope.
  while (true) {
    params.set('offset', String(rows.length));
    params.set('limit', '500');
    const response = await verum('/rest/v1/' + table + '?' + params, token);
    if (!response.ok) throw new Error('Corporate authorization read failed');
    const page = await response.json();
    if (!page.length) return rows;
    rows.push(...page);
    if (rows.length > 20000) throw new Error('Corporate authorization exceeds configured limit');
  }
}

async function resolveVerum(token) {
  const response = await verum('/auth/v1/user', token);
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error('Identity provider failed');
  const { id } = await response.json();
  if (!id) return null;
  const user = { user_id: 'eq.' + id };
  const roles = await projection('utenti_ruoli', 'ruolo', token, { ...user, order: 'user_id' });
  if (roles.length !== 1) return null;
  let { ruolo: role } = roles[0];

  if (!['master', 'supermaster'].includes(role)) {
    const profile = await projection('venditori_new', 'attivo,ruolo_commerciale', token, { ...user, order: 'id' });
    if (profile.length !== 1 || profile[0].attivo !== true) return null;
    if (role === 'venditore' && /^store[\s_-]+manager$/i.test(profile[0].ruolo_commerciale?.trim() ?? '')) {
      role = 'store_manager';
    }
  }
  if (!Object.hasOwn(roleLabels, role)) return null;
  if (role !== 'area_manager') return { id, role };

  const own = { am_user_id: 'eq.' + id };
  const [stores, sellers, visible] = await Promise.all([
    projection('am_pv_assegnati', 'store', token, { ...own, order: 'store' }),
    projection('am_venditori_assegnati', 'venditore_id::text', token, { ...own, order: 'venditore_id' }),
    projection('venditori_new', 'id::text,user_id,store', token, { attivo: 'eq.true', order: 'id' }),
  ]);
  const storeNames = new Set(stores.map(row => row.store));
  const sellerIds = new Set(sellers.map(row => row.venditore_id));
  const scope = visible.filter(row => row.user_id && (sellerIds.has(row.id) || storeNames.has(row.store)))
    .map(row => row.user_id);
  return { id, role, scope: [...new Set(scope)] };
}

async function academyProfile(identity) {
  if (!identity) return null;
  return asActor(identity, async tx => {
    const result = await tx.query('select id, name, role from academy.people where id=$1', [identity.id]);
    return result.rows.length ? { ...identity, ...result.rows[0] } : null;
  });
}

export const currentActor = cache(async () => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  return academyProfile(demo ? readDemoToken(token) : await resolveVerum(token));
});

export async function signIn(email, password) {
  let token;
  let maxAge = lifetime;
  let identity;
  if (demo) {
    const index = demoAccounts.findIndex(([name]) => email === name + '@academy.test');
    if (index < 0 || password !== 'TruthDemo2026!') return 'credentials';
    const payload = index + '.' + (Date.now() + lifetime * 1000);
    token = payload + '.' + digest(payload).toString('hex');
    identity = demoIdentity(index);
  } else {
    const response = await verum('/auth/v1/token?grant_type=password', undefined, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    if (response.status === 400 || response.status === 401 || response.status === 403) return 'credentials';
    if (!response.ok) throw new Error('Corporate sign-in failed');
    const data = await response.json();
    token = data.access_token;
    if (!token || !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new Error('Invalid auth session');
    maxAge = Math.min(lifetime, data.expires_in);
    identity = await resolveVerum(token);
  }
  if (!await academyProfile(identity)) return 'access';
  (await cookies()).set(cookieName, token, {
    httpOnly: true, sameSite: 'lax', path: '/', secure: !demo && process.env.NODE_ENV === 'production', maxAge,
  });
  return null;
}

export async function signOut() {
  (await cookies()).delete(cookieName);
}
