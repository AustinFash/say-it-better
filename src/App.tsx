import { type ReactNode, useEffect, useState } from 'react';
import { Customize } from './components/Customize';
import { Home } from './components/Home';
import { Library } from './components/Library';
import { Practice } from './components/Practice';
import { Progress } from './components/Progress';
import { goHome, open } from './lib/practice';
import { isLocked, useApp } from './lib/store';

/** `account` is only there in the hosted version, which has its own sign-in. */
export function App({ account }: { account?: ReactNode }) {
  const accent = useApp((s) => s.settings.accent);
  const look = useApp((s) => s.settings.look);
  const view = useApp((s) => s.view);
  const saved = useApp((s) => s.saved);
  const removed = useApp((s) => s.removed);
  const locked = useApp((s) => isLocked(s.phase));
  const live = useApp((s) => s.phase === 'starting' || s.phase === 'recording');
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.look = look;
  }, [accent, look]);

  return (
    <div className={live ? 'live' : undefined}>
      <header className="dims">
        <h1><button className="brand" onClick={goHome} disabled={locked}>Say it better</button></h1>
        <span className="soft push" role="status">{saved}</span>
        <button className="quiet" aria-current={view === 'progress' ? 'page' : undefined} onClick={() => open('progress')} disabled={locked}>Progress</button>
        <button className="quiet" aria-expanded={customizing} aria-controls="customize" onClick={() => setCustomizing(!customizing)}>{account ? 'Settings' : 'Customize'}</button>
      </header>
      {customizing && <Customize>{account}</Customize>}
      {view === 'progress' ? <Progress />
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
