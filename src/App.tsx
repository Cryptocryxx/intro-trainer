import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isDemo, leaveDemo, ROUND_SIZE } from './config';
import type { Attempt, Card, CardProgress, Deck, LastRound, RoundResult, Settings as SettingsT, YearCheck } from './types';
import { load, remove, save } from './lib/storage';
import { boxCounts, decadeStats, dueCount, median, nextProgress, pickRound, weakestDecade } from './lib/game';
import { averageMs, parsePlaylistId } from './lib/text';
import { findOriginalYear } from './lib/musicbrainz';
import { AuthRequired, handleRedirect, isLoggedIn, login, logout } from './spotify/auth';
import { ApiError, loadDeck } from './spotify/api';
import type { Device } from './spotify/api';
import { BrowserPlayer, ConnectPlayer, DemoPlayer, preloadSdk } from './spotify/player';
import type { IntroPlayer } from './spotify/player';
import { demoDeck, DEMO_ORIGINAL_YEARS } from './demo';
import { Home } from './ui/Home';
import { Import } from './ui/Import';
import type { Adjusted } from './ui/Import';
import { Login } from './ui/Login';
import { Round } from './ui/Round';
import { Summary } from './ui/Summary';
import { Settings } from './ui/Settings';
import { DevicePicker } from './ui/DevicePicker';

type Screen = 'boot' | 'login' | 'import' | 'home' | 'round' | 'summary' | 'settings' | 'devices';
type SavedDevice = { id: string; name: string } | null;

function useStored<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [v, setV] = useState<T>(() => load(key, initial));
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setV((prev) => {
        const val = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        save(key, val);
        return val;
      });
    },
    [key],
  );
  return [v, set];
}

const demo = isDemo();

