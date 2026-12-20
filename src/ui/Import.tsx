import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Card, Deck } from '../types';
import { YearSheet } from './YearSheet';
import { IconBack } from './icons';

export type Adjusted = { card: Card; mbYear: number; current: number; source: 'musicbrainz' | 'eigene' | 'spotify' };

type Props = {
  deck: Deck | null;
  loading: { done: number; total: number } | null;
  error: string | null;
  yearCheck: { done: number; total: number; failed: boolean } | null;
  adjusted: Adjusted[];
  onLoad: (link: string) => void;
  onSetYear: (cardId: string, year: number) => void;
  onBack: (() => void) | null;
  onDone: () => void;
};

export function Import(p: Props) {
  const [link, setLink] = useState('');
  const [edit, setEdit] = useState<Adjusted | null>(null);
  const busy = p.loading !== null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (link.trim() && !busy) p.onLoad(link);
  };

  const check = p.yearCheck;
  const pct = check && check.total ? Math.round((check.done / check.total) * 100) : 0;

  return (
    <main className="screen">
      <div className="topbar" style={{ justifyContent: 'flex-start', gap: 6 }}>
        {p.onBack ? (
          <button className="icon-btn left" aria-label="Zurück" onClick={p.onBack}>
            <IconBack />
          </button>
        ) : null}
        <h1 className="semi" style={{ fontSize: 24 }}>Playlist laden</h1>
      </div>

      <form className="stack" style={{ gap: 8, marginTop: 20 }} onSubmit={submit}>
        <label htmlFor="link" className="label">Link zur Spotify-Playlist</label>
        <div className="row" style={{ gap: 8 }}>
          <input
            id="link"
            className="input"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://open.spotify.com/playlist/…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            aria-describedby={p.error ? 'link-error' : 'link-hint'}
          />
          <button type="submit" className="btn-paper" style={{ minHeight: 52 }} disabled={busy || !link.trim()}>
            Laden
          </button>
        </div>
        {p.error ? (
          <p id="link-error" role="alert" className="small" style={{ fontWeight: 600 }}>{p.error}</p>
        ) : (
          <p id="link-hint" className="muted small">In Spotify: Playlist öffnen, Teilen, Link kopieren. Spotify-eigene Playlists wie „Today’s Top Hits“ gehen nicht.</p>
        )}
      </form>

      {busy ? (
        <section aria-live="polite" className="panel row" style={{ marginTop: 20, gap: 12 }}>
          <span className="spinner" aria-hidden="true" />
          <span>Songs laden{p.loading && p.loading.total ? `: ${p.loading.done} von ${p.loading.total}` : ' …'}</span>
        </section>
      ) : p.deck ? (
        <section aria-label="Ladestand" className="panel stack" style={{ marginTop: 20, gap: 12 }}>
          <div className="row between" style={{ gap: 12, alignItems: 'baseline' }}>
            <span className="semi ellipsis" style={{ fontSize: 20 }}>{p.deck.name}</span>
            <span className="small" style={{ color: 'var(--minze)', fontWeight: 600, flex: 'none' }}>{p.deck.cards.length} Songs geladen</span>
          </div>
          {check ? (
            <div className="stack" style={{ gap: 6 }}>
              <div className="row between small">
                <span>{check.failed ? 'Originaljahre: Prüfung pausiert' : check.done < check.total ? 'Originaljahre prüfen' : 'Originaljahre geprüft'}</span>
                <span className="num">{check.done} von {check.total}</span>
              </div>
              <div
                role="progressbar"
                aria-label="Originaljahre prüfen"
                aria-valuemin={0}
                aria-valuemax={check.total}
                aria-valuenow={check.done}
                style={{ height: 8, borderRadius: 4, background: '#2a32a8', overflow: 'hidden' }}
              >
                <div style={{ width: `${pct}%`, height: '100%', background: 'var(--papier)', borderRadius: 4 }} />
              </div>
              {check.failed ? (
                <p className="muted small">MusicBrainz antwortet gerade nicht. Die App versucht es später weiter, bis dahin gilt das Spotify-Jahr.</p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {p.deck ? (
        <>
          <p className="muted small" style={{ marginTop: 14 }}>
            Spotify zeigt oft das Jahr vom Best-of oder Remaster. Fürs Quiz zählt, wann der Song zuerst rauskam. Das holt die App von MusicBrainz und passt es automatisch an.
          </p>
          {p.adjusted.length ? (
            <>
              <h2 style={{ marginTop: 22, fontSize: 17, fontWeight: 700 }}>Jahr angepasst: {p.adjusted.length} {p.adjusted.length === 1 ? 'Song' : 'Songs'}</h2>
              <ul className="stack" style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, gap: 8 }}>
                {p.adjusted.map((a) => (
                  <li
                    key={a.card.id}
                    style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 12, background: 'var(--papier)', color: 'var(--tinte)', borderRadius: 14, padding: '12px 12px 12px 14px' }}
                  >
                    <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                      <span className="ellipsis" style={{ fontSize: 16, fontWeight: 700 }}>{a.card.title}</span>
                      <span className="ellipsis" style={{ fontSize: 13, color: 'var(--tinte-2)' }}>{a.card.artist}</span>
                      <span style={{ fontSize: 14 }}>
                        Spotify {a.card.spotifyYear}, jetzt <strong style={{ fontWeight: 800 }}>{a.current}</strong>
                        {a.source === 'eigene' ? ' (von dir)' : ''}
                      </span>
                    </span>
                    <button
                      onClick={() => setEdit(a)}
                      style={{ minHeight: 44, minWidth: 92, padding: '0 12px', borderRadius: 12, border: '2px solid var(--tinte)', background: 'transparent', color: 'var(--tinte)', fontSize: 15, fontWeight: 700 }}
                    >
                      Ändern
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : null}

      {p.deck ? (
        <div className="push stack" style={{ gap: 8, paddingTop: 20 }}>
          {check && check.done < check.total ? (
            <p className="muted center" style={{ fontSize: 13 }}>Die Prüfung läuft im Hintergrund weiter.</p>
          ) : null}
          <button className="cta" style={{ fontSize: 22 }} onClick={p.onDone} disabled={busy || p.deck.cards.length === 0}>
            Weiter zum Stapel
          </button>
        </div>
      ) : null}

      {edit ? (
        <YearSheet
          card={edit.card}
          year={edit.current}
          onCancel={() => setEdit(null)}
          onSave={(y) => {
            p.onSetYear(edit.card.id, y);
            setEdit(null);
          }}
        />
      ) : null}
    </main>
  );
}
