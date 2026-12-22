import { useEffect, useState } from 'react';
import { Customize } from './components/Customize';
import { Home } from './components/Home';
import { Library } from './components/Library';
import { Practice } from './components/Practice';
import { goHome } from './lib/practice';
import { isLocked, useApp } from './lib/store';
import { undoRemove } from './lib/sync';

export function App() {
  const accent = useApp((s) => s.settings.accent);
  const look = useApp((s) => s.settings.look);
  const view = useApp((s) => s.view);
  const saved = useApp((s) => s.saved);
  const removed = useApp((s) => s.removed);
  const locked = useApp((s) => isLocked(s.phase));
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.look = look;
  }, [accent, look]);

  return (
    <>
      <header>
        <h1><button className="brand" onClick={goHome} disabled={locked}>Say it better</button></h1>
        {view && <button className="quiet" onClick={goHome} disabled={locked}>All challenges</button>}
        <span className="soft push" role="status">{saved}</span>
        <button aria-expanded={customizing} aria-controls="customize" onClick={() => setCustomizing(!customizing)}>Customize</button>
      </header>
      {customizing && <Customize />}
      {view ? <div className="workspace"><Library /><Practice key={view} id={view} /></div> : <Home />}
      {removed && (
        <div className="toast" role="status">
          <span>Challenge removed.</span>
          <button onClick={undoRemove}>Undo</button>
          <button className="quiet" onClick={() => useApp.setState({ removed: null })}>Dismiss</button>
        </div>
      )}
    </>
  );
}
