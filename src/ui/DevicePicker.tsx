import { useEffect, useState } from 'react';
import { getDevices } from '../spotify/api';
import type { Device } from '../spotify/api';
import { IconBack } from './icons';

type Props = {
  browserError: string | null;
  onUseBrowser: () => void;
  onPick: (d: Device) => void;
  onBack: () => void;
};

export function DevicePicker(p: Props) {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setBusy(true);
    setError(null);
    try {
      setDevices(await getDevices());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    refresh();
  }, []);

  const usable = (devices ?? []).filter((d) => d.id && !d.is_restricted && d.name !== 'Intro-Trainer');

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

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="label">Diesen Browser</h2>
        <button className="btn-outline" style={{ alignSelf: 'flex-start' }} onClick={p.onUseBrowser}>
          Im Browser abspielen{p.browserError ? ' (neu versuchen)' : ''}
        </button>
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="label">Oder ein Gerät mit der Spotify-App</h2>
        <p className="muted small">
          Öffne Spotify auf dem Handy oder Computer und spiel kurz irgendwas ab, damit das Gerät hier auftaucht. Achtung: Die Spotify-App zeigt den laufenden Song an. Nicht hinschauen.
        </p>
        {error ? <p role="alert" className="small" style={{ fontWeight: 600 }}>{error}</p> : null}
        <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
          {usable.map((d) => (
            <li key={d.id}>
              <button
                onClick={() => p.onPick(d)}
                style={{ width: '100%', minHeight: 52, textAlign: 'left', padding: '0 16px', borderRadius: 14, border: 0, background: 'var(--papier)', color: 'var(--tinte)', fontWeight: 700, fontSize: 16 }}
              >
                {d.name} <span style={{ fontWeight: 500, color: 'var(--tinte-2)' }}>({d.type})</span>
              </button>
            </li>
          ))}
        </ul>
        {devices && !usable.length && !error ? <p className="small">Kein Gerät gefunden.</p> : null}
        <button className="btn-outline" style={{ alignSelf: 'flex-start' }} onClick={refresh} disabled={busy}>
          {busy ? 'Suche …' : 'Geräte neu suchen'}
        </button>
      </section>
    </main>
  );
}
