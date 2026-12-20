import { CLIENT_ID, REDIRECT_URI, SCOPES } from '../config';

type Tokens = { access: string; refresh: string; expiresAt: number };

const TOKENS = 'it.tokens';
const VERIFIER = 'it.pkce.verifier';
const STATE = 'it.pkce.state';

export class AuthRequired extends Error {
  constructor(message = 'Anmeldung nötig') {
    super(message);
    this.name = 'AuthRequired';
  }
}

function randomString(len: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function readTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKENS);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

function writeTokens(t: Tokens | null): void {
  if (t) localStorage.setItem(TOKENS, JSON.stringify(t));
  else localStorage.removeItem(TOKENS);
}

export function isLoggedIn(): boolean {
  return readTokens() !== null;
}

export async function login(): Promise<void> {
  const verifier = randomString(64);
  const state = randomString(16);
  localStorage.setItem(VERIFIER, verifier);
  localStorage.setItem(STATE, state);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    scope: SCOPES.join(' '),
    code_challenge_method: 'S256',
    code_challenge: await challengeFor(verifier),
    redirect_uri: REDIRECT_URI,
    state,
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

export function logout(): void {
  writeTokens(null);
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (res.status >= 500) throw new Error('Spotify ist gerade nicht erreichbar. Versuch es gleich noch mal.');
  if (!res.ok || !json.access_token) {
    // invalid_grant: Refresh-Token abgelaufen (nach 6 Monaten) oder widerrufen. Nicht erneut versuchen.
    writeTokens(null);
    throw new AuthRequired(json.error === 'invalid_grant' ? 'Anmeldung abgelaufen' : 'Anmeldung fehlgeschlagen');
  }
  const prev = readTokens();
  const t: Tokens = {
    access: json.access_token,
    refresh: json.refresh_token ?? prev?.refresh ?? '',
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
  };
  writeTokens(t);
  return t;
}

/**
 * Prüft beim Start, ob Spotify gerade mit ?code=… zurückgeleitet hat.
 * Gibt eine Fehlermeldung zurück oder null.
 */
let redirectOnce: Promise<string | null> | null = null;
export function handleRedirect(): Promise<string | null> {
  redirectOnce ??= handleRedirectInner();
  return redirectOnce;
}

async function handleRedirectInner(): Promise<string | null> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (!code && !error) return null;
  const state = url.searchParams.get('state');
  window.history.replaceState(null, '', import.meta.env.BASE_URL);
  if (error || !code) return error === 'access_denied' ? 'Du hast die Anmeldung abgebrochen.' : `Spotify meldet: ${error}`;
  const verifier = localStorage.getItem(VERIFIER);
  if (!verifier || state !== localStorage.getItem(STATE)) {
    return 'Die Anmeldung passt nicht zu dieser Sitzung. Versuch es noch mal.';
  }
  localStorage.removeItem(VERIFIER);
  localStorage.removeItem(STATE);
  try {
    await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI, code_verifier: verifier });
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

let refreshing: Promise<Tokens> | null = null;

export async function getAccessToken(): Promise<string> {
  const t = readTokens();
  if (!t) throw new AuthRequired();
  if (t.expiresAt - 60_000 > Date.now()) return t.access;
  if (!t.refresh) {
    writeTokens(null);
    throw new AuthRequired('Anmeldung abgelaufen');
  }
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh }).finally(() => {
    refreshing = null;
  });
  return (await refreshing).access;
}

/** Erzwingt einen neuen Token, z. B. nach einer 401-Antwort. */
export async function forceRefresh(): Promise<string> {
  const t = readTokens();
  if (!t) throw new AuthRequired();
  writeTokens({ ...t, expiresAt: 0 });
  return getAccessToken();
}
