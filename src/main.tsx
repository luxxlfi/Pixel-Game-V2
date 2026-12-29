import { createRoot } from 'react-dom/client';
import { startAccount } from './account/account';
import App from './App';
import { startSound } from './audio/sound';
import { useAccount } from './hooks/useAccount';
import './styles.css';

/** Starts the game over when the account brings another save. */
function Game() {
  return <App key={useAccount().loads} />;
}

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

startSound();
startAccount();
createRoot(root).render(<Game />);
