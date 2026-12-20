import { CLIENT_ID, REDIRECT_URI } from '../config';
import { Vinyl } from './icons';

type Props = { error: string | null; onLogin: () => void };

export function Login({ error, onLogin }: Props) {
  return (
    <main className="screen" style={{ gap: 24 }}>
      <div className="stack" style={{ gap: 20, marginTop: 64, alignItems: 'flex-start' }}>
        <Vinyl size={96} />
        <h1 className="wide" style={{ fontSize: 40, lineHeight: 1.02 }}>Intro-Trainer</h1>
        <p style={{ fontSize: 18, lineHeight: 1.45 }}>
          Hör die ersten Sekunden, tipp das Jahr, rate Titel und Interpret. Die Songs kommen aus deiner eigenen Spotify-Playlist.
        </p>
      </div>

      {error ? (
        <p role="alert" className="banner">{error}</p>
      ) : null}

      {!CLIENT_ID ? (
        <div className="banner">
          <strong>Client ID fehlt</strong>
          <span>
            Leg im Spotify Developer Dashboard eine App an, trag als Redirect URI <code>{REDIRECT_URI}</code> ein und speichere die Client ID in der Datei <code>.env.local</code> als <code>VITE_SPOTIFY_CLIENT_ID</code>. Danach den Server neu starten.
          </span>
        </div>
      ) : null}

      <div className="push stack" style={{ gap: 12 }}>
        <p className="muted small center">Zum Abspielen brauchst du Spotify Premium.</p>
        <button className="cta" onClick={onLogin} disabled={!CLIENT_ID}>Mit Spotify anmelden</button>
        <a className="link-btn center" href="?demo" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          Demo ohne Spotify ansehen
        </a>
      </div>
    </main>
  );
}
