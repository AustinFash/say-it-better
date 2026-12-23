import type { ReactNode } from 'react';
import { ACCENTS, COACHES, LOOKS } from '../lib/settings';
import { useApp } from '../lib/store';
import { changeSettings } from '../lib/sync';
import type { Accent, Look } from '../lib/types';

export function Settings({ account }: { account?: ReactNode }) {
  const { accent, look, tough } = useApp((s) => s.settings);
  const saved = useApp((s) => s.saved);
  return (
    <main className="settings">
      <h2>Settings</h2>
      <section>
        <h3>Look</h3>
        <div className="field">Accent color
          <div className="row" role="group" aria-label="Accent color">
            {(Object.entries(ACCENTS) as [Accent, string][]).map(([id, name]) => (
              <button key={id} className="swatch" aria-pressed={accent === id} onClick={() => changeSettings((s) => ({ ...s, accent: id }))}>
                <i data-accent={id} aria-hidden="true" />{name}
              </button>
            ))}
          </div>
        </div>
        <label className="field">Background
          <select id="look" value={look} onChange={(e) => { const v = e.target.value as Look; changeSettings((s) => ({ ...s, look: v })); }}>
            {Object.entries(LOOKS).map(([id, name]) => <option key={id} value={id}>{account && id === 'auto' ? 'Match my device' : name}</option>)}
          </select>
        </label>
      </section>
      <section>
        <h3>Coach</h3>
        <label className="field">How blunt your feedback is
          <select id="coach" value={tough} onChange={(e) => { const v = Number(e.target.value); changeSettings((s) => ({ ...s, tough: v })); }}>
            {COACHES.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
      </section>
      {(account || saved) && (
        <section>
          <h3>{account ? 'Account' : 'Your data'}</h3>
          {saved && <p className="soft">{saved}</p>}
          {account}
        </section>
      )}
    </main>
  );
}
