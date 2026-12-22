import { useEffect, useRef } from 'react';
import { KINDS, SUBS } from '../data/categories';
import { clearWords, grade, isFollowing, openNeighbor } from '../lib/practice';
import { newestFirst, total, wordToBringBack } from '../lib/progress';
import { emptyWork, FOCUS, TIMES } from '../lib/settings';
import { find, isLocked, setWork, timeFor, useApp } from '../lib/store';
import { changeSettings } from '../lib/sync';
import { clock } from '../lib/text';
import { LevelTag } from './LevelTag';
import { MicButton } from './MicButton';
import { Results } from './Results';

const NOTHING = emptyWork();

export function Practice({ id }: { id: string }) {
  const own = useApp((s) => s.own);
  const work = useApp((s) => s.work[id]) ?? NOTHING;
  const rounds = useApp((s) => s.rounds);
  const settings = useApp((s) => s.settings);
  const phase = useApp((s) => s.phase);
  const partial = useApp((s) => s.partial);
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
  const live = phase === 'starting' || phase === 'recording';
  const following = isFollowing(work);
  const last = work.tries.at(-1);
  const hint = sub.hint ?? KINDS[sub.kind].hint;
  const before = tries ? undefined : newestFirst(rounds).find(([, r]) => r.challenge === id)?.[1];
  const word = last?.lang?.word ?? wordToBringBack(settings.bank, c.sub);
  const time = clock(limit > 0 ? left : work.secs);

  return (
    <main className="practice">
      <section className={following ? 'stage dims' : 'stage'}>
        <p className="meta dims"><LevelTag level={c.level} /><span>{sub.category.name}, {sub.name.toLowerCase()}</span>{last && !work.done && <span>Try {tries + 1}</span>}</p>
        <h2>{c.text}</h2>
        {c.scene && <p className="scene">{c.scene}</p>}
        {!work.done && !c.scene && hint && <p className="scene">{hint}.</p>}
        {!work.done && (last || before || word) && (
          <div className="fixnote">
            {last ? <p>Work on this: {last.fb.fix.title}. {last.fb.fix.how}</p> : before && <p>Last time you got {total(before.scores)} out of 40. {before.fix}</p>}
            {word && <p>If it fits, use “{word.word}.” {word.meaning}</p>}
          </div>
        )}
        {live && !following && <p className="bigclock" aria-hidden="true">{time}</p>}
        <textarea id="words" aria-label="What you said" maxLength={40000} placeholder={live ? 'Listening…' : 'Your words will appear here. You can also type.'}
          value={following ? work.text : `${work.text}${partial ? ` ${partial}` : ''}`.trimStart()} readOnly={locked || work.done}
          onChange={(e) => setWork(id, { text: e.target.value })} />
        {limit > 0 && !work.done && <div className="track"><div style={{ width: `${Math.min(100, (work.secs / limit) * 100)}%` }} /></div>}
        {!work.done && (
          <>
            <div className="row">
              <MicButton hasWords={Boolean(work.text)} timeUp={limit > 0 && left <= 0} />
              {!live && <button disabled={locked || !work.text.trim()} onClick={() => void grade()}>{phase === 'grading' ? 'Grading…' : 'Grade me'}</button>}
              {!live && work.text && <button className="quiet" disabled={locked} onClick={clearWords}>Clear</button>}
              {!live && <button className="quiet" disabled={locked} onClick={() => openNeighbor('random')}>Shuffle</button>}
              {!live && <span className="clock">{time}</span>}
            </div>
            {note && <p className={noteIsError ? 'error' : 'soft'} role="status">{note}</p>}
            <div className="row dims">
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
          </>
        )}
      </section>
      <div ref={results} className="results">
        {work.done && last && <Results challenge={c} work={work} current={last} previous={work.tries.at(-2)} />}
      </div>
    </main>
  );
}
