import { useEffect, useRef, useState } from 'react';
import type { Card, RoundResult } from '../types';
import type { IntroPlayer, PlayerSnapshot } from '../spotify/player';
import { cardPoints, isCorrect, yearPoints } from '../lib/game';
import { formatSeconds } from '../lib/text';
import { gradeSpoken } from '../lib/answer';
import { listenOnce, speechSupported } from '../lib/speech';
import type { Listening } from '../lib/speech';
import { YearDial } from './YearDial';
import { YearSheet } from './YearSheet';
import { IconClose, IconMic, IconPause, IconPlay, IconRestart, Vinyl } from './icons';

type Props = {
  cards: Card[];
  yearOf: (c: Card) => number;
  player: IntroPlayer;
  defaultYear: number;
  scoreBefore: number;
  onCorrectYear: (cardId: string, year: number) => void;
  onPickDevice: () => void;
  speechLang: string;
  onFinish: (results: RoundResult[]) => void;
  onQuit: (results: RoundResult[]) => void;
};

function usePlayer(player: IntroPlayer): PlayerSnapshot {
  const [s, setS] = useState(player.state);
  useEffect(() => player.subscribe(setS), [player]);
  return s;
}

function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function Round(p: Props) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'play' | 'reveal'>('play');
  const [guess, setGuess] = useState(p.defaultYear);
  const [titel, setTitel] = useState<boolean | null>(null);
  const [interpret, setInterpret] = useState<boolean | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [editYear, setEditYear] = useState(false);
  const [answerMs, setAnswerMs] = useState<number | null>(null);
  const startedAt = useRef<number | null>(null);
  const [listening, setListening] = useState<Listening | null>(null);
  const [interim, setInterim] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const canSpeak = speechSupported();
  const snap = usePlayer(p.player);
  const card = p.cards[index];
  const n = p.cards.length;
  // Kein Zeitlimit: der Song läuft, bis du pausierst oder aufdeckst
  const limit = Number.POSITIVE_INFINITY;

  // Neuer Song: Intro von vorn starten
  useEffect(() => {
    if (card) p.player.play(card.uri, limit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => () => void p.player.stop(), [p.player]);

  // Antwortzeit: ab dem Moment, in dem der Song wirklich läuft
  useEffect(() => {
    if (phase === 'play' && snap.status === 'playing' && startedAt.current === null) startedAt.current = performance.now();
  }, [snap.status, phase]);

  const reveal = () => {
    setAnswerMs(startedAt.current === null ? null : performance.now() - startedAt.current);
    setPhase('reveal');
  };

  /** Mikro: Zeit beim Antippen stoppen, Musik pausieren (sonst hört das Mikro den Song mit), zuhören, bewerten. */
  const speak = () => {
    if (listening) {
      listening.stop();
      return;
    }
    const tapped = startedAt.current === null ? null : performance.now() - startedAt.current;
    if (snap.status === 'playing') p.player.pause();
    setSpeechError(null);
    setInterim('');
    const l = listenOnce(p.speechLang, setInterim);
    setListening(l);
    l.result
      .then((alts) => {
        const c = p.cards[index];
        const artists = [c.primaryArtist, ...c.artist.split(', ')];
        const g = gradeSpoken(alts, c.title, artists);
        if (g.year !== null) setGuess(g.year);
        setTitel(g.titel);
        setInterpret(g.interpret);
        setHeard(g.heard);
        setAnswerMs(tapped);
        setPhase('reveal');
      })
      .catch((e: Error) => setSpeechError(e.message))
      .finally(() => {
        setListening(null);
        setInterim('');
      });
  };

  if (!card) return null;
  const year = p.yearOf(card);
  const diff = guess - year;
  const pts = cardPoints(diff, !!titel, !!interpret);
  const score = p.scoreBefore + results.reduce((a, r) => a + r.points, 0);

  const toggle = () => {
    p.player.activate();
    if (snap.status === 'playing') p.player.pause();
    else if (snap.status === 'paused') p.player.resume();
    else if (snap.status === 'ended') p.player.restart();
    else if (snap.status !== 'loading') p.player.play(card.uri, limit);
  };
  const fromStart = () => {
    p.player.activate();
    if (snap.status === 'idle' || snap.status === 'error') p.player.play(card.uri, limit);
    else p.player.restart();
  };

  const next = () => {
    const r: RoundResult = {
      cardId: card.id,
      year,
      guess,
      points: pts,
      again: !isCorrect(diff, !!titel, !!interpret),
      titel: !!titel,
      interpret: !!interpret,
      ms: answerMs,
    };
    const all = [...results, r];
    setResults(all);
    p.player.activate();
    if (index + 1 >= n) {
      p.onFinish(all);
      return;
    }
    setIndex(index + 1);
    setPhase('play');
    setGuess(p.defaultYear);
    setTitel(null);
    setInterpret(null);
    setAnswerMs(null);
    setHeard(null);
    setSpeechError(null);
    startedAt.current = null;
  };

  const segments = (
    <div className="segments" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, marginTop: 12 }}>
      {p.cards.map((c, i) => (
        <span key={c.id} className={i < index ? 'done' : i === index ? 'now' : ''} />
      ))}
    </div>
  );

  const top = (
    <div className="topbar">
      <button className="icon-btn left" aria-label="Runde beenden" onClick={() => p.onQuit(results)}>
        <IconClose />
      </button>
      <span style={{ fontSize: 16, fontWeight: 600 }}>Song {index + 1} von {n}</span>
      <span className="wide num" style={{ fontSize: 16 }}>
        {score + (phase === 'reveal' ? pts : 0)} {score + (phase === 'reveal' ? pts : 0) === 1 ? 'Punkt' : 'Punkte'}
      </span>
    </div>
  );

  if (phase === 'play') {
    // Der Ring läuft wie ein Sekundenzeiger einmal pro Minute herum
    const progress = (snap.positionMs % 60_000) / 60_000;
    const C = 653.45;
    const playing = snap.status === 'playing';
    const discLabel = playing ? 'Song pausieren' : snap.status === 'paused' ? 'Weiterspielen' : 'Song abspielen';
    return (
      <main className="screen">
        {top}
        {segments}
        <div className="row" style={{ justifyContent: 'center', marginTop: 24 }}>
          <button className={`disc${playing ? ' spinning' : ''}`} aria-label={discLabel} onClick={toggle}>
            <svg width="220" height="220" viewBox="0 0 220 220" aria-hidden="true">
              <circle cx="110" cy="110" r="104" fill="none" stroke="var(--nacht)" strokeWidth="8" />
              <circle
                cx="110" cy="110" r="104" fill="none" stroke="var(--signal)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 110 110)"
              />
            </svg>
            <div className="vinyl">
              <div className="label-dot">
                {snap.status === 'loading' ? <span className="spinner" /> : playing ? <IconPause /> : <IconPlay />}
              </div>
            </div>
          </button>
        </div>
        <div className="row between" style={{ marginTop: 14 }}>
          <button className="btn-outline" onClick={fromStart}>
            <IconRestart /> Von vorn
          </button>
          <span className="num wide" style={{ fontSize: 22 }} aria-label={`Läuft seit ${fmt(snap.positionMs)}`}>
            {fmt(snap.positionMs)}
          </span>
        </div>
        {snap.status === 'error' ? (
          <div role="alert" className="banner" style={{ marginTop: 12 }}>
            <span>{snap.error}</span>
            <div className="btn-row">
              {p.player.kind === 'connect' ? <a className="btn-link-dark" href="spotify:">Spotify öffnen</a> : null}
              <button onClick={p.onPickDevice}>{p.player.kind === 'browser' ? 'Spotify-App nehmen' : 'Anderes Gerät'}</button>
            </div>
          </div>
        ) : p.player.kind === 'browser' && p.player.silentStarts >= 2 && snap.status !== 'playing' ? (
          <div role="status" className="banner" style={{ marginTop: 12 }}>
            <span><strong>Kein Ton?</strong> Manche Handy-Browser spielen Spotify nicht ab. Dann nimm die Spotify-App zum Abspielen.</span>
            <div className="btn-row">
              <button onClick={p.onPickDevice}>Spotify-App nehmen</button>
            </div>
          </div>
        ) : null}

        <div style={{ marginTop: 24 }}>
          <YearDial value={guess} onChange={setGuess} label="Wann kam der Song raus?" />
        </div>
        {listening ? (
          <div role="status" aria-live="polite" className="banner" style={{ marginTop: 14 }}>
            <strong>Ich höre zu …</strong>
            <span>{interim ? `„${interim}“` : 'Sag Titel, Interpret und Jahr, z. B. „Africa von Toto, 1982“.'}</span>
          </div>
        ) : speechError ? (
          <p role="alert" className="small center" style={{ marginTop: 14, fontWeight: 600 }}>{speechError}</p>
        ) : (
          <p className="muted small center" style={{ marginTop: 14 }}>
            {canSpeak
              ? 'Tipp aufs Mikro und sag Titel, Interpret und Jahr. Oder Jahr einstellen und selbst aufdecken.'
              : 'Titel und Interpret denkst du dir. Beim Aufdecken bewertest du dich selbst.'}
          </p>
        )}
        <div className="push row" style={{ paddingTop: 16, gap: 12, alignItems: 'stretch' }}>
          {canSpeak ? (
            <button
              className={`mic${listening ? ' on' : ''}`}
              aria-label={listening ? 'Zuhören beenden' : 'Antwort sprechen'}
              aria-pressed={!!listening}
              onClick={speak}
            >
              <IconMic />
            </button>
          ) : null}
          <button className="cta" style={{ flex: 1 }} onClick={reveal} disabled={!!listening}>Aufdecken</button>
        </div>
      </main>
    );
  }

  // Aufdecken
  const lo = Math.min(year, guess) - 3;
  const hi = Math.max(year, guess) + 3;
  const spanYears = Math.max(10, hi - lo);
  const start = Math.round((lo + hi) / 2 - spanYears / 2);
  const at = (y: number) => `${((y - start) / spanYears) * 100}%`;
  const yp = yearPoints(diff);
  const answered = titel !== null && interpret !== null;
  const ad = Math.abs(diff);

  return (
    <main className="screen">
      {top}
      {segments}
      <article className="paper stack" style={{ marginTop: 20, padding: 20, gap: 14 }}>
        <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}>
          <Vinyl size={96} cover={card.cover} />
          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <h1 style={{ fontSize: 24, lineHeight: 1.12, fontWeight: 800, overflowWrap: 'anywhere' }}>{card.title}</h1>
            <p style={{ fontSize: 17, fontWeight: 500, color: 'var(--tinte-2)' }}>{card.artist}</p>
          </div>
        </div>
        <p className="wide num" style={{ fontSize: 92, lineHeight: 0.92, letterSpacing: '-0.02em' }}>{year}</p>

        <div role="img" aria-label={`Dein Tipp ${guess}, richtig ist ${year}`} style={{ position: 'relative', height: 52 }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 26, height: 2, background: 'var(--tinte)' }} />
          {Array.from({ length: spanYears + 1 }, (_, i) => (
            <div key={i} style={{ position: 'absolute', top: 21, left: `${(i / spanYears) * 100}%`, width: 1, height: 12, background: 'var(--tinte-2)' }} />
          ))}
          <div style={{ position: 'absolute', left: at(year), top: 0, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, lineHeight: '14px' }}>richtig</span>
            <span style={{ width: 14, height: 14, borderRadius: '50%', background: 'var(--tinte)', marginTop: 5 }} />
          </div>
          {diff !== 0 ? (
            <div style={{ position: 'absolute', left: at(guess), top: 19, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, whiteSpace: 'nowrap' }}>
              <span style={{ width: 14, height: 14, borderRadius: '50%', background: 'var(--signal)', border: '2px solid var(--tinte)' }} />
              <span style={{ fontSize: 12, fontWeight: 700, lineHeight: '14px' }}>dein Tipp {guess}</span>
            </div>
          ) : null}
        </div>

        <div className="row between">
          <span style={{ fontSize: 16, fontWeight: 600 }}>
            {ad === 0 ? 'Genau getroffen' : `${ad} ${ad === 1 ? 'Jahr' : 'Jahre'} ${diff > 0 ? 'zu spät' : 'zu früh'}`}
          </span>
          <span className={`pill${yp === 0 ? ' zero' : ''}`}>Jahr +{yp}</span>
        </div>
        {answerMs !== null ? (
          <p style={{ fontSize: 15, color: 'var(--tinte-2)' }}>
            Aufgedeckt nach <strong style={{ color: 'var(--tinte)', fontWeight: 800 }}>{formatSeconds(answerMs)}</strong>
          </p>
        ) : null}
      </article>

      <div className="stack" style={{ gap: 12, marginTop: 24 }}>
        {(
          [
            ['Titel gewusst?', titel, setTitel],
            ['Interpret gewusst?', interpret, setInterpret],
          ] as const
        ).map(([label, val, set]) => (
          <div key={label} role="group" aria-label={label} className="row between" style={{ gap: 12 }}>
            <span style={{ fontSize: 17, fontWeight: 600 }}>{label}</span>
            <div className="yesno">
              <button className="yes" aria-pressed={val === true} onClick={() => set(true)}>Ja</button>
              <button className="no" aria-pressed={val === false} onClick={() => set(false)}>Nein</button>
            </div>
          </div>
        ))}
        {heard !== null ? (
          <p className="small">
            Gehört: <strong>„{heard}“</strong>. Ja/Nein hat die App danach gesetzt, tipp um, wenn sie falsch liegt.
          </p>
        ) : null}
        <p className="muted small">
          {answered
            ? `Diese Karte: ${pts} von 5 Punkten.${isCorrect(diff, !!titel, !!interpret) ? '' : ' Der Song kommt öfter dran.'}`
            : 'Bei Nein oder mehr als 2 Jahren daneben kommt der Song öfter dran.'}
        </p>
      </div>

      <div className="push stack" style={{ gap: 4, paddingTop: 12 }}>
        <div className="row" style={{ justifyContent: 'center', gap: 4, flexWrap: 'wrap' }}>
          {snap.status === 'playing' ? (
            <button className="link-btn" onClick={() => p.player.pause()}>Musik pausieren</button>
          ) : snap.status === 'paused' ? (
            <button className="link-btn" onClick={() => { p.player.activate(); p.player.resume(); }}>Weiterhören</button>
          ) : null}
          <button className="link-btn" onClick={() => setEditYear(true)}>Jahr falsch? Korrigieren</button>
        </div>
        <button className="cta" onClick={next} disabled={!answered}>
          {index + 1 >= n ? 'Runde beenden' : 'Nächster Song'}
        </button>
      </div>

      {editYear ? (
        <YearSheet
          card={card}
          year={year}
          onCancel={() => setEditYear(false)}
          onSave={(y) => {
            p.onCorrectYear(card.id, y);
            setEditYear(false);
          }}
        />
      ) : null}
    </main>
  );
}
