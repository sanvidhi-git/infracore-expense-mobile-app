import * as SecureStore from 'expo-secure-store';

import { frappeErrorMessage, normaliseServerUrl } from './util';

const KEY_SERVER = 'server_url';
const KEY_USER = 'login_user';
const KEY_PASS = 'login_pass';
const TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  status: number;
  excType?: string;
  constructor(message: string, status: number, excType?: string) {
    super(message);
    this.status = status;
    this.excType = excType;
  }
}

type Params = Record<string, string | number | boolean | null | undefined>;

/**
 * Thin client for Frappe. Uses the normal session cookie from /api/method/login,
 * which Android's native cookie store keeps between app launches. The username and
 * password are kept in the encrypted secure store only so that an expired session
 * can be renewed silently while the user is on site.
 */
class Api {
  baseUrl = '';
  private csrfToken = '';
  private reloginInFlight: Promise<void> | null = null;

  async init(defaultUrl: string): Promise<{ user: string | null }> {
    this.baseUrl = (await SecureStore.getItemAsync(KEY_SERVER)) || normaliseServerUrl(defaultUrl);
    return { user: await SecureStore.getItemAsync(KEY_USER) };
  }

  setCsrfToken(token?: string) {
    this.csrfToken = token || '';
  }

  async login(serverUrl: string, usr: string, pwd: string) {
    this.baseUrl = normaliseServerUrl(serverUrl);
    await this.rawLogin(usr, pwd);
    await SecureStore.setItemAsync(KEY_SERVER, this.baseUrl);
    await SecureStore.setItemAsync(KEY_USER, usr);
    await SecureStore.setItemAsync(KEY_PASS, pwd);
  }

  private async rawLogin(usr: string, pwd: string) {
    const res = await this.fetchWithTimeout(`${this.baseUrl}/api/method/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ usr, pwd }),
      credentials: 'include',
    });
    const body = await safeJson(res);
    if (!res.ok) {
      const msg = res.status === 401 ? 'Wrong username or password.' : frappeErrorMessage(body, res.status);
      throw new ApiError(msg, res.status, body?.exc_type);
    }
    this.csrfToken = '';
  }

  async logout() {
    try {
      await this.fetchWithTimeout(`${this.baseUrl}/api/method/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // offline logout still clears local credentials
    }
    this.csrfToken = '';
    await SecureStore.deleteItemAsync(KEY_USER);
    await SecureStore.deleteItemAsync(KEY_PASS);
  }

  /** Re-login with the stored credentials. Shared by concurrent callers. */
  private relogin(): Promise<void> {
    if (!this.reloginInFlight) {
      this.reloginInFlight = (async () => {
        const usr = await SecureStore.getItemAsync(KEY_USER);
        const pwd = await SecureStore.getItemAsync(KEY_PASS);
        if (!usr || !pwd) throw new ApiError('Your session has ended. Please log in again.', 401);
        await this.rawLogin(usr, pwd);
      })().finally(() => {
        this.reloginInFlight = null;
      });
    }
    return this.reloginInFlight;
  }

  get<T>(method: string, params?: Params) {
    return this.call<T>('GET', method, params);
  }

  post<T>(method: string, body?: Params | FormData) {
    return this.call<T>('POST', method, undefined, body);
  }

  private async call<T>(verb: 'GET' | 'POST', method: string, params?: Params, body?: Params | FormData, retried = false): Promise<T> {
    let url = `${this.baseUrl}/api/method/${method}`;
    if (params) {
      const qs = Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&');
      if (qs) url += `?${qs}`;
    }
    const headers: Record<string, string> = { Accept: 'application/json' };
    let payload: BodyInit | undefined;
    if (body instanceof FormData) {
      payload = body; // fetch sets the multipart boundary itself
    } else if (body) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (verb === 'POST' && this.csrfToken) headers['X-Frappe-CSRF-Token'] = this.csrfToken;

    const res = await this.fetchWithTimeout(url, { method: verb, headers, body: payload, credentials: 'include' });
    const json = await safeJson(res);

    if ((res.status === 401 || res.status === 403) && !retried && isSessionProblem(json)) {
      await this.relogin();
      if (method !== 'infracore_mobile.api.session.bootstrap') {
        // a fresh session needs a fresh CSRF token
        const boot = await this.call<{ csrf_token?: string }>('GET', 'infracore_mobile.api.session.bootstrap', undefined, undefined, true);
        this.csrfToken = boot.csrf_token || '';
      }
      return this.call<T>(verb, method, params, body, true);
    }
    if (!res.ok) {
      throw new ApiError(frappeErrorMessage(json, res.status), res.status, json?.exc_type);
    }
    return (json?.message ?? json) as T;
  }

  fileUrl(path?: string | null) {
    if (!path) return '';
    return path.startsWith('http') ? path : `${this.baseUrl}${path}`;
  }

  private async fetchWithTimeout(url: string, init: RequestInit) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (e) {
      throw new Error(e instanceof Error && e.name === 'AbortError' ? 'Request timed out' : 'Network request failed');
    } finally {
      clearTimeout(timer);
    }
  }
}

async function safeJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** 401/403 caused by a missing or expired session (as opposed to a real permission error). */
function isSessionProblem(json: any): boolean {
  const exc = String(json?.exc_type || '');
  if (exc === 'AuthenticationError' || exc === 'SessionExpired' || exc === 'CSRFTokenError') return true;
  const text = JSON.stringify(json || {});
  return exc === 'PermissionError' && /Guest|not permitted|Login/i.test(text);
}

export const api = new Api();
