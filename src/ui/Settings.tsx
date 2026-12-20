import { useState } from 'react';
import { IconBack } from './icons';

type Props = {
  introSeconds: number;
  playerLabel: string;
  demo: boolean;
  onIntro: (s: number) => void;
  onPickDevice: () => void;
  onImport: () => void;
  onReset: () => void;
  onLogout: () => void;
  onBack: () => void;
};

export function Settings(p: Props) {
  const [confirm, setConfirm] = useState(false);
  return (
    <main className="screen" style={{ gap: 28 }}>
      <div className="topbar" style={{ justifyContent: 'flex-start', gap: 6 }}>
        <button className="icon-btn left" aria-label="Zurück" onClick={p.onBack}>
          <IconBack />
        </button>
        <h1 className="semi" style={{ fontSize: 24 }}>Einstellungen</h1>
      </div>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="label" id="intro-len">Intro-Länge</h2>
        <div className="choice" role="group" aria-labelledby="intro-len">
          {[5, 10, 15, 20, 30].map((s) => (
            <button key={s} aria-pressed={p.introSeconds === s} onClick={() => p.onIntro(s)}>
              {s} Sek.
            </button>
          ))}
        </div>
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="label">Abspielen über</h2>
        <div className="row between" style={{ gap: 12 }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>{p.playerLabel}</span>
          {!p.demo ? <button className="btn-outline" onClick={p.onPickDevice}>Gerät wählen</button> : null}
        </div>
      </section>

      <section className="stack" style={{ gap: 4, alignItems: 'flex-start' }}>
        <button className="link-btn" style={{ paddingLeft: 0 }} onClick={p.onImport}>Playlist wechseln</button>
        {!confirm ? (
          <button className="link-btn" style={{ paddingLeft: 0 }} onClick={() => setConfirm(true)}>Lernstand zurücksetzen</button>
        ) : (
          <div className="banner" role="alert">
            <span>Lernstand, Punkte und Statistik werden gelöscht. Playlist und korrigierte Jahre bleiben. Das lässt sich nicht rückgängig machen.</span>
            <div className="btn-row">
              <button onClick={() => { p.onReset(); setConfirm(false); }}>Lernstand löschen</button>
              <button onClick={() => setConfirm(false)}>Abbrechen</button>
            </div>
          </div>
        )}
        <button className="link-btn" style={{ paddingLeft: 0 }} onClick={p.onLogout}>
          {p.demo ? 'Demo verlassen' : 'Bei Spotify abmelden'}
        </button>
      </section>
    </main>
  );
}
