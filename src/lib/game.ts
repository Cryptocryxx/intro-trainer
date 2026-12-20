import type { Attempt, Box, Card, CardProgress } from '../types';
import { decadeOf } from './text';

const DAY = 24 * 60 * 60 * 1000;

/** Jahr: genau 3, bis 2 daneben 2, bis 5 daneben 1. Titel und Interpret je 1. */
export function yearPoints(diff: number): number {
  const d = Math.abs(diff);
  if (d === 0) return 3;
  if (d <= 2) return 2;
  if (d <= 5) return 1;
  return 0;
}

export const MAX_POINTS_PER_CARD = 5;

export function cardPoints(diff: number, titel: boolean, interpret: boolean): number {
  return yearPoints(diff) + (titel ? 1 : 0) + (interpret ? 1 : 0);
}

/** Sitzt die Karte? Jahr höchstens 2 daneben, Titel und Interpret gewusst. */
export function isCorrect(diff: number, titel: boolean, interpret: boolean): boolean {
  return Math.abs(diff) <= 2 && titel && interpret;
}

const INTERVAL: Record<Box, number> = { 0: 0, 1: 0, 2: DAY, 3: 3 * DAY };

export function nextProgress(prev: CardProgress | undefined, correct: boolean, now: number): CardProgress {
  const seen = (prev?.seen ?? 0) + 1;
  if (!correct) return { box: 1, due: now, seen };
  const from = prev?.box ?? 0;
  const box = (from === 0 ? 2 : Math.min(3, from + 1)) as Box;
  // Wer schon "sicher" ist, kommt mit jedem Treffer seltener dran
  const extra = from === 3 ? 4 * DAY : 0;
  return { box, due: now + INTERVAL[box] + extra, seen };
}

export type DecadeStat = { decade: number; tries: number; hits: number; rate: number | null; cards: number };

export function decadeStats(cards: Card[], yearOf: (c: Card) => number, history: Attempt[]): DecadeStat[] {
  const map = new Map<number, DecadeStat>();
  for (const c of cards) {
    const d = decadeOf(yearOf(c));
    const s = map.get(d) ?? { decade: d, tries: 0, hits: 0, rate: null, cards: 0 };
    s.cards++;
    map.set(d, s);
  }
  for (const a of history) {
    const s = map.get(decadeOf(a.year));
    if (!s) continue;
    s.tries++;
    if (Math.abs(a.guess - a.year) <= 2) s.hits++;
  }
  for (const s of map.values()) s.rate = s.tries ? s.hits / s.tries : null;
  return [...map.values()].sort((a, b) => a.decade - b.decade);
}

/** Schwächstes Jahrzehnt mit genug Versuchen, sonst null. */
export function weakestDecade(stats: DecadeStat[], minTries = 5): number | null {
  const ok = stats.filter((s) => s.rate !== null && s.tries >= minTries);
  if (ok.length < 2) return null;
  const rs = ok.map((s) => s.rate as number);
  if (Math.max(...rs) === Math.min(...rs)) return null;
  ok.sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0));
  return ok[0].decade;
}

/**
 * Stellt eine Runde zusammen: erst fällige wackelige Songs (höchstens 5),
 * dann neue, dann fällige sichere. Schwache Jahrzehnte werden bevorzugt.
 */
export function pickRound(
  cards: Card[],
  progress: Record<string, CardProgress>,
  stats: DecadeStat[],
  yearOf: (c: Card) => number,
  size: number,
  now: number,
  rand: () => number = Math.random,
): string[] {
  const rate = new Map(stats.map((s) => [s.decade, s.rate ?? 0.5]));
  const weight = (c: Card) => (1 - (rate.get(decadeOf(yearOf(c))) ?? 0.5)) + rand() * 0.6;
  const byWeight = (list: Card[]) => list.map((c) => [weight(c), c] as const).sort((a, b) => b[0] - a[0]).map((x) => x[1]);

  const wackelig: Card[] = [];
  const neu: Card[] = [];
  const faellig: Card[] = [];
  const spaeter: Card[] = [];
  for (const c of cards) {
    const p = progress[c.id];
    if (!p || p.box === 0) neu.push(c);
    else if (p.due > now) spaeter.push(c);
    else if (p.box === 1) wackelig.push(c);
    else faellig.push(c);
  }

  const picked: Card[] = [];
  const take = (list: Card[], max: number) => {
    for (const c of list) {
      if (picked.length >= size || max <= 0) break;
      if (!picked.includes(c)) {
        picked.push(c);
        max--;
      }
    }
  };
  take(byWeight(wackelig), 5);
  take(byWeight(faellig), 3);
  take(byWeight(neu), size);
  take(byWeight(wackelig), size);
  take(byWeight(faellig), size);
  spaeter.sort((a, b) => progress[a.id].due - progress[b.id].due);
  take(spaeter, size);

  // Mischen, damit die Reihenfolge nicht verrät, was wackelig ist
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked.map((c) => c.id);
}

export function boxCounts(cards: Card[], progress: Record<string, CardProgress>): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (const c of cards) out[progress[c.id]?.box ?? 0]++;
  return out;
}

export function dueCount(cards: Card[], progress: Record<string, CardProgress>, now: number): number {
  return cards.filter((c) => {
    const p = progress[c.id];
    return p && p.box > 0 && p.due <= now;
  }).length;
}

export function median(nums: number[]): number {
  if (!nums.length) return 1990;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}
