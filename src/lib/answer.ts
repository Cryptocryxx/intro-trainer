import { normalize } from './text';

/** Findet ein Jahr im gesprochenen Text: "1982", aber auch "82" oder "neunzehnhundertzweiundachtzig" (als Ziffern). */
export function parseSpokenYear(text: string, now = new Date().getFullYear()): number | null {
  // Meist kommt das Jahr zuletzt ("Africa von Toto 1982"), also die letzte Zahl nehmen
  const last = (re: RegExp) => [...text.matchAll(re)].pop();
  const four = last(/\b(19\d{2}|20\d{2})\b/g);
  if (four) {
    const y = Number(four[1]);
    return y <= now ? y : null;
  }
  // "neunzehn zweiundachtzig" wird oft zu "19 82"
  const split = last(/\b(19|20)\s+(\d{2})\b/g);
  if (split) {
    const y = Number(split[1] + split[2]);
    return y <= now ? y : null;
  }
  const two = last(/\b(\d{2})(?:er)?\b/g);
  if (two) {
    const yy = Number(two[1]);
    return yy <= now % 100 ? 2000 + yy : 1900 + yy;
  }
  return null;
}

const FILLER = new Set(['von', 'by', 'the', 'der', 'die', 'das', 'und', 'and', 'ist', 'es', 'ich', 'glaube', 'denke', 'aus', 'jahr', 'song', 'titel', 'interpret', 'mit', 'feat', 'featuring']);

function tokens(s: string): string[] {
  return normalize(s)
    .split(' ')
    .filter((t) => t && !/^\d+$/.test(t));
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

function close(a: string, b: string): boolean {
  if (a === b) return true;
  const tol = Math.max(a.length, b.length) >= 8 ? 2 : Math.max(a.length, b.length) >= 4 ? 1 : 0;
  return editDistance(a, b) <= tol;
}

/**
 * Anteil der Wörter von target, die (ungefähr) im gesprochenen Text vorkommen.
 * Füllwörter zählen nur, wenn das Ziel nur aus ihnen besteht.
 */
export function matchScore(spoken: string, target: string): number {
  const heard = tokens(spoken);
  // Zusammengeschriebenes auch erkennen: "acdc" vs "ac dc"
  const heardJoined = heard.join('');
  let want = tokens(target);
  const meaningful = want.filter((t) => !FILLER.has(t));
  if (meaningful.length) want = meaningful;
  if (!want.length) return 0;
  if (want.length > 1 && heardJoined.includes(want.join(''))) return 1;
  const hit = want.filter((w) => heard.some((h) => close(h, w))).length;
  return hit / want.length;
}

export type SpokenAnswer = { year: number | null; titel: boolean; interpret: boolean; heard: string };

/** Bewertet die erkannten Varianten gegen den Song; nimmt pro Teil die beste Variante. */
export function gradeSpoken(alternatives: string[], title: string, artists: string[]): SpokenAnswer {
  let titel = false;
  let interpret = false;
  let year: number | null = null;
  for (const alt of alternatives) {
    if (!titel && matchScore(alt, title) >= 0.6) titel = true;
    if (!interpret && artists.some((a) => matchScore(alt, a) >= 0.6)) interpret = true;
    if (year === null) year = parseSpokenYear(alt);
  }
  return { year, titel, interpret, heard: alternatives[0] ?? '' };
}
