import type { ReactNode } from 'react';
import type { Deck, LastRound } from '../types';
import type { DecadeStat } from '../lib/game';
import { decadeLabel, formatSeconds } from '../lib/text';
import { IconSettings, Vinyl } from './icons';

type Props = {
  deck: Deck;
  boxes: [number, number, number, number];
  stats: DecadeStat[];
  due: number;
  lastRound: LastRound | null;
  avgMs: number | null;
  weakest: number | null;
  yearCheck: { done: number; total: number } | null;
  playerNote: ReactNode;
  onStart: () => void;
  onSettings: () => void;
  onImport: () => void;
  demo: boolean;
  startDisabled: boolean;
};

const BOX_META = [
  { label: 'neu', color: 'var(--neu)' },
  { label: 'wackelig', color: 'var(--signal)' },
  { label: 'fast sicher', color: 'var(--papier)' },
  { label: 'sicher', color: 'var(--minze)' },
];

function ago(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86_400_000);
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  return `vor ${days} Tagen`;
}

export function Home(p: Props) {
  const total = p.deck.cards.length;
  const withRate = p.stats.filter((s) => s.rate !== null);
  const rates = withRate.map((s) => s.rate as number);
  const minRate = rates.length ? Math.min(...rates) : null;
  const spread = rates.length ? Math.max(...rates) - Math.min(...rates) : 0;
  const decades = p.stats.slice(-8);
  const played = withRate.length > 0;
  const maxCards = Math.max(1, ...decades.map((d) => d.cards));

  return (
    <main className="screen" style={{ gap: 26 }}>
      <div className="topbar">
        <span className="wide" style={{ fontSize: 17 }}>
          Intro-Trainer{p.demo ? <span className="tag" style={{ marginLeft: 8, fontStretch: '100%', verticalAlign: 'middle' }}>Demo</span> : null}
        </span>
        <button className="icon-btn right" aria-label="Einstellungen" onClick={p.onSettings}>
          <IconSettings />
        </button>
      </div>

      <div className="row" style={{ gap: 16 }}>
        <Vinyl size={76} cover={p.deck.cover} />
        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
          <h1 className="semi" style={{ fontSize: 30, lineHeight: 1.08, overflowWrap: 'anywhere' }}>{p.deck.name}</h1>
          <span className="muted" style={{ fontSize: 15 }}>{total} Songs aus deiner Spotify-Playlist</span>
        </div>
      </div>

      {p.playerNote}

      <section className="stack" style={{ gap: 12 }}>
        <h2 className="label">Lernstand</h2>
        <div
          role="img"
          aria-label={p.boxes.map((n, i) => `${n} ${BOX_META[i].label}`).join(', ')}
          style={{ display: 'flex', gap: 3, height: 22, background: 'var(--nacht)', borderRadius: 6, padding: 3 }}
        >
          {p.boxes.map((n, i) =>
            n > 0 ? <div key={i} style={{ flex: `${n} 1 0`, background: BOX_META[i].color, borderRadius: 3 }} /> : null,
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px 16px' }}>
          {p.boxes.map((n, i) => (
            <div key={i} className="row" style={{ gap: 8, fontSize: 15 }}>
              <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: BOX_META[i].color }} />
              <span className="wide num">{n}</span>
              <span className="muted">{BOX_META[i].label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="stack" style={{ gap: 12 }}>
        <h2 className="label">{played ? 'Jahr getroffen (±2 Jahre), nach Jahrzehnt' : 'Songs pro Jahrzehnt'}</h2>
        <div className="panel" style={{ padding: '14px 12px 10px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${decades.length}, minmax(0, 1fr))`, gap: 8, alignItems: 'end', height: played ? 132 : 100 }}>
            {decades.map((d) => {
              const weak = played && d.rate !== null && d.rate === minRate && spread > 0;
              const pct = d.rate === null ? null : Math.round(d.rate * 100);
              const h = played ? (pct === null ? 3 : Math.max(4, pct * 1.05)) : Math.max(4, (d.cards / maxCards) * 72);
              const text = played ? (pct === null ? '–' : `${pct} %`) : String(d.cards);
              return (
                <div key={d.decade} className="stack" style={{ alignItems: 'center', justifyContent: 'flex-end', gap: 6, height: '100%' }}>
                  <span className="num" style={{ fontSize: 13, fontWeight: 700, color: weak ? 'var(--signal-text)' : 'var(--dunst)' }}>{text}</span>
                  <div
                    style={{
                      width: '100%',
                      height: h,
                      background: played && pct === null ? '#3a43c4' : weak ? 'var(--signal)' : 'var(--linie)',
                      borderRadius: '3px 3px 0 0',
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div style={{ height: 2, background: 'var(--papier)' }} />
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${decades.length}, minmax(0, 1fr))`, gap: 8, paddingTop: 6 }}>
            {decades.map((d) => (
              <span key={d.decade} className="center" style={{ fontSize: 13, fontWeight: 800 }}>{decadeLabel(d.decade)}</span>
            ))}
          </div>
        </div>
        {!played ? <p className="muted small">Nach der ersten Runde siehst du hier, in welchen Jahrzehnten du das Jahr triffst.</p> : null}
      </section>

      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
        <div className="stack" style={{ flexDirection: 'column-reverse', gap: 2 }}>
          <dt className="muted small">heute fällig</dt>
          <dd className="wide" style={{ margin: 0, fontSize: 22 }}>{p.due} {p.due === 1 ? 'Song' : 'Songs'}</dd>
        </div>
        <div className="stack" style={{ flexDirection: 'column-reverse', gap: 2 }}>
          <dt className="muted small">{p.lastRound ? `letzte Runde, ${ago(p.lastRound.ts)}` : 'letzte Runde'}</dt>
          <dd className="wide" style={{ margin: 0, fontSize: 22 }}>{p.lastRound ? `${p.lastRound.points} von ${p.lastRound.max}` : 'noch keine'}</dd>
        </div>
        {p.avgMs !== null ? (
          <div className="stack" style={{ flexDirection: 'column-reverse', gap: 2 }}>
            <dt className="muted small">aufgedeckt im Schnitt nach</dt>
            <dd className="wide" style={{ margin: 0, fontSize: 22 }}>{formatSeconds(p.avgMs)}</dd>
          </div>
        ) : null}
        {p.lastRound?.avgMs ? (
          <div className="stack" style={{ flexDirection: 'column-reverse', gap: 2 }}>
            <dt className="muted small">in der letzten Runde</dt>
            <dd className="wide" style={{ margin: 0, fontSize: 22 }}>{formatSeconds(p.lastRound.avgMs)}</dd>
          </div>
        ) : null}
      </dl>

      {p.yearCheck && p.yearCheck.done < p.yearCheck.total ? (
        <p className="muted small">Originaljahre prüfen: {p.yearCheck.done} von {p.yearCheck.total}</p>
      ) : null}

      <div className="push stack" style={{ gap: 8 }}>
        <button className="cta" onClick={p.onStart} disabled={total === 0 || p.startDisabled}>
          <span>Runde starten</span>
          <small>{Math.min(10, total)} Intros{p.weakest !== null ? `, mehr aus den ${decadeLabel(p.weakest)}n` : ''}</small>
        </button>
        <button className="link-btn" style={{ marginTop: 8 }} onClick={p.onImport}>Playlist wechseln</button>
      </div>
    </main>
  );
}
