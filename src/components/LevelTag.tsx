import { type Level, LEVELS } from '../data/challenges';

export function LevelTag({ level }: { level?: Level }) {
  if (!level) return null;
  return (
    <span className="level">
      <span className="pips" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= level ? 'on' : undefined} />)}</span>
      {LEVELS[level]}
    </span>
  );
}
