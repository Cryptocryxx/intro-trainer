import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// BASE_PATH z. B. "/intro-trainer/" für GitHub Pages, sonst "/"
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  // Spotify erlaubt für lokale Tests nur 127.0.0.1, nicht "localhost"
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
