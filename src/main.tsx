import { createRoot } from 'react-dom/client';
import App from './App';
import { startSound } from './audio/sound';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

startSound();
createRoot(root).render(<App />);
