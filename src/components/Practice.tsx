import { useEffect, useRef } from 'react';
import { KINDS, SUBS } from '../data/categories';
import { clearWords, grade, openNeighbor, startTalking, stopTalking } from '../lib/practice';
import { emptyWork, FOCUS, TIMES } from '../lib/settings';
import { find, isLocked, setWork, timeFor, useApp } from '../lib/store';
import { changeSettings } from '../lib/sync';
import { clock } from '../lib/text';
import { Results } from './Results';

const NOTHING = emptyWork();

export function Practice({ id }: { id: string }) {
  const own = useApp((s) => s.own);
  const work = useApp((s) => s.work[id]) ?? NOTHING;
  const settings = useApp((s) => s.settings);
  const phase = useApp((s) => s.phase);
  const partial = useApp((s) => s.partial);
  const mic = useApp((s) => s.mic);
  const note = useApp((s) => s.note);
  const noteIsError = useApp((s) => s.noteIsError);
  const results = useRef<HTMLDivElement>(null);
  const tries = work.tries.length;
  const triesSeen = useRef(tries);

  useEffect(() => {
    if (tries > triesSeen.current) {
      results.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    triesSeen.current = tries;
  }, [tries]);

  const c = find(id, own);
  if (!c) return null;
  const sub = SUBS[c.sub];
  const limit = timeFor(c.sub, settings);
  const left = Math.max(0, Math.ceil(limit - work.secs));
  const locked = isLocked(phase);
  const recording = phase === 'recording';
  const last = work.tries.at(-1);
  const hint = sub.hint ?? KINDS[sub.kind].hint;

  return (
    <main className="practice">
      <section className="stage">
        <p className="soft">
          {sub.category.name} / {sub.name}
          {work.done ? '. What you said' : last ? `. Try ${tries + 1}` : hint && `. ${hint}.`}
        </p>
        <h2>{c.text}</h2>
        {c.scene && <p className="scene">{c.scene}</p>}
        {last && !work.done && (
          <p className="fixnote">Work on this: {last.fb.fix.title}. {last.fb.fix.how}{last.lang?.word && ` Bonus: work in “${last.lang.word.word}.”`}</p>
        )}
        <textarea id="words" aria-label="What you said" maxLength={40000} placeholder="Your words will appear here. You can also type."
          value={`${work.text}${partial ? ` ${partial}` : ''}`.trimStart()} readOnly={locked || work.done}
          onChange={(e) => setWork(id, { text: e.target.value })} />
        {limit > 0 && <div className="track"><div style={{ width: `${Math.min(100, (work.secs / limit) * 100)}%` }} /></div>}
        <div className="row">
          {!work.done && mic !== null && (
            <button className="go" disabled={!mic || (locked && !recording) || (!recording && limit > 0 && left <= 0)} onClick={() => (recording ? void stopTalking() : startTalking())}>
              {recording ? 'Stop' : mic === undefined ? 'Connecting mic…' : phase === 'starting' ? 'Starting…' : work.text ? 'Keep talking' : 'Start talking'}
            </button>
          )}
          {!work.done && <button disabled={locked || !work.text.trim()} onClick={() => void grade()}>{phase === 'grading' ? 'Grading…' : 'Grade me'}</button>}
          {!work.done && <button disabled={locked || !work.text} onClick={clearWords}>Clear</button>}
          <button disabled={locked} onClick={() => openNeighbor('random')}>Shuffle</button>
          <span className="clock">{clock(limit > 0 ? left : work.secs)}</span>
        </div>
        <p className={noteIsError ? 'error' : 'soft'} role="status">{note}</p>
        <div className="row">
          <label className="field">Time limit
            <select id="time" disabled={locked} value={limit} onChange={(e) => { const v = Number(e.target.value); changeSettings((s) => ({ ...s, time: { ...s.time, [c.sub]: v } })); }}>
              {TIMES.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
            </select>
          </label>
          <label className="field">Skill to work on
            <select id="focus" disabled={locked} value={settings.focus} onChange={(e) => { const v = Number(e.target.value); changeSettings((s) => ({ ...s, focus: v })); }}>
              {FOCUS.map((name, i) => <option key={name} value={i}>{name}</option>)}
            </select>
          </label>
        </div>
      </section>
      <div ref={results} className="results" aria-live="polite">
        {work.done && last && <Results challenge={c} current={last} previous={work.tries.at(-2)} />}
      </div>
    </main>
  );
}
