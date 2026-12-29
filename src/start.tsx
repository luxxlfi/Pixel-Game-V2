import { createRoot } from 'react-dom/client';
import App from './App';
import { startSound } from './audio/sound';
import './styles.css';

export function startGame(root: HTMLElement) {
  startSound();
  createRoot(root).render(<App />);
}
