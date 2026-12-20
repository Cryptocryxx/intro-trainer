import { PLAYER_NAME } from '../config';
import { getAccessToken } from './auth';
import { ApiError, getDevices, getPlaybackState, pauseOn, playActive, playOn, resumeOn, seekOn, transferTo } from './api';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';
export type PlayerSnapshot = { status: PlayerStatus; positionMs: number; limitMs: number; error?: string };

/** Gemeinsame Logik: Uhr, Intro-Länge, automatisches Stoppen. */
export abstract class IntroPlayer {
  abstract readonly kind: 'browser' | 'connect' | 'demo';
  abstract readonly label: string;

  protected snap: PlayerSnapshot = { status: 'idle', positionMs: 0, limitMs: 10_000 };
  private listeners = new Set<(s: PlayerSnapshot) => void>();
  private timer: number | null = null;
  /** Position zum Zeitpunkt anchorAt; läuft weiter, solange status === 'playing' */
  protected anchorPos = 0;
  protected anchorAt = 0;
  private stopping = false;

  /** URI des Songs, der gerade dran ist */
  protected currentUri: string | null = null;
  /** Wie oft der letzte Song gestartet wurde, ohne dass er lief */
  silentStarts = 0;

  protected abstract doPlay(uri: string): Promise<void>;
  protected abstract doPause(): Promise<void>;
  protected abstract doResume(positionMs: number): Promise<void>;
  protected abstract doSeekStart(): Promise<void>;

  /** Verständliche Meldung, mit Spotifys Originaltext in Klammern zum Nachschauen. */
  protected friendly(e: unknown): string {
    const detail = e instanceof ApiError ? ` (Spotify: ${e.status} ${e.message})` : '';
    if (isDeviceGone(e) || /NO_ACTIVE_DEVICE|device not found/i.test(String((e as Error)?.message))) {
      return this.kind === 'browser'
        ? `Spotify findet den Browser-Player nicht. Lade die Seite neu oder nimm die Spotify-App.${detail}`
        : `Die Spotify-App antwortet nicht. Öffne sie kurz, starte und pausiere einen Song, dann hier noch mal Play.${detail}`;
    }
    if (/PREMIUM_REQUIRED/i.test(String((e as Error)?.message))) return `Zum Abspielen brauchst du Spotify Premium.${detail}`;
    const msg = e instanceof Error ? e.message : String(e);
    return msg || 'Abspielen hat nicht geklappt.';
  }

  /** Muss im Klick-Handler aufgerufen werden (Handy-Browser brauchen eine Nutzeraktion). */
  activate(): void {}
  dispose(): void {
    this.stopTimer();
    this.listeners.clear();
  }

  get state(): PlayerSnapshot {
    return this.snap;
  }

  subscribe(cb: (s: PlayerSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.snap);
    return () => this.listeners.delete(cb);
  }

  protected set(patch: Partial<PlayerSnapshot>): void {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l(this.snap);
  }

  protected currentPos(): number {
    if (this.snap.status !== 'playing') return this.anchorPos;
    return this.anchorPos + (performance.now() - this.anchorAt);
  }

  protected markPlaying(positionMs: number): void {
    this.silentStarts = 0;
    this.anchorPos = positionMs;
    this.anchorAt = performance.now();
    this.set({ status: 'playing', positionMs });
    this.startTimer();
  }

  protected markPaused(positionMs: number, status: PlayerStatus = 'paused'): void {
    this.anchorPos = positionMs;
    this.stopTimer();
    this.set({ status, positionMs });
  }

  private startTimer(): void {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => {
      const pos = this.currentPos();
      if (pos >= this.snap.limitMs && !this.stopping) {
        this.stopping = true;
        this.markPaused(this.snap.limitMs, 'ended');
        this.doPause()
          .catch(() => undefined)
          .finally(() => {
            this.stopping = false;
          });
        return;
      }
      this.set({ positionMs: Math.min(pos, this.snap.limitMs) });
    }, 100);
  }

  private stopTimer(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  async play(uri: string, limitMs: number): Promise<void> {
    this.stopTimer();
    if (uri !== this.currentUri) this.silentStarts = 0;
    this.currentUri = uri;
    this.anchorPos = 0;
    this.set({ status: 'loading', positionMs: 0, limitMs, error: undefined });
    try {
      await this.doPlay(uri);
    } catch (e) {
      this.set({ status: 'error', error: this.friendly(e) });
    }
  }

  async pause(): Promise<void> {
    this.markPaused(this.currentPos());
    await this.doPause().catch((e) => this.set({ error: this.friendly(e) }));
  }

  async resume(): Promise<void> {
    if (this.snap.status === 'ended' && this.currentPos() >= this.snap.limitMs) return;
    const pos = this.currentPos();
    try {
      await this.doResume(pos);
      this.markPlaying(pos);
    } catch (e) {
      this.set({ status: 'error', error: this.friendly(e) });
    }
  }

  async restart(): Promise<void> {
    try {
      await this.doSeekStart();
      this.markPlaying(0);
    } catch (e) {
      this.set({ status: 'error', error: this.friendly(e) });
    }
  }

  async extend(ms: number): Promise<void> {
    const pos = this.currentPos();
    this.set({ limitMs: this.snap.limitMs + ms });
    if (this.snap.status === 'ended' || this.snap.status === 'paused') {
      try {
        await this.doResume(pos);
        this.markPlaying(pos);
      } catch (e) {
        this.set({ status: 'error', error: this.friendly(e) });
      }
    }
  }

  async stop(): Promise<void> {
    this.markPaused(this.currentPos(), 'idle');
    await this.doPause().catch(() => undefined);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Spotify meldet „Gerät nicht gefunden“ als 404, manchmal auch als 502. */
function isDeviceGone(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 404 || e.status === 502);
}

/* ---------- Im Browser: Spotify Web Playback SDK ---------- */

type SdkState = { paused: boolean; position: number; timestamp: number; track_window: { current_track: { uri: string } } };
type SdkPlayer = {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(ev: string, cb: (arg: never) => void): boolean;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seek(ms: number): Promise<void>;
  activateElement(): Promise<void>;
};
declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: { Player: new (opts: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SdkPlayer };
  }
}

