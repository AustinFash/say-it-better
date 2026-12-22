import type { ReactNode } from 'react';
import { ACCENTS, COACHES, LOOKS } from '../lib/settings';
import { useApp } from '../lib/store';
import { changeSettings } from '../lib/sync';
import type { Accent, Look } from '../lib/types';

export function Customize({ children }: { children?: ReactNode }) {
  const { accent, look, tough } = useApp((s) => s.settings);
  return (
    <section id="customize" className="customize" aria-label="Customize">
      <div className="field">Accent color
        <div className="row" role="group" aria-label="Accent color">
          {(Object.entries(ACCENTS) as [Accent, string][]).map(([id, name]) => (
            <button key={id} aria-pressed={accent === id} onClick={() => changeSettings((s) => ({ ...s, accent: id }))}>{name}</button>
          ))}
        </div>
      </div>
      <label className="field">Background
        <select id="look" value={look} onChange={(e) => { const v = e.target.value as Look; changeSettings((s) => ({ ...s, look: v })); }}>
          {Object.entries(LOOKS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="field">Coach
        <select id="coach" value={tough} onChange={(e) => { const v = Number(e.target.value); changeSettings((s) => ({ ...s, tough: v })); }}>
          {COACHES.map((name, i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </label>
      {children}
    </section>
  );
}
