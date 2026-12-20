import { describe, expect, it } from 'vitest';
import { cleanTitle, decadeLabel, normalize, parsePlaylistId } from './text';
import { boxCounts, cardPoints, isCorrect, median, nextProgress, pickRound, yearPoints } from './game';
import { buildQuery, pickEarliestYear } from './musicbrainz';
import type { Card } from '../types';

describe('parsePlaylistId', () => {
  it('liest Links, URIs und IDs', () => {
    expect(parsePlaylistId('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc')).toBe('37i9dQZF1DXcBWIGoYBM5M');
    expect(parsePlaylistId('https://open.spotify.com/intl-de/playlist/4XcQ9hTqAbCdEfGhIjKlMn')).toBe('4XcQ9hTqAbCdEfGhIjKlMn');
    expect(parsePlaylistId('spotify:playlist:4XcQ9hTqAbCdEfGhIjKlMn')).toBe('4XcQ9hTqAbCdEfGhIjKlMn');
    expect(parsePlaylistId('4XcQ9hTqAbCdEfGhIjKlMn')).toBe('4XcQ9hTqAbCdEfGhIjKlMn');
    expect(parsePlaylistId('https://open.spotify.com/album/4XcQ9hTqAbCdEfGhIjKlMn')).toBeNull();
    expect(parsePlaylistId('hallo')).toBeNull();
  });
});

describe('cleanTitle', () => {
  it('entfernt Remaster, Versionen und Features', () => {
    expect(cleanTitle('Bohemian Rhapsody - Remastered 2011')).toBe('Bohemian Rhapsody');
    expect(cleanTitle('Smells Like Teen Spirit - 2021 Remaster')).toBe('Smells Like Teen Spirit');
    expect(cleanTitle("(I Can't Get No) Satisfaction - Mono Version")).toBe("(I Can't Get No) Satisfaction");
    expect(cleanTitle('Get Lucky (feat. Pharrell Williams & Nile Rodgers) - Radio Edit')).toBe('Get Lucky');
    expect(cleanTitle('Dancing Queen (Remastered 2001)')).toBe('Dancing Queen');
    expect(cleanTitle('Single Ladies (Put a Ring on It)')).toBe('Single Ladies (Put a Ring on It)');
    expect(cleanTitle('Live and Let Die')).toBe('Live and Let Die');
    expect(cleanTitle('Stay (with Justin Bieber)')).toBe('Stay');
  });
});

describe('normalize', () => {
  it('vergleicht robust', () => {
    expect(normalize('The Beatles')).toBe(normalize('Beatles'));
    expect(normalize('Beyoncé')).toBe('beyonce');
    expect(normalize("Guns N' Roses")).toBe('guns n roses');
  });
  it('Jahrzehnt-Label', () => {
    expect(decadeLabel(1970)).toBe('70er');
    expect(decadeLabel(2000)).toBe('00er');
  });
});

describe('Punkte', () => {
  it('Jahr', () => {
    expect(yearPoints(0)).toBe(3);
    expect(yearPoints(-2)).toBe(2);
    expect(yearPoints(5)).toBe(1);
    expect(yearPoints(6)).toBe(0);
  });
  it('Karte', () => {
    expect(cardPoints(1, true, false)).toBe(3);
    expect(isCorrect(2, true, true)).toBe(true);
    expect(isCorrect(3, true, true)).toBe(false);
    expect(isCorrect(0, true, false)).toBe(false);
  });
});

describe('Lernsystem', () => {
  const now = 1_000_000;
  it('falsch → wackelig, sofort fällig', () => {
    expect(nextProgress({ box: 3, due: 0, seen: 4 }, false, now)).toEqual({ box: 1, due: now, seen: 5 });
  });
  it('neu und richtig → fast sicher', () => {
    expect(nextProgress(undefined, true, now).box).toBe(2);
  });
  it('fast sicher und richtig → sicher', () => {
    expect(nextProgress({ box: 2, due: 0, seen: 1 }, true, now).box).toBe(3);
  });

  const mk = (i: number, year: number): Card => ({
    id: `c${i}`, uri: `u${i}`, title: `T${i}`, rawTitle: `T${i}`, artist: 'A', primaryArtist: 'A', spotifyYear: year, album: '',
  });
  const cards = Array.from({ length: 30 }, (_, i) => mk(i, 1960 + i));
  const yearOf = (c: Card) => c.spotifyYear;

  it('nimmt wackelige zuerst, keine Duplikate, richtige Größe', () => {
    const progress = {
      c1: { box: 1 as const, due: now - 1, seen: 1 },
      c2: { box: 1 as const, due: now - 1, seen: 1 },
      c3: { box: 3 as const, due: now + 999_999, seen: 3 },
    };
    const ids = pickRound(cards, progress, [], yearOf, 10, now, () => 0.5);
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids).toContain('c1');
    expect(ids).toContain('c2');
    expect(ids).not.toContain('c3');
  });
  it('kleiner Stapel', () => {
    expect(pickRound(cards.slice(0, 4), {}, [], yearOf, 10, now)).toHaveLength(4);
  });
  it('zählt Kästen', () => {
    expect(boxCounts(cards.slice(0, 3), { c0: { box: 2, due: 0, seen: 1 } })).toEqual([2, 0, 1, 0]);
  });
  it('Median', () => {
    expect(median([1980, 1970, 2000])).toBe(1980);
  });
});

