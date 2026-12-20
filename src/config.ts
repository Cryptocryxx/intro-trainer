export const CLIENT_ID: string = (import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '').trim();

/** Die App-Adresse selbst ist die Weiterleitungs-Adresse, z. B. http://127.0.0.1:5173/ */
export const REDIRECT_URI: string = new URL(import.meta.env.BASE_URL, window.location.origin).href;

export const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
];

export const ROUND_SIZE = 10;
export const PLAYER_NAME = 'Intro-Trainer';

export function isDemo(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.has('demo')) sessionStorage.setItem('it.demo', '1');
  return sessionStorage.getItem('it.demo') === '1';
}

export function leaveDemo(): void {
  sessionStorage.removeItem('it.demo');
  window.location.href = import.meta.env.BASE_URL;
}
