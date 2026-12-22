import { type ReactNode, useEffect } from 'react';
import { Home } from './components/Home';
import { ProgressIcon, SettingsIcon } from './components/Icons';
import { Library } from './components/Library';
import { Practice } from './components/Practice';
import { Progress } from './components/Progress';
import { Settings } from './components/Settings';
import { goHome, open } from './lib/practice';
import { isLocked, useApp } from './lib/store';
import { SAVED } from './lib/sync';

/** `account` is only there in the hosted version, which has its own sign-in. */
export function App({ account }: { account?: ReactNode }) {
  const accent = useApp((s) => s.settings.accent);
  const look = useApp((s) => s.settings.look);
  const view = useApp((s) => s.view);
  const saved = useApp((s) => s.saved);
  const removed = useApp((s) => s.removed);
  const locked = useApp((s) => isLocked(s.phase));
  const live = useApp((s) => s.phase === 'starting' || s.phase === 'recording');

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.look = look;
  }, [accent, look]);

  return (
    <div className={live ? 'live' : undefined}>
      <header className="dims">
        <h1><button className="brand" onClick={goHome} disabled={locked}>Say it better</button></h1>
        <span className="soft push" role="status">{saved === SAVED ? '' : saved}</span>
        <nav aria-label="Pages">
          <button className="icon" aria-label="Progress" title="Progress" aria-current={view === 'progress' ? 'page' : undefined} onClick={() => open('progress')} disabled={locked}><ProgressIcon /></button>
          <button className="icon" aria-label="Settings" title="Settings" aria-current={view === 'preferences' ? 'page' : undefined} onClick={() => open('preferences')} disabled={locked}><SettingsIcon /></button>
        </nav>
      </header>
      {view === 'progress' ? <Progress /> : view === 'preferences' ? <Settings account={account} />
        : view ? <div className="workspace"><Library /><Practice key={view} id={view} /></div>
          : <Home />}
      {removed && (
        <div className="toast" role="status">
          <span>{removed.what}</span>
          <button onClick={() => { removed.undo(); useApp.setState({ removed: null }); }}>Undo</button>
          <button className="quiet" onClick={() => useApp.setState({ removed: null })}>Dismiss</button>
        </div>
      )}
    </div>
  );
}
