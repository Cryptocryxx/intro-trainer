import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

// Ohne StrictMode: der Spotify-Player soll sich nur einmal verbinden
createRoot(document.getElementById('root')!).render(<App />);
