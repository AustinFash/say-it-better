import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { start } from './lib/practice';
import './styles.css';

async function main() {
  // `npm run dev`, then open /?mock to try the app with a pretend Claude, mic and account.
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('mock')) {
    (await import('./dev/mockClaude')).install();
  }
  start();
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
}

void main();
