type P = { size?: number };
const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const IconClose = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const IconBack = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M15 5l-7 7 7 7" /></svg>
);
export const IconSettings = ({ size = 24 }: P) => (
  <svg {...base(size)} strokeWidth={2}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
);
export const IconRestart = ({ size = 18 }: P) => (
  <svg {...base(size)}><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v5h5" /></svg>
);
export const IconMinus = ({ size = 20 }: P) => (
  <svg {...base(size)} strokeWidth={2.4}><path d="M5 12h14" /></svg>
);
export const IconPlus = ({ size = 20 }: P) => (
  <svg {...base(size)} strokeWidth={2.4}><path d="M5 12h14M12 5v14" /></svg>
);
export const IconMic = ({ size = 30 }: P) => (
  <svg {...base(size)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
);
export const IconPause = () => (
  <span aria-hidden="true" style={{ display: 'flex', gap: 8 }}>
    <span style={{ width: 8, height: 28, borderRadius: 2, background: 'currentColor' }} />
    <span style={{ width: 8, height: 28, borderRadius: 2, background: 'currentColor' }} />
  </span>
);
export const IconPlay = () => (
  <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true" style={{ marginLeft: 4 }}>
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" fill="currentColor" />
  </svg>
);

export function Vinyl({ size = 76, cover }: { size?: number; cover?: string }) {
  if (cover) {
    return <img src={cover} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: 8, objectFit: 'cover', flex: 'none' }} />;
  }
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        background: 'repeating-radial-gradient(circle, #10155E 0 2px, #1D2496 2px 4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ width: size * 0.34, height: size * 0.34, borderRadius: '50%', background: '#FF5A1F' }} />
    </div>
  );
}
