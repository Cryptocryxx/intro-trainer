import { useEffect, useRef, useState } from 'react';
import type { Card } from '../types';
import { YearDial } from './YearDial';

type Props = { card: Card; year: number; onSave: (y: number) => void; onCancel: () => void };

export function YearSheet({ card, year, onSave, onCancel }: Props) {
  const [y, setY] = useState(year);
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="slider"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="sheet-backdrop" onClick={onCancel}>
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="stack" style={{ gap: 4 }}>
          <h2 id="sheet-title" className="semi" style={{ fontSize: 22 }}>Jahr korrigieren</h2>
          <p className="muted small">
            {card.title}, {card.artist}. Spotify sagt {card.spotifyYear}. Gilt ab jetzt für diesen Song.
          </p>
        </div>
        <YearDial value={y} onChange={setY} label="Erscheinungsjahr" id="jahr-korrektur" />
        <div className="row" style={{ gap: 8 }}>
          <button className="btn-outline" style={{ flex: 1, justifyContent: 'center', minHeight: 52, borderRadius: 14 }} onClick={onCancel}>
            Abbrechen
          </button>
          <button className="btn-paper" style={{ flex: 1, minHeight: 52, borderRadius: 14 }} onClick={() => onSave(y)}>
            {y} speichern
          </button>
        </div>
      </div>
    </div>
  );
}