describe('MusicBrainz', () => {
  it('baut die Suche', () => {
    expect(buildQuery('Say "Hi"', 'X', 'USABC1234567')).toBe('isrc:USABC1234567 OR (recording:"Say \\"Hi\\"" AND artistname:"X")');
  });
  it('nimmt das früheste passende Jahr und ignoriert Fremdes', () => {
    const recs = [
      { id: '1', score: 100, title: 'Dancing Queen', 'first-release-date': '1992-09-21', 'artist-credit': [{ name: 'ABBA' }], isrcs: ['SEAYD7601020'] },
      { id: '2', score: 98, title: 'Dancing Queen', 'first-release-date': '1976-08-16', 'artist-credit': [{ name: 'ABBA' }] },
      { id: '3', score: 95, title: 'Dancing Queen', 'first-release-date': '1974-01-01', 'artist-credit': [{ name: 'ABBA' }], disambiguation: 'demo' },
      { id: '4', score: 90, title: 'Dancing Queen', 'first-release-date': '1970-01-01', 'artist-credit': [{ name: 'Someone Else' }] },
      { id: '5', score: 60, title: 'Dancing Queen', 'first-release-date': '1960-01-01', 'artist-credit': [{ name: 'ABBA' }] },
    ];
    expect(pickEarliestYear(recs, 'Dancing Queen', 'ABBA', 'SEAYD7601020')).toBe(1976);
  });
  it('kein Treffer → null', () => {
    expect(pickEarliestYear([], 'X', 'Y')).toBeNull();
  });
});

import { gradeSpoken, matchScore, parseSpokenYear } from './answer';
import { formatSeconds } from './text';

describe('Spracheingabe', () => {
  it('Jahr erkennen', () => {
    expect(parseSpokenYear('Africa von Toto 1982')).toBe(1982);
    expect(parseSpokenYear('Wonderwall Oasis 19 95')).toBe(1995);
    expect(parseSpokenYear('Flowers Miley Cyrus 23')).toBe(2023);
    expect(parseSpokenYear('Respect Aretha 67')).toBe(1967);
    expect(parseSpokenYear('keine Ahnung')).toBeNull();
  });
  it('Titel und Interpret ungefähr erkennen', () => {
    expect(matchScore('smells like teen spirit von nirvana', 'Smells Like Teen Spirit')).toBe(1);
    expect(matchScore('smells like tin spirit', 'Smells Like Teen Spirit')).toBeGreaterThanOrEqual(0.6);
    expect(matchScore('acdc highway to hell', 'AC/DC')).toBe(1);
    expect(matchScore('die beatles', 'The Beatles')).toBe(1);
    expect(matchScore('wonderwall', 'Smells Like Teen Spirit')).toBe(0);
  });
  it('bewertet eine Antwort', () => {
    const g = gradeSpoken(['dancing queen von abba 1976'], 'Dancing Queen', ['ABBA']);
    expect(g).toEqual({ year: 1976, titel: true, interpret: true, heard: 'dancing queen von abba 1976' });
    const h = gradeSpoken(['africa 1984'], 'Africa', ['Toto']);
    expect(h.titel).toBe(true);
    expect(h.interpret).toBe(false);
  });
  it('Zeit formatieren', () => {
    expect(formatSeconds(4200)).toBe('4,2 Sek.');
    expect(formatSeconds(23400)).toBe('23 Sek.');
    expect(formatSeconds(75000)).toBe('1:15 Min.');
  });
});
