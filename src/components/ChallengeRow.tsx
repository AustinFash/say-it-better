import type { Challenge } from '../data/challenges';
import { SUBS } from '../data/categories';
import { goHome, open } from '../lib/practice';
import { bestFor } from '../lib/progress';
import { useApp } from '../lib/store';
import { removeOwn, toggleStar } from '../lib/sync';
import { LevelTag } from './LevelTag';

export function ChallengeRow({ challenge: c, showPlace = false }: { challenge: Challenge; showPlace?: boolean }) {
  const current = useApp((s) => s.view === c.id);
  const starred = useApp((s) => s.settings.stars.includes(c.id));
  const mine = useApp((s) => Object.hasOwn(s.own, c.id));
  const best = useApp((s) => bestFor(s.rounds, c.id));
  return (
    <li className={current ? 'challenge on' : 'challenge'}>
      <button className="pick" aria-current={current || undefined} onClick={() => open(c.id)}>
        {c.text}
        <small>
          <LevelTag level={c.level} />
          {showPlace && <span>{SUBS[c.sub].name}</span>}
          {best > 0 && <span>Best {best}/40</span>}
        </small>
      </button>
      <button className="icon" aria-pressed={starred} aria-label={`Pin: ${c.text}`} title="Pin" onClick={() => toggleStar(c.id)}>{starred ? '★' : '☆'}</button>
      {mine && <button className="icon" aria-label={`Remove: ${c.text}`} title="Remove" onClick={() => { if (current) goHome(); removeOwn(c.id); }}>×</button>}
    </li>
  );
}
