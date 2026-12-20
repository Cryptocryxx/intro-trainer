import type { Card, RoundResult } from '../types';
import { MAX_POINTS_PER_CARD } from '../lib/game';
import { averageMs, formatSeconds } from '../lib/text';

type Props = {
  results: RoundResult[];
  cardsById: Map<string, Card>;
  onNext: () => void;
  onHome: () => void;
};

export function Summary({ results, cardsById, onNext, onHome }: Props) {
  const n = results.length;
  const points = results.reduce((a, r) => a + r.points, 0);
  const yearHits = results.filter((r) => Math.abs(r.guess - r.year) <= 2).length;
  const titel = results.filter((r) => r.titel).length;
  const interpret = results.filter((r) => r.interpret).length;
  const again = results.filter((r) => r.again).length;
  const avg = averageMs(results.map((r) => r.ms));
  const timed = results.filter((r) => r.ms !== null && r.ms > 0);
  const fastest = timed.length ? timed.reduce((a, b) => ((a.ms as number) <= (b.ms as number) ? a : b)) : null;

  return (
    <main className="screen">
      <div className="topbar">
        <h1 className="semi" style={{ fontSize: 25 }}>{n ? 'Runde geschafft' : 'Runde beendet'}</h1>
        <button className="link-btn" style={{ marginRight: -8 }} onClick={onHome}>Zum Stapel</button>
      </div>

      <div className="row" style={{ alignItems: 'baseline', gap: 10, marginTop: 10 }}>
        <span className="wide num" style={{ fontSize: 72, lineHeight: 1 }}>{points}</span>
        <span className="muted" style={{ fontSize: 17, fontWeight: 500 }}>von {n * MAX_POINTS_PER_CARD} Punkten</span>
      </div>

      <dl className="panel" style={{ margin: '16px 0 0', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px 8px' }}>
        {[
          ['Jahr ±2', `${yearHits}/${n}`],
          ['Titel', `${titel}/${n}`],
          ['Interpret', `${interpret}/${n}`],
          ['Zeit im Schnitt', avg !== null ? formatSeconds(avg) : '–'],
        ].map(([label, v]) => (
          <div key={label} className="stack" style={{ flexDirection: 'column-reverse', gap: 2 }}>
            <dt className="muted" style={{ fontSize: 13 }}>{label}</dt>
            <dd className="wide" style={{ margin: 0, fontSize: 22 }}>{v}</dd>
          </div>
        ))}
      </dl>
      {fastest ? (
        <p className="muted small" style={{ marginTop: 10 }}>
          Am schnellsten: {cardsById.get(fastest.cardId)?.title ?? 'Unbekannt'} nach {formatSeconds(fastest.ms as number)}
        </p>
      ) : null}

      <ol className="song-list" style={{ marginTop: 14 }}>
        {results.map((r) => {
          const c = cardsById.get(r.cardId);
          return (
            <li key={r.cardId}>
              <span className="stack">
                <span className="wide num" style={{ fontSize: 17 }}>{r.year}</span>
                <span className="muted" style={{ fontSize: 12 }}>Tipp {r.guess}</span>
              </span>
              <span className="stack" style={{ minWidth: 0 }}>
                <span className="ellipsis" style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.25 }}>{c?.title ?? 'Unbekannt'}</span>
                <span className="ellipsis muted" style={{ fontSize: 13, lineHeight: 1.25 }}>{c?.artist}</span>
              </span>
              <span className="stack" style={{ alignItems: 'flex-end', gap: 2 }}>
                <span className="row" style={{ gap: 6 }}>
                  {r.again ? <span className="tag">öfter</span> : null}
                  <span style={{ fontSize: 15, fontWeight: 800 }}>+{r.points}</span>
                </span>
                <span className="muted num" style={{ fontSize: 13 }}>{r.ms !== null ? formatSeconds(r.ms) : '–'}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {again ? (
        <p className="muted small" style={{ marginTop: 10 }}>
          {again} {again === 1 ? 'Song kommt' : 'Songs kommen'} öfter dran, markiert mit „öfter“.
        </p>
      ) : n ? (
        <p className="muted small" style={{ marginTop: 10 }}>Alles gesessen. Diese Songs kommen erst in ein paar Tagen wieder.</p>
      ) : null}

      <div className="push" style={{ paddingTop: 16 }}>
        <button className="cta" onClick={onNext}>Nächste Runde</button>
      </div>
    </main>
  );
}
