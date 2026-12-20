import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { IconMinus, IconPlus } from './icons';

const PX_PER_YEAR = 18;
const MIN = 1900;
const MAX = new Date().getFullYear();

type Props = { value: number; onChange: (y: number) => void; label: string; id?: string };

/** Radio-Skala: wischen verschiebt die Skala, die Nadel bleibt in der Mitte. */
export function YearDial({ value, onChange, label, id = 'jahr' }: Props) {
  const [drag, setDrag] = useState<{ startX: number; startPos: number; pos: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const pos = drag ? drag.pos : value;
  const clamp = (y: number) => Math.max(MIN, Math.min(MAX, y));

  const onPointerDown = (e: PointerEvent) => {
    ref.current?.setPointerCapture(e.pointerId);
    setDrag({ startX: e.clientX, startPos: value, pos: value });
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag) return;
    // Finger nach links = Skala nach links = spätere Jahre unter der Nadel
    const next = Math.max(MIN, Math.min(MAX, drag.startPos - (e.clientX - drag.startX) / PX_PER_YEAR));
    setDrag({ ...drag, pos: next });
    const rounded = Math.round(next);
    if (rounded !== value) onChange(rounded);
  };
  const end = () => {
    if (drag) onChange(clamp(Math.round(drag.pos)));
    setDrag(null);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'PageUp' || e.key === 'PageDown' ? 5 : 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'PageUp') onChange(clamp(value + step));
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'PageDown') onChange(clamp(value - step));
    else if (e.key === 'Home') onChange(MIN);
    else if (e.key === 'End') onChange(MAX);
    else return;
    e.preventDefault();
  };

  const ticks = [];
  const width = 342;
  const span = Math.ceil(width / 2 / PX_PER_YEAR) + 1;
  for (let y = Math.floor(pos) - span; y <= Math.ceil(pos) + span; y++) {
    const five = y % 5 === 0;
    const ten = y % 10 === 0;
    ticks.push(
      <div
        key={y}
        className={`tick${five ? ' five' : ''}${ten ? ' ten' : ''}`}
        style={{ left: `calc(50% + ${(y - pos) * PX_PER_YEAR}px)` }}
      >
        <i />
        <b>{five ? String(y).slice(2) : ''}</b>
      </div>,
    );
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <span id={`${id}-label`} className="label center">{label}</span>
      <div className="row between">
        <button type="button" className="round-btn" aria-label="Ein Jahr früher" onClick={() => onChange(clamp(value - 1))}>
          <IconMinus />
        </button>
        <output htmlFor={id} className="wide num" style={{ fontSize: 68, lineHeight: 1 }} aria-live="polite">
          {Math.round(pos)}
        </output>
        <button type="button" className="round-btn" aria-label="Ein Jahr später" onClick={() => onChange(clamp(value + 1))}>
          <IconPlus />
        </button>
      </div>
      <div
        ref={ref}
        id={id}
        className="dial"
        role="slider"
        tabIndex={0}
        aria-labelledby={`${id}-label`}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={value}
        aria-valuetext={`${value}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={onKeyDown}
      >
        {ticks}
        <div className="needle" />
      </div>
    </div>
  );
}
