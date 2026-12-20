import { AuthRequired, forceRefresh, getAccessToken } from './auth';
import type { Card, Deck } from '../types';
import { cleanTitle } from '../lib/text';

const BASE = 'https://api.spotify.com/v1';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function call<T>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
  const token = attempt === 1 ? await forceRefresh() : await getAccessToken();
  const res = await fetch(path.startsWith('http') ? path : BASE + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (res.status === 401 && attempt === 0) return call<T>(path, init, 1);
  if (res.status === 401) throw new AuthRequired('Anmeldung abgelaufen');
  if (res.status === 429 && attempt < 3) {
    const wait = Number(res.headers.get('Retry-After') ?? '2');
    await new Promise((r) => setTimeout(r, Math.min(wait, 30) * 1000));
    return call<T>(path, init, attempt + 1);
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = (await res.json()) as { error?: { message?: string; reason?: string } };
      msg = j.error?.reason ?? j.error?.message ?? msg;
    } catch {
      /* kein JSON */
    }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

type Image = { url: string; width: number | null; height: number | null };
type Artist = { name: string };
type TrackObject = {
  type: 'track';
  id: string | null;
  uri: string;
  name: string;
  is_local?: boolean;
  artists: Artist[];
  album: { name: string; release_date: string; images: Image[] };
  external_ids?: { isrc?: string };
};
type PlaylistItem = { is_local?: boolean; item?: TrackObject | { type: string } | null; track?: TrackObject | { type: string } | null };
type Page<T> = { items: T[]; next: string | null; total: number };

function pickImage(images: Image[] | undefined, min = 300): string | undefined {
  if (!images?.length) return undefined;
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find((i) => (i.width ?? 0) >= min) ?? sorted[sorted.length - 1]).url;
}

export function trackToCard(t: TrackObject): Card | null {
  if (!t.id || t.is_local) return null;
  const year = parseInt((t.album.release_date ?? '').slice(0, 4), 10);
  if (!Number.isFinite(year) || year < 1900) return null;
  return {
    id: t.id,
    uri: t.uri,
    rawTitle: t.name,
    title: cleanTitle(t.name),
    artist: t.artists.map((a) => a.name).join(', '),
    primaryArtist: t.artists[0]?.name ?? '',
    isrc: t.external_ids?.isrc?.toUpperCase(),
    cover: pickImage(t.album.images),
    spotifyYear: year,
    album: t.album.name,
  };
}

export async function getMe(): Promise<{ id: string; display_name: string | null; product?: string }> {
  return call('/me');
}

export async function loadDeck(playlistId: string, onProgress?: (done: number, total: number) => void): Promise<Deck> {
  const meta = await call<{ name: string; images: Image[] | null }>(
    `/playlists/${playlistId}?fields=name,images`,
  );
  const cards: Card[] = [];
  const seen = new Set<string>();
  let url: string | null = `/playlists/${playlistId}/items?limit=100&additional_types=track&market=from_token`;
  let done = 0;
  while (url) {
    const page: Page<PlaylistItem> = await call<Page<PlaylistItem>>(url);
    for (const it of page.items) {
      done++;
      const obj = it.item ?? it.track;
      if (!obj || obj.type !== 'track' || it.is_local) continue;
      const card = trackToCard(obj as TrackObject);
      if (card && !seen.has(card.id)) {
        seen.add(card.id);
        cards.push(card);
      }
    }
    onProgress?.(done, page.total);
    url = page.next;
  }
  return { playlistId, name: meta.name, cover: pickImage(meta.images ?? undefined, 120), cards, loadedAt: Date.now() };
}

export type Device = { id: string | null; name: string; type: string; is_active: boolean; is_restricted: boolean };

export async function getDevices(): Promise<Device[]> {
  const r = await call<{ devices: Device[] }>('/me/player/devices');
  return r?.devices ?? [];
}

/** Was gerade läuft und wo. Spotify kennt das aktive Gerät hier oft, auch wenn die Geräteliste leer ist. */
export async function getPlaybackState(): Promise<{ device: Device; is_playing: boolean } | null> {
  const r = await call<{ device: Device; is_playing: boolean } | undefined>('/me/player');
  return r?.device ? r : null;
}

/** Spielt auf dem gerade aktiven Gerät ab, ohne Geräte-ID. */
export async function playActive(uri: string, positionMs = 0): Promise<void> {
  await call('/me/player/play', { method: 'PUT', body: JSON.stringify({ uris: [uri], position_ms: positionMs }) });
}

export async function playOn(deviceId: string, uri: string, positionMs = 0): Promise<void> {
  await call(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
    method: 'PUT',
    body: JSON.stringify({ uris: [uri], position_ms: positionMs }),
  });
}

/** Macht ein Gerät bei Spotify zum aktiven Gerät (ohne abzuspielen). */
export async function transferTo(deviceId: string): Promise<void> {
  await call('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [deviceId], play: false }) });
}

export async function pauseOn(deviceId: string): Promise<void> {
  try {
    await call(`/me/player/pause?device_id=${encodeURIComponent(deviceId)}`, { method: 'PUT' });
  } catch (e) {
    // Schon pausiert? Dann meldet Spotify 403, das ist egal.
    if (!(e instanceof ApiError && e.status === 403)) throw e;
  }
}

export async function resumeOn(deviceId: string): Promise<void> {
  await call(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, { method: 'PUT' });
}

export async function seekOn(deviceId: string, positionMs: number): Promise<void> {
  await call(`/me/player/seek?position_ms=${Math.round(positionMs)}&device_id=${encodeURIComponent(deviceId)}`, {
    method: 'PUT',
  });
}
