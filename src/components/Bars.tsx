import { SCORE_KEYS, type ScoreKey } from '../lib/types';

export const nameOf = (k: ScoreKey): string => k[0].toUpperCase() + k.slice(1);

/** The four scores as bars out of ten. */
export function Bars({ scores, before }: { scores: Record<ScoreKey, number>; before?: Record<ScoreKey, number> }) {
  const show = (n: number) => (Number.isInteger(n) ? n : n.toFixed(1));
  return (
    <dl className="bars">
      {SCORE_KEYS.map((k) => (
        <div key={k}>
          <dt>{nameOf(k)}</dt>
          <dd className="bar" aria-hidden="true"><i style={{ width: `${scores[k] * 10}%` }} /></dd>
          <dd>{before && `${show(before[k])} → `}{show(scores[k])}</dd>
        </div>
      ))}
    </dl>
  );
}