let sdkLoading: Promise<void> | null = null;
/** Lädt das SDK schon beim Start, damit der Player später direkt im Klick verbunden werden kann. */
export function preloadSdk(): void {
  loadSdk().catch(() => undefined);
}
function loadSdk(): Promise<void> {
  if (window.Spotify) return Promise.resolve();
  sdkLoading ??= new Promise((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const s = document.createElement('script');
    s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.async = true;
    s.onerror = () => reject(new Error('Der Spotify-Player ließ sich nicht laden.'));
    document.head.appendChild(s);
  });
  return sdkLoading;
}

function hideSpoilers(): void {
  // Sperrbildschirm und Benachrichtigung sollen den Songtitel nicht verraten
  if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: 'Intro läuft', artist: PLAYER_NAME });
    } catch {
      /* egal */
    }
  }
}

export class BrowserPlayer extends IntroPlayer {
  readonly kind = 'browser' as const;
  readonly label = 'dieser Browser';
  private player: SdkPlayer | null = null;
  private deviceId: string | null = null;
  private pendingUri: string | null = null;

  /**
   * Verbindet den Player. Im Klick-Handler aufrufen: Safari auf dem iPhone lässt
   * Ton nur zu, wenn connect() direkt aus einer Nutzeraktion kommt.
   */
  static start(timeoutMs = 12_000): Promise<BrowserPlayer> {
    const p = new BrowserPlayer();
    const go = () =>
      p.connect(timeoutMs).then(
        () => p,
        (e) => {
          p.dispose();
          throw e;
        },
      );
    // SDK schon da: synchron verbinden, damit die Nutzeraktion noch gilt
    if (window.Spotify) return go();
    return loadSdk().then(go);
  }

  private connect(timeoutMs: number): Promise<void> {
    const Spotify = window.Spotify;
    if (!Spotify) return Promise.reject(new Error('Der Spotify-Player ist nicht verfügbar.'));
    const player = new Spotify.Player({
      name: PLAYER_NAME,
      volume: 0.9,
      getOAuthToken: (cb) => {
        getAccessToken().then(cb, () => undefined);
      },
    });
    this.player = player;
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('Der Browser-Player wurde nicht rechtzeitig bereit.')), timeoutMs);
      const fail = (msg: string) => (e: { message?: string }) => {
        window.clearTimeout(timer);
        this.set({ status: 'error', error: msg });
        reject(new Error(e?.message ? `${msg} (${e.message})` : msg));
      };
      player.addListener('ready', ((e: { device_id: string }) => {
        window.clearTimeout(timer);
        this.deviceId = e.device_id;
        resolve();
      }) as (arg: never) => void);
      player.addListener('initialization_error', fail('Dieser Browser kann Spotify nicht abspielen.') as (arg: never) => void);
      player.addListener('authentication_error', fail('Die Spotify-Anmeldung wurde abgelehnt.') as (arg: never) => void);
      player.addListener('account_error', fail('Zum Abspielen brauchst du Spotify Premium.') as (arg: never) => void);
      player.addListener('playback_error', ((e: { message?: string }) => {
        this.set({ status: 'error', error: e?.message || 'Abspielen hat nicht geklappt.' });
      }) as (arg: never) => void);
      player.addListener('autoplay_failed', (() => {
        this.markPaused(0, 'idle');
      }) as (arg: never) => void);
      player.addListener('not_ready', (() => {
        this.deviceId = null;
      }) as (arg: never) => void);
      player.addListener('player_state_changed', ((s: SdkState | null) => this.onState(s)) as (arg: never) => void);
      player.connect().then((ok) => {
        if (!ok) fail('Der Spotify-Player konnte sich nicht verbinden.')({});
      });
    });
  }

  private onState(s: SdkState | null): void {
    hideSpoilers();
    if (!s) return;
    const uri = s.track_window?.current_track?.uri;
    if (this.pendingUri && uri === this.pendingUri && !s.paused) {
      this.pendingUri = null;
      this.markPlaying(s.position);
      return;
    }
    if (this.snap.status === 'playing' && !s.paused) {
      // Mit der echten Position nachjustieren
      this.anchorPos = s.position + (Date.now() - s.timestamp);
      this.anchorAt = performance.now();
    }
  }

  activate(): void {
    this.player?.activateElement().catch(() => undefined);
  }

  protected async doPlay(uri: string): Promise<void> {
    if (!this.deviceId) throw new Error('Der Browser-Player ist nicht verbunden. Lade die Seite neu.');
    this.pendingUri = uri;
    await this.playHere(uri, 0);
    // Kommt kein Abspiel-Signal (z. B. Autoplay blockiert), Play-Knopf wieder anbieten
    window.setTimeout(() => {
      if (this.snap.status === 'loading' && this.pendingUri === uri) {
        this.silentStarts++;
        this.markPaused(0, 'idle');
      }
    }, 6000);
  }
  protected async doPause(): Promise<void> {
    try {
      await this.player?.pause();
    } catch {
      if (this.deviceId) await pauseOn(this.deviceId);
    }
  }
  /**
   * Spielt im Browser ab. Kennt Spotify das frische Browser-Gerät noch nicht (404),
   * erst die Wiedergabe dorthin übergeben und nach kurzer Pause noch einmal versuchen.
   */
  private async playHere(uri: string, positionMs: number): Promise<void> {
    const id = this.deviceId;
    if (!id) throw new Error('Der Browser-Player ist nicht verbunden. Lade die Seite neu.');
    try {
      await playOn(id, uri, positionMs);
    } catch (e) {
      if (!isDeviceGone(e)) throw e;
      await transferTo(id).catch(() => undefined);
      await sleep(1000);
      await playOn(id, uri, positionMs);
    }
  }
  // Fortsetzen und Neustart über die Web API: player.resume() klappt in Safari oft nicht
  protected async doResume(positionMs: number): Promise<void> {
    if (!this.currentUri) throw new Error('Kein Song geladen.');
    await this.playHere(this.currentUri, Math.round(positionMs));
  }
  protected async doSeekStart(): Promise<void> {
    if (!this.currentUri) throw new Error('Kein Song geladen.');
    await this.playHere(this.currentUri, 0);
  }
  dispose(): void {
    super.dispose();
    this.player?.disconnect();
  }
}

