/** Holt die Playlist-ID aus Link, URI oder roher ID. */
export function parsePlaylistId(input: string): string | null {
  const s = input.trim();
  const uri = s.match(/^spotify:(?:user:[^:]+:)?playlist:([A-Za-z0-9]{10,40})$/);
  if (uri) return uri[1];
  const url = s.match(/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(?:embed\/)?playlist\/([A-Za-z0-9]{10,40})/i);
  if (url) return url[1];
  if (/^[A-Za-z0-9]{22}$/.test(s)) return s;
  return null;
}

const VERSION_WORDS =
  'remaster|remastered|version|edit|mono|stereo|mix|live|single|re-recorded|rerecorded|anniversary|deluxe|bonus';

/** Entfernt Zusätze wie "- Remastered 2011", "(feat. X)" oder "- Radio Edit". */
export function cleanTitle(raw: string): string {
  let t = raw;
  // (feat. X), [feat. X], (with X)
  t = t.replace(/\s*[([](?:feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]/gi, '');
  // " - feat. X"
  t = t.replace(/\s+-\s+(?:feat\.?|ft\.?|featuring)\s.*$/i, '');
  // " - 2011 Remaster", " - Radio Edit", " - Live at Wembley"
  t = t.replace(new RegExp(`\\s+-\\s+[^-]*\\b(?:${VERSION_WORDS})\\b[^-]*$`, 'i'), '');
  // "(Remastered 2009)", "(Single Version)", "[2015 Remaster]"
  t = t.replace(new RegExp(`\\s*[([][^)\\]]*\\b(?:${VERSION_WORDS})\\b[^)\\]]*[)\\]]`, 'gi'), '');
  return t.trim() || raw.trim();
}

/** Vergleichsform: klein, ohne Akzente, Satzzeichen und "the". */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^the\s+/, '')
    .trim();
}

export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

export function decadeLabel(decade: number): string {
  return `${String(decade).slice(2)}er`;
}

/** 4200 → "4,2 Sek.", 23400 → "23 Sek.", 75000 → "1:15 Min." */
export function formatSeconds(ms: number): string {
  const sec = ms / 1000;
  if (sec >= 60) {
    const s = Math.round(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Min.`;
  }
  return sec < 10 ? `${sec.toFixed(1).replace('.', ',')} Sek.` : `${Math.round(sec)} Sek.`;
}

export function averageMs(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => typeof x === 'number' && x > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
