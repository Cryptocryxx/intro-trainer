import { useCallback, useEffect, useRef, useState } from 'react';
import { getDevices, getPlaybackState } from '../spotify/api';
import type { Device } from '../spotify/api';
import { PLAYER_NAME } from '../config';
import { IconBack } from './icons';

type Props = {
  browserError: string | null;
  connecting: boolean;
  onUseBrowser: () => void;
  onPick: (d: Device) => void;
  onBack: () => void;
};

const usable = (d: Device | null | undefined): d is Device => !!d && !!d.id && !d.is_restricted && d.name !== PLAYER_NAME;

export function DevicePicker(p: Props) {
  const [active, setActive] = useState<Device | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState(0);
  const busyRef = useRef(false);

  const refresh = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      // Das aktive Gerät kennt Spotify zuverlässiger als die Geräteliste
      const [state, list] = await Promise.all([getPlaybackState().catch(() => null), getDevices().catch(() => [] as Device[])]);
      const dev = state?.device;
      setActive(usable(dev) ? dev : null);
      setDevices(list.filter(usable));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busyRef.current = false;
      setBusy(false);
      setChecks((c) => c + 1);
    }
  }, []);

  // Beim Öffnen, beim Zurückkommen aus der Spotify-App und alle 3 Sekunden (höchstens 3 Minuten) nachsehen
  useEffect(() => {
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - started > 180_000) window.clearInterval(timer);
      else if (document.visibilityState === 'visible') refresh();
    }, 3000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const others = devices.filter((d) => d.id !== active?.id);

  const deviceButton = (d: Device, primary: boolean) => (
    <button
      key={d.id}
      onClick={() => p.onPick(d)}
      style={{
        width: '100%',
        minHeight: 56,
        textAlign: 'left',
        padding: '0 16px',
        borderRadius: 14,
        border: primary ? 0 : '2px solid var(--linie)',
        background: primary ? 'var(--minze)' : 'transparent',
        color: primary ? 'var(--tinte)' : 'var(--papier)',
        fontWeight: 700,
        fontSize: 16,
      }}
    >
      {primary ? 'Damit spielen: ' : ''}
      {d.name} <span style={{ fontWeight: 500, opacity: 0.8 }}>({d.type})</span>
    </button>
  );

  return (
    <main className="screen" style={{ gap: 22 }}>
      <div className="topbar" style={{ justifyContent: 'flex-start', gap: 6 }}>
        <button className="icon-btn left" aria-label="Zurück" onClick={p.onBack}>
          <IconBack />
        </button>
        <h1 className="semi" style={{ fontSize: 24 }}>Abspielen über</h1>
      </div>

      {p.browserError ? (
        <p className="banner"><span><strong>Im Browser klappt es gerade nicht.</strong> {p.browserError}</span></p>
      ) : null}

      <section className="stack" style={{ gap: 12 }}>
        <h2 className="label">Spotify-App auf dem Handy</h2>
        <ol className="small" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.55 }}>
          <li>Spotify-App öffnen.</li>
          <li>Irgendeinen Song starten und <strong>laufen lassen</strong>.</li>
          <li>Hierher zurückwechseln. Die App findet dein Handy dann von selbst.</li>
        </ol>
        <a className="btn-paper" href="spotify:" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
          Spotify-App öffnen
        </a>

        <div aria-live="polite" className="stack" style={{ gap: 8, marginTop: 4 }}>
          {active ? deviceButton(active, true) : null}
          {others.map((d) => deviceButton(d, false))}
          {!active && !others.length ? (
            <p className="row small" style={{ gap: 10 }}>
              <span className="spinner" aria-hidden="true" />
              {checks < 2 ? 'Suche dein Gerät …' : 'Noch kein Gerät gefunden. Läuft in Spotify gerade ein Song?'}
            </p>
          ) : null}
        </div>
        {error ? <p role="alert" className="small" style={{ fontWeight: 600 }}>{error}</p> : null}
        {checks >= 4 && !active && !others.length ? (
          <p className="muted small">
            Hilft oft: in Spotify unten beim laufenden Song auf das Geräte-Symbol tippen und wieder schließen. Und: Ist Spotify auf dem Handy mit demselben Konto angemeldet wie hier?
          </p>
        ) : null}
        <button className="btn-outline" style={{ alignSelf: 'flex-start' }} onClick={refresh} disabled={busy}>
          {busy ? 'Suche …' : 'Jetzt suchen'}
        </button>
        <p className="muted small">Die Spotify-App zeigt den laufenden Song an, also nicht hinschauen. Sobald du ein Gerät wählst, übernimmt das Quiz.</p>
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="label">Oder direkt im Browser</h2>
        <button className="btn-outline" style={{ alignSelf: 'flex-start' }} onClick={p.onUseBrowser} disabled={p.connecting}>
          {p.connecting ? 'Verbindet …' : `Im Browser abspielen${p.browserError ? ' (neu versuchen)' : ''}`}
        </button>
      </section>
    </main>
  );
}
