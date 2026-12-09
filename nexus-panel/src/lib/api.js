/* NEXUS · API client — talks to the panel backend over same-origin /api */

export const DB = '/api';
export const ADMIN_EMAIL = 'admin@kohlimods.app';
export const TOKEN_KEY = 'nx.token';
export const SESSION_KEY = 'nx.session';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}
export function setToken(t) {
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
}

function qs(params = {}) {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function request(path, { method = 'GET', body, headers = {}, raw = false, timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const isForm = body instanceof FormData;
  const token = getToken();

  try {
    const res = await fetch(DB + path, {
      method,
      headers: {
        ...(isForm ? {} : JSON_HEADERS),
        ...(token ? { Authorization: token } : {}),
        ...headers,
      },
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });

    if (res.status === 401 && token && !path.includes('auth-with')) {
      onUnauthorized && onUnauthorized();
    }
    if (res.status === 204) return null;

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text };
    }

    if (!res.ok) {
      const msg =
        (data && (data.message || (data.data && Object.values(data.data)[0]?.message))) ||
        `Request failed (${res.status})`;
      throw new ApiError(msg, res.status, data);
    }
    return raw ? data : data;
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('The request timed out. Check your connection.', 0, null);
    if (e instanceof ApiError) throw e;
    throw new ApiError('Network unreachable. Check your connection.', 0, null);
  } finally {
    clearTimeout(timer);
  }
}

/* ── auth ─────────────────────────────────────────────────────────── */
export async function signUp({ email, password, name }) {
  const user = await request('/collections/users/records', {
    method: 'POST',
    body: { email, password, passwordConfirm: password, name, verified: false },
  });
  const auth = await signIn({ email, password });
  return { user, auth };
}

export async function signIn({ email, password }) {
  const data = await request('/collections/users/auth-with-password', {
    method: 'POST',
    body: { identity: email, password },
  });
  setToken(data.token);
  return data;
}

export function signOut() {
  setToken('');
  localStorage.removeItem(SESSION_KEY);
}

export async function refreshAuth() {
  const data = await request('/collections/users/auth-refresh', { method: 'POST' });
  if (data && data.token) setToken(data.token);
  return data;
}

export async function requestPasswordReset(email) {
  return request('/collections/users/request-password-reset', { method: 'POST', body: { email } });
}

/* ── records ──────────────────────────────────────────────────────── */
export const list = (collection, params) => request(`/collections/${collection}/records${qs(params)}`);
export const getOne = (collection, id, params) =>
  request(`/collections/${collection}/records/${id}${qs(params)}`);
export const create = (collection, body) =>
  request(`/collections/${collection}/records`, { method: 'POST', body });
export const update = (collection, id, body) =>
  request(`/collections/${collection}/records/${id}`, { method: 'PATCH', body });
export const remove = (collection, id) =>
  request(`/collections/${collection}/records/${id}`, { method: 'DELETE' });

/** walk every page, small page size to keep memory flat */
export async function listAll(collection, params = {}, cap = 500) {
  const out = [];
  let page = 1;
  const perPage = 100;
  while (out.length < cap) {
    const res = await list(collection, { ...params, page, perPage });
    out.push(...(res.items || []));
    if (!res.items || res.items.length < perPage || page >= (res.totalPages || 1)) break;
    page += 1;
  }
  return out.slice(0, cap);
}

export function fileUrl(record, filename) {
  if (!record || !filename) return '';
  return `${DB}/collections/${record.collectionName}/${record.id}/${filename}`;
}
