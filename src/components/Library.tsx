import { useState } from 'react';
import { CATEGORIES, SUBS, type SubId } from '../data/categories';
import { goHome } from '../lib/practice';
import { allChallenges, find, isLocked, useApp } from '../lib/store';
import { ChallengeRow } from './ChallengeRow';

/** Every category beside the challenge you are on, so you can jump anywhere without going back. */
export function Library() {
  const own = useApp((s) => s.own);
  const view = useApp((s) => s.view);
  const locked = useApp((s) => isLocked(s.phase));
  const currentSub = find(view, own)?.sub;
  const [toggled, setToggled] = useState<Partial<Record<SubId, boolean>>>({});
  const [browsing, setBrowsing] = useState(false);
  const all = allChallenges(own);

  return (
    <aside inert={locked} className={browsing ? 'dims browsing' : 'dims'}>
      <button className="browse" aria-expanded={browsing} onClick={() => setBrowsing(!browsing)}>
        {browsing ? 'Hide challenges' : `Browse challenges${currentSub ? `: ${SUBS[currentSub].name}` : ''}`}
      </button>
      <nav aria-label="Challenges">
        <button onClick={goHome}>Home</button>
        <button onClick={() => { useApp.setState({ composing: true }); goHome(); }}>New challenge</button>
        {CATEGORIES.map((cat) => (
          <section key={cat.id}>
            <h2>{cat.name}</h2>
            {cat.subs.map((sub) => {
              const shown = toggled[sub.id] ?? sub.id === currentSub;
              return (
                <div key={sub.id}>
                  <button className="fold" aria-expanded={shown} onClick={() => setToggled({ ...toggled, [sub.id]: !shown })}>{sub.name}</button>
                  {shown && <ul>{all.filter((c) => c.sub === sub.id).map((c) => <ChallengeRow key={c.id} challenge={c} />)}</ul>}
                </div>
              );
            })}
          </section>
        ))}
      </nav>
    </aside>
  );
}
