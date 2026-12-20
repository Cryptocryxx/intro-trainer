export type Card = {
  id: string; // Spotify-Track-ID
  uri: string;
  title: string; // bereinigt, ohne "Remastered" & Co.
  rawTitle: string;
  artist: string;
  primaryArtist: string;
  isrc?: string;
  cover?: string;
  spotifyYear: number;
  album: string;
};

export type Deck = {
  playlistId: string;
  name: string;
  cover?: string;
  cards: Card[];
  loadedAt: number;
};

/** Ergebnis der MusicBrainz-Prüfung pro Song */
export type YearCheck = { year: number | null; checkedAt: number };

export type YearSource = 'eigene' | 'musicbrainz' | 'spotify';

export type Box = 0 | 1 | 2 | 3; // neu, wackelig, fast sicher, sicher

export type CardProgress = { box: Box; due: number; seen: number };

export type Attempt = {
  cardId: string;
  year: number;
  guess: number;
  titel: boolean;
  interpret: boolean;
  points: number;
  ts: number;
  /** Zeit vom Songstart bis „Aufdecken“ in ms, falls gemessen */
  ms?: number;
};

export type Answer = {
  guess: number;
  titel: boolean | null;
  interpret: boolean | null;
};

export type RoundResult = {
  cardId: string;
  year: number;
  guess: number;
  points: number;
  again: boolean;
  titel: boolean;
  interpret: boolean;
  ms: number | null;
};

export type LastRound = { points: number; max: number; ts: number; avgMs?: number | null };

export type Settings = { speechLang?: 'de-DE' | 'en-US' };
