import type { Challenge } from '../data/challenges';
import { SUBS } from '../data/categories';
import { goHome, open } from '../lib/practice';
import { useApp } from '../lib/store';
import { removeOwn, toggleStar } from '../lib/sync';

export function ChallengeRow({ challenge: c, showPlace = false }: { challenge: Challenge; showPlace?: boolean }) {
  const current = useApp((s) => s.view === c.id);
  const starred = useApp((s) => s.settings.stars.includes(c.id));
  const mine = useApp((s) => Object.hasOwn(s.own, c.id));
  const best = useApp((s) => Boolean(s.work[c.id]?.tries.length || s.work[c.id]?.text));
  return (
    <li className={current ? 'challenge on' : 'challenge'}>
      <button className="pick" aria-current={current || undefined} onClick={() => open(c.id)}>
        {c.text}
        {showPlace && <small>{SUBS[c.sub].category.name}, {SUBS[c.sub].name.toLowerCase()}</small>}
        {best && !current && <small className="started">Started</small>}
      </button>
      <button className="icon" aria-pressed={starred} aria-label={`Pin: ${c.text}`} title="Pin" onClick={() => toggleStar(c.id)}>{starred ? '★' : '☆'}</button>
      {mine && <button className="icon" aria-label={`Remove: ${c.text}`} title="Remove" onClick={() => { if (current) goHome(); removeOwn(c.id); }}>×</button>}
    </li>
  );
}