/* ---------- Fernsteuerung: Spotify-App auf einem Gerät ---------- */

export class ConnectPlayer extends IntroPlayer {
  readonly kind = 'connect' as const;
  readonly label: string;
  private deviceId: string;

  constructor(deviceId: string, name: string) {
    super();
    this.deviceId = deviceId;
    this.label = name;
  }

  /**
   * Bei „Gerät nicht gefunden“: Gerät neu suchen (die ID kann sich ändern), zuerst über
   * das aktive Gerät, dann über die Liste. Klappt beides nicht, ohne Geräte-ID abspielen.
   */
  private async withDevice(fn: (id: string) => Promise<void>, fallback?: () => Promise<void>): Promise<void> {
    try {
      await fn(this.deviceId);
    } catch (e) {
      if (!isDeviceGone(e)) throw e;
      const active = await getPlaybackState().catch(() => null);
      const devices = active ? [] : await getDevices().catch(() => []);
      const match =
        (active?.device.id && active.device.name !== 'Intro-Trainer' ? active.device : null) ??
        devices.find((d) => d.id && d.name === this.label) ??
        devices.find((d) => d.id && d.is_active);
      if (match?.id) {
        this.deviceId = match.id;
        await transferTo(match.id).catch(() => undefined);
        await sleep(800);
        await fn(match.id);
        return;
      }
      if (fallback) {
        await fallback();
        return;
      }
      throw e;
    }
  }

  protected async doPlay(uri: string): Promise<void> {
    await this.withDevice((id) => playOn(id, uri, 0), () => playActive(uri, 0));
    this.markPlaying(0);
  }
  protected async doPause(): Promise<void> {
    await pauseOn(this.deviceId);
  }
  protected async doResume(positionMs: number): Promise<void> {
    const uri = this.currentUri;
    await this.withDevice(
      (id) => (uri ? playOn(id, uri, Math.round(positionMs)) : resumeOn(id)),
      uri ? () => playActive(uri, Math.round(positionMs)) : undefined,
    );
  }
  protected async doSeekStart(): Promise<void> {
    const uri = this.currentUri;
    await this.withDevice(
      async (id) => {
        if (uri) await playOn(id, uri, 0);
        else {
          await seekOn(id, 0);
          await resumeOn(id);
        }
      },
      uri ? () => playActive(uri, 0) : undefined,
    );
  }
}

/* ---------- Demo ohne Spotify ---------- */

export class DemoPlayer extends IntroPlayer {
  readonly kind = 'demo' as const;
  readonly label = 'Demo ohne Ton';
  protected async doPlay(): Promise<void> {
    await new Promise((r) => setTimeout(r, 300));
    this.markPlaying(0);
  }
  protected async doPause(): Promise<void> {}
  protected async doResume(): Promise<void> {}
  protected async doSeekStart(): Promise<void> {}
}
