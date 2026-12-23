import { useState } from 'react';
import { SUBS } from '../data/categories';
import { findPatterns, goHome, open } from '../lib/practice';
import { newestFirst, total, USES_TO_LEARN, weakest } from '../lib/progress';
import { find, isLocked, useApp } from '../lib/store';
import { changeSettings, removeRound } from '../lib/sync';
import { SCORE_KEYS, type Round } from '../lib/types';
import { nameOf } from './Bars';
import { LevelTag } from './LevelTag';
import { Trend } from './Trend';

const CHARTED = 30;
const PAGE = 10;
const day = (at: number) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function Progress() {
  const rounds = useApp((s) => s.rounds);
  const history = newestFirst(rounds);
  const [shown, setShown] = useState(PAGE);

  if (!history.length) {
    return (
      <main className="progress">
        <h2>Nothing here yet</h2>
        <p>Finish a round and it will show up here, with your scores over time.</p>
        <div><button className="go" onClick={goHome}>Pick a challenge</button></div>
      </main>
    );
  }
  const low = weakest(history.map(([, r]) => r));
  const charted = history.slice(0, CHARTED).reverse();
  return (
    <main className="progress">
      <section>
        <h2>{history.length} {history.length === 1 ? 'round' : 'rounds'} so far</h2>
        {low && <p>{nameOf(low.key)} is your lowest score lately, averaging {low.score.toFixed(1)} out of 10.</p>}
        <div className="trends">
          {SCORE_KEYS.map((k) => <Trend key={k} name={nameOf(k)} points={charted.map(([, r]) => ({ value: r.scores[k], label: `${day(r.at)}: ${r.text}` }))} />)}
        </div>
      </section>
      <PatternList count={history.length} />
      <WordList />
      <section>
        <h2>History</h2>
        <div className="more">{history.slice(0, shown).map(([id, r]) => <HistoryRow key={id} id={id} round={r} />)}</div>
        {history.length > shown && <div><button onClick={() => setShown(shown + PAGE)}>Show more</button></div>}
      </section>
    </main>
  );
}

function PatternList({ count }: { count: number }) {
  const patterns = useApp((s) => s.settings.patterns);
  const phase = useApp((s) => s.phase);
  const note = useApp((s) => s.note);
  return (
    <section>
      <h2>Your patterns</h2>
      {patterns
        ? <div className="two">{patterns.items.map((p) => <div className="panel" key={p.title}><h3>{p.title}</h3><p>{p.detail}</p><p><b>{p.tip}</b></p></div>)}</div>
        : <p>{count < 3 ? 'After three rounds, Claude can look across them for habits you keep repeating.' : 'Claude can look across your recent rounds for habits you keep repeating.'}</p>}
      {count >= 3 && (
        <div className="row">
          <button disabled={isLocked(phase)} onClick={() => void findPatterns()}>{phase === 'replying' ? 'Looking…' : patterns ? 'Look again' : 'Find my patterns'}</button>
          {patterns && <span className="soft">From {day(patterns.at)}</span>}
        </div>
      )}
      {note && <p className="error" role="status">{note}</p>}
    </section>
  );
}

function WordList() {
  const bank = useApp((s) => s.settings.bank);
  if (!bank.length) return null;
  return (
    <section>
      <h2>Your words</h2>
      <p>Each one comes back in related challenges until you have used it {USES_TO_LEARN} times.</p>
      <ul className="words">
        {[...bank].reverse().map((w) => (
          <li key={w.word}>
            <div><b>{w.word}</b> <span className="soft">{w.say}</span><p>{w.meaning}</p></div>
            <span className="soft">{w.uses >= USES_TO_LEARN ? 'Learned' : `Used ${w.uses} of ${USES_TO_LEARN}`}</span>
            <button className="icon quiet" aria-label={`Remove ${w.word}`} title="Remove" onClick={() => {
              changeSettings((s) => ({ ...s, bank: s.bank.filter((x) => x.word !== w.word) }));
              useApp.setState({ removed: { what: 'Word removed.', undo: () => changeSettings((s) => ({ ...s, bank: [...s.bank, w].sort((a, b) => a.at - b.at) })) } });
            }}>×</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HistoryRow({ id, round: r }: { id: string; round: Round }) {
  const exists = useApp((s) => find(r.challenge, s.own) !== null);
  return (
    <details>
      <summary><span className="grow">{r.text}</span><span className="soft">{day(r.at)}</span><b>{total(r.scores)}/40</b></summary>
      <div className="fold-body">
        <p className="meta"><LevelTag level={r.level} /><span>{SUBS[r.sub].name}</span>{SCORE_KEYS.map((k) => <span key={k}>{nameOf(k)} {r.scores[k]}</span>)}</p>
        <p className="answer">{r.answer}</p>
        <p><b>Fix:</b> {r.fix}</p>
        {r.followUp && <p><b>Follow-up, {r.followUp.score}/10:</b> {r.followUp.fix}</p>}
        <div className="row">
          {exists && <button onClick={() => open(r.challenge)}>Practice again</button>}
          <button className="quiet" onClick={() => removeRound(id)}>Remove</button>
        </div>
      </div>
    </details>
  );
}