export default function App() {
  const [screen, setScreen] = useState<Screen>('boot');
  const [authError, setAuthError] = useState<string | null>(null);
  const [deck, setDeck] = useStored<Deck | null>('deck', null);
  const [progress, setProgress] = useStored<Record<string, CardProgress>>('progress', {});
  const [history, setHistory] = useStored<Attempt[]>('history', []);
  const [overrides, setOverrides] = useStored<Record<string, number>>('overrides', {});
  const [mb, setMb] = useStored<Record<string, YearCheck>>('mb', {});
  const [settings, setSettings] = useStored<SettingsT>('settings', { speechLang: 'de-DE' });
  const [savedDevice, setSavedDevice] = useStored<SavedDevice>('device', null);
  const [lastRound, setLastRound] = useStored<LastRound | null>('lastRound', null);

  const [roundIds, setRoundIds] = useState<string[]>([]);
  const [roundKey, setRoundKey] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [player, setPlayer] = useState<IntroPlayer | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [importLoading, setImportLoading] = useState<{ done: number; total: number } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [mbFailed, setMbFailed] = useState(false);
  const [returnTo, setReturnTo] = useState<Screen>('home');

  /* ---------- Start: Anmeldung prüfen ---------- */
  useEffect(() => {
    (async () => {
      if (demo) {
        if (!load<Deck | null>('deck', null)) setDeck(demoDeck());
        setScreen('home');
        return;
      }
      const err = await handleRedirect();
      if (err) setAuthError(err);
      if (!isLoggedIn()) setScreen('login');
      else setScreen(load<Deck | null>('deck', null) ? 'home' : 'import');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toLogin = useCallback((msg?: string) => {
    logout();
    setPlayer((p) => {
      p?.dispose();
      return null;
    });
    if (msg) setAuthError(msg);
    setScreen('login');
  }, []);

  const handleError = useCallback(
    (e: unknown): string => {
      if (e instanceof AuthRequired) {
        toLogin(`${e.message}. Bitte melde dich neu an.`);
        return e.message;
      }
      return e instanceof Error ? e.message : String(e);
    },
    [toLogin],
  );

  /* ---------- Jahre ---------- */
  const yearOf = useCallback(
    (c: Card): number => {
      const own = overrides[c.id];
      if (own) return own;
      const m = mb[c.id]?.year;
      if (m && m < c.spotifyYear) return m;
      return c.spotifyYear;
    },
    [overrides, mb],
  );

  const mbRef = useRef(mb);
  mbRef.current = mb;

  useEffect(() => {
    if (!deck || screen === 'login' || screen === 'boot') return;
    let cancelled = false;
    (async () => {
      let fails = 0;
      for (const c of deck.cards) {
        if (cancelled) return;
        if (mbRef.current[c.id]) continue;
        try {
          let year: number | null;
          if (demo) {
            await new Promise((r) => setTimeout(r, 120));
            year = DEMO_ORIGINAL_YEARS.get(c.id) ?? null;
          } else {
            year = await findOriginalYear(c.title, c.primaryArtist, c.isrc);
          }
          if (cancelled) return;
          fails = 0;
          setMbFailed(false);
          setMb((prev) => ({ ...prev, [c.id]: { year, checkedAt: Date.now() } }));
        } catch {
          fails++;
          if (fails >= 3) {
            setMbFailed(true);
            await new Promise((r) => setTimeout(r, 60_000));
            fails = 0;
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck?.playlistId, deck?.loadedAt, screen === 'login']);

  /* ---------- Player ---------- */
  const dropPlayer = () =>
    setPlayer((p) => {
      p?.dispose();
      return null;
    });

  /**
   * Verbindet den Browser-Player. Muss direkt aus einem Klick kommen,
   * sonst lässt Safari auf dem iPhone keinen Ton zu.
   */
  const connectBrowser = useCallback((): Promise<IntroPlayer | null> => {
    dropPlayer();
    setPlayerError(null);
    setConnecting(true);
    return BrowserPlayer.start()
      .then((p) => {
        setPlayer(p);
        return p as IntroPlayer;
      })
      .catch((e) => {
        setPlayerError(handleError(e));
        return null;
      })
      .finally(() => setConnecting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleError]);

  const loggedIn = screen !== 'boot' && screen !== 'login';
  useEffect(() => {
    if (!loggedIn) return;
    if (demo) setPlayer((p) => p ?? new DemoPlayer());
    else {
      preloadSdk();
      if (savedDevice) setPlayer((p) => p ?? new ConnectPlayer(savedDevice.id, savedDevice.name));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn]);

  /* ---------- Runde ---------- */
  const cards = useMemo(() => deck?.cards ?? [], [deck]);
  const cardsById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const stats = useMemo(() => decadeStats(cards, yearOf, history), [cards, yearOf, history]);
  const weakest = useMemo(() => weakestDecade(stats), [stats]);
  const defaultYear = useMemo(() => median(cards.map(yearOf)), [cards, yearOf]);

  const beginRound = (p: IntroPlayer) => {
    p.activate(); // im Klick: Handy-Browser erlauben danach Ton
    const ids = pickRound(cards, progress, stats, yearOf, ROUND_SIZE, Date.now());
    if (!ids.length) return;
    setRoundIds(ids);
    setRoundKey((k) => k + 1);
    setScreen('round');
  };

  const startRound = () => {
    if (player) return beginRound(player);
    if (connecting) return;
    // Erster Start: Browser-Player im Klick verbinden, danach geht die Runde los
    connectBrowser().then((p) => {
      if (p) beginRound(p);
      else {
        setReturnTo('home');
        setScreen('devices');
      }
    });
  };

  const applyResults = (rs: RoundResult[]) => {
    if (!rs.length) return;
    const now = Date.now();
    setProgress((prev) => {
      const next = { ...prev };
      for (const r of rs) next[r.cardId] = nextProgress(prev[r.cardId], !r.again, now);
      return next;
    });
    setHistory((prev) =>
      [
        ...prev,
        ...rs.map((r) => ({
          cardId: r.cardId,
          year: r.year,
          guess: r.guess,
          titel: r.titel,
          interpret: r.interpret,
          points: r.points,
          ts: now,
          ...(r.ms !== null ? { ms: Math.round(r.ms) } : {}),
        })),
      ].slice(-3000),
    );
    setLastRound({ points: rs.reduce((a, r) => a + r.points, 0), max: rs.length * 5, ts: now, avgMs: averageMs(rs.map((r) => r.ms)) });
  };

  /* ---------- Import ---------- */
  const doImport = async (link: string) => {
    setImportError(null);
    const id = parsePlaylistId(link);
    if (!id) {
      setImportError('Das sieht nicht nach einem Playlist-Link aus. Er beginnt mit https://open.spotify.com/playlist/');
      return;
    }
    setImportLoading({ done: 0, total: 0 });
    try {
      const d = await loadDeck(id, (done, total) => setImportLoading({ done, total }));
      if (!d.cards.length) {
        setImportError('In dieser Playlist sind keine abspielbaren Songs.');
        return;
      }
      setDeck(d);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setImportError('Playlist nicht gefunden. Spotify-eigene Playlists (Today’s Top Hits, Daily Mix …) lassen sich nicht laden. Kopier die Songs in eine eigene Playlist.');
      } else if (e instanceof ApiError && e.status === 403) {
        setImportError('Auf diese Playlist hast du keinen Zugriff. Ist sie privat und gehört jemand anderem?');
      } else {
        setImportError(`Laden hat nicht geklappt: ${handleError(e)}`);
      }
    } finally {
      setImportLoading(null);
    }
  };

  const adjusted: Adjusted[] = useMemo(() => {
    const out: Adjusted[] = [];
    for (const c of cards) {
      const own = overrides[c.id];
      const m = mb[c.id]?.year ?? null;
      if (own && own !== c.spotifyYear) out.push({ card: c, mbYear: m ?? c.spotifyYear, current: own, source: 'eigene' });
      else if (!own && m && m < c.spotifyYear) out.push({ card: c, mbYear: m, current: m, source: 'musicbrainz' });
    }
    return out;
  }, [cards, overrides, mb]);

  const checked = cards.filter((c) => mb[c.id]).length;
  const yearCheck = deck ? { done: checked, total: cards.length, failed: mbFailed } : null;
  const setYear = (id: string, y: number) => setOverrides((prev) => ({ ...prev, [id]: y }));

  /* ---------- Bildschirme ---------- */
  if (screen === 'boot') return <main className="screen" aria-busy="true" />;

  if (screen === 'login') {
    return (
      <Login
        error={authError}
        onLogin={() => {
          setAuthError(null);
          login().catch((e) => setAuthError(String(e)));
        }}
      />
    );
  }

  if (screen === 'import' || !deck) {
    return (
      <Import
        deck={deck}
        loading={importLoading}
        error={importError}
        yearCheck={yearCheck}
        adjusted={adjusted}
        onLoad={doImport}
        onSetYear={setYear}
        onBack={deck ? () => setScreen('home') : null}
        onDone={() => setScreen('home')}
      />
    );
  }

  if (screen === 'devices') {
    return (
      <DevicePicker
        browserError={playerError}
        onBack={() => setScreen(returnTo)}
        connecting={connecting}
        onUseBrowser={() => {
          setSavedDevice(null);
          connectBrowser().then((p) => {
            if (p) setScreen(returnTo);
          });
        }}
        onPick={(d: Device) => {
          const sd = { id: d.id as string, name: d.name };
          setSavedDevice(sd);
          dropPlayer();
          setPlayerError(null);
          setPlayer(new ConnectPlayer(sd.id, sd.name));
          setScreen(returnTo);
        }}
      />
    );
  }

  if (screen === 'settings') {
    return (
      <Settings
        speechLang={settings.speechLang ?? 'de-DE'}
        playerLabel={player ? player.label : connecting ? 'verbindet …' : 'dieser Browser (startet mit der ersten Runde)'}
        demo={demo}
        onSpeechLang={(l) => setSettings({ ...settings, speechLang: l })}
        onPickDevice={() => {
          setReturnTo('settings');
          setScreen('devices');
        }}
        onImport={() => setScreen('import')}
        onReset={() => {
          setProgress({});
          setHistory([]);
          setLastRound(null);
          remove('progress');
        }}
        onLogout={() => (demo ? leaveDemo() : toLogin())}
        onBack={() => setScreen('home')}
      />
    );
  }

  if (screen === 'round' && player) {
    const roundCards = roundIds.map((id) => cardsById.get(id)).filter((c): c is Card => !!c);
    return (
      <Round
        key={roundKey}
        cards={roundCards}
        yearOf={yearOf}
        player={player}
        speechLang={settings.speechLang ?? 'de-DE'}
        defaultYear={defaultYear}
        scoreBefore={0}
        onCorrectYear={setYear}
        onPickDevice={() => {
          setReturnTo('home');
          setScreen('devices');
        }}
        onFinish={(rs) => {
          applyResults(rs);
          setResults(rs);
          setScreen('summary');
        }}
        onQuit={(rs) => {
          applyResults(rs);
          setResults(rs);
          setScreen(rs.length ? 'summary' : 'home');
        }}
      />
    );
  }

  if (screen === 'summary') {
    return <Summary results={results} cardsById={cardsById} onNext={startRound} onHome={() => setScreen('home')} />;
  }

  const playerNote = playerError ? (
    <div className="banner" role="alert">
      <span><strong>Im Browser spielt Spotify gerade nicht ab.</strong> {playerError}</span>
      <div className="btn-row">
        <button onClick={() => { setReturnTo('home'); setScreen('devices'); }}>Spotify-App nehmen</button>
        <button onClick={() => connectBrowser()}>Neu versuchen</button>
      </div>
    </div>
  ) : connecting ? (
    <p className="muted small row" style={{ gap: 10 }}><span className="spinner" aria-hidden="true" /> Spotify-Player verbindet …</p>
  ) : null;

  return (
    <Home
      deck={deck}
      boxes={boxCounts(cards, progress)}
      stats={stats}
      due={dueCount(cards, progress, Date.now())}
      lastRound={lastRound}
      avgMs={averageMs(history.filter((a) => a.ms).slice(-50).map((a) => a.ms))}
      weakest={weakest}
      yearCheck={yearCheck}
      playerNote={playerNote}
      onStart={startRound}
      onSettings={() => setScreen('settings')}
      onImport={() => setScreen('import')}
      demo={demo}
      startDisabled={connecting}
    />
  );
}
