import { normalize } from './text';

type MbRecording = {
  id: string;
  score?: number;
  title: string;
  video?: boolean;
  disambiguation?: string;
  isrcs?: string[];
  'first-release-date'?: string;
  'artist-credit'?: { name: string; artist?: { name: string } }[];
};

const SKIP = /\b(live|demo|remix|acoustic|instrumental|karaoke|cover|rehearsal|session|take \d)\b/i;

function esc(s: string): string {
  return s.replace(/(["\\])/g, '\\$1');
}

export function buildQuery(title: string, artist: string, isrc?: string): string {
  const byName = `(recording:"${esc(title)}" AND artistname:"${esc(artist)}")`;
  return isrc ? `isrc:${isrc} OR ${byName}` : byName;
}

/** Wählt aus den Treffern das früheste Erscheinungsjahr derselben Aufnahme bzw. desselben Songs. */
export function pickEarliestYear(recs: MbRecording[], title: string, artist: string, isrc?: string): number | null {
  const wantTitle = normalize(title);
  const wantArtist = normalize(artist);
  let best: number | null = null;
  for (const r of recs) {
    if (r.video) continue;
    if (r.disambiguation && SKIP.test(r.disambiguation)) continue;
    const sameIsrc = !!isrc && (r.isrcs ?? []).includes(isrc);
    const sameTitle = normalize(r.title) === wantTitle;
    const credits = (r['artist-credit'] ?? []).map((c) => normalize(c.artist?.name ?? c.name));
    const sameArtist = credits.some((n) => n === wantArtist || n.includes(wantArtist) || wantArtist.includes(n));
    if (!sameIsrc && !(sameTitle && sameArtist && (r.score ?? 0) >= 85)) continue;
    const y = parseInt((r['first-release-date'] ?? '').slice(0, 4), 10);
    if (!Number.isFinite(y) || y < 1900) continue;
    if (best === null || y < best) best = y;
  }
  return best;
}

let last = 0;
async function throttle(): Promise<void> {
  // MusicBrainz erlaubt im Schnitt eine Anfrage pro Sekunde
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
}

export async function findOriginalYear(title: string, artist: string, isrc?: string): Promise<number | null> {
  await throttle();
  const q = encodeURIComponent(buildQuery(title, artist, isrc));
  const res = await fetch(`https://musicbrainz.org/ws/2/recording?query=${q}&fmt=json&limit=25`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 503 || res.status === 429) {
    await new Promise((r) => setTimeout(r, 3000));
    throw new Error('musicbrainz-busy');
  }
  if (!res.ok) throw new Error(`musicbrainz-${res.status}`);
  const data = (await res.json()) as { recordings?: MbRecording[] };
  return pickEarliestYear(data.recordings ?? [], title, artist, isrc);
}
