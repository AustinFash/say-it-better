import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, SUBS, type SubId } from '../data/categories';
import { type Challenge, isLevel, LEVELS, type Level } from '../data/challenges';
import { generate, open, useMyWords } from '../lib/practice';
import { averages, localDay, newestFirst, pickToday, weakest } from '../lib/progress';
import { allChallenges, find, isLocked, useApp } from '../lib/store';
import { Bars, nameOf } from './Bars';
import { ChallengeRow } from './ChallengeRow';
import { LevelTag } from './LevelTag';

export function Home() {
  const own = useApp((s) => s.own);
  const stars = useApp((s) => s.settings.stars);
  const composing = useApp((s) => s.composing);
  const unfolded = useApp((s) => s.unfolded);
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState<Level | 0>(0);

  const all = allChallenges(own).filter((c) => !level || c.level === level);
  const pinned = stars.map((id) => find(id, own)).filter((c): c is Challenge => c !== null && (!level || c.level === level));
  const query = search.trim().toLowerCase();
  const found = query ? all.filter((c) => `${c.text} ${c.scene}`.toLowerCase().includes(query)) : [];
  const category = CATEGORIES.find((c) => c.id === unfolded);

  return (
    <main className="home">
      <div className="top"><Today /><Recent /></div>

      <div className="finder">
        <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search challenges" aria-label="Search challenges" />
        <select id="level-filter" aria-label="Difficulty" value={level} onChange={(e) => { const v = Number(e.target.value); setLevel(isLevel(v) ? v : 0); }}>
          <option value={0}>Any difficulty</option>
          {Object.entries(LEVELS).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
        </select>
        <button aria-expanded={composing} onClick={() => useApp.setState({ composing: !composing })}>New challenge</button>
      </div>
      {composing && <Composer />}

      {query ? (
        <section aria-live="polite">
          <h2>{found.length} {found.length === 1 ? 'match' : 'matches'}</h2>
          <ul className="grid">{found.map((c) => <ChallengeRow key={c.id} challenge={c} showPlace />)}</ul>
        </section>
      ) : (
        <>
          <div className="blocks">
            {CATEGORIES.map((cat) => (
              <button key={cat.id} className="block" aria-expanded={cat.id === unfolded} aria-controls="category" onClick={() => useApp.setState({ unfolded: cat.id === unfolded ? '' : cat.id })}>
                <b>{cat.name}</b>
                <span>{cat.about}</span>
                <small>{all.filter((c) => SUBS[c.sub].category === cat).length} challenges</small>
              </button>
            ))}
          </div>
          {category && (
            <section id="category" className="subs" aria-label={category.name}>
              {category.subs.map((sub) => {
                const list = all.filter((c) => c.sub === sub.id);
                return (
                  <div key={sub.id}>
                    <h3>{sub.name}</h3>
                    {list.length ? <ul>{list.map((c) => <ChallengeRow key={c.id} challenge={c} />)}</ul> : <p className="soft none">None at this difficulty.</p>}
                  </div>
                );
              })}
            </section>
          )}
          {pinned.length > 0 && (
            <section>
              <h2>Pinned</h2>
              <ul className="grid">{pinned.map((c) => <ChallengeRow key={c.id} challenge={c} showPlace />)}</ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}

function Today() {
  const rounds = useApp((s) => s.rounds);
  const last = useApp((s) => find(s.settings.last, s.own)?.id);
  const [skip, setSkip] = useState(0);
  const { challenge: c, reason } = pickToday(newestFirst(rounds).map(([, r]) => r), localDay(), skip);
  return (
    <section className="today" aria-live="polite">
      <p>{reason}</p>
      <h2>{c.text}</h2>
      <p className="meta"><LevelTag level={c.level} /><span>{SUBS[c.sub].category.name}, {SUBS[c.sub].name.toLowerCase()}</span></p>
      <div className="row">
        <button className="go" onClick={() => open(c.id)}>Start</button>
        <button onClick={() => setSkip(skip + 1)}>Show another</button>
        {last && last !== c.id && <button className="quiet" onClick={() => open(last)}>Go to my last one</button>}
      </div>
    </section>
  );
}

function Recent() {
  const rounds = useApp((s) => s.rounds);
  const recent = newestFirst(rounds).slice(0, 10).map(([, r]) => r);
  const low = weakest(recent);
  return (
    <section className="recent">
      <h3>{recent.length ? `Your last ${recent.length === 1 ? 'round' : `${recent.length} rounds`}` : 'Your progress'}</h3>
      {recent.length ? <Bars scores={averages(recent)} /> : <p className="soft">Finish a round and your scores will show here.</p>}
      {low && <p>{nameOf(low.key)} is your lowest. Work on that next.</p>}
      {recent.length > 0 && <div><button onClick={() => open('progress')}>See all progress</button></div>}
    </section>
  );
}

function Composer() {
  const topic = useApp((s) => s.topic);
  const target = useApp((s) => s.target);
  const level = useApp((s) => s.level);
  const phase = useApp((s) => s.phase);
  const note = useApp((s) => s.note);
  const noteIsError = useApp((s) => s.noteIsError);
  const input = useRef<HTMLInputElement>(null);
  const locked = isLocked(phase);
  useEffect(() => { input.current?.focus(); }, []);
  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); void generate(); }}>
      <div className="row">
        <label className="field grow">Your topic
          <input ref={input} id="topic" value={topic} maxLength={400} disabled={locked} placeholder="Our login service, or leave blank" onChange={(e) => useApp.setState({ topic: e.target.value })} />
        </label>
        <label className="field">Kind of practice
          <select id="target" value={target} disabled={locked} onChange={(e) => useApp.setState({ target: e.target.value as SubId })}>
            {CATEGORIES.map((c) => <optgroup key={c.id} label={c.name}>{c.subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
          </select>
        </label>
        <label className="field">Difficulty
          <select id="level" value={level} disabled={locked} onChange={(e) => { const v = Number(e.target.value); useApp.setState({ level: isLevel(v) ? v : 0 }); }}>
            <option value={0}>Any</option>
            {Object.entries(LEVELS).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="row">
        <button className="go" disabled={locked}>{phase === 'making' ? 'Generating…' : 'Generate'}</button>
        <button type="button" disabled={locked || !topic.trim()} onClick={useMyWords}>Use my words</button>
      </div>
      {note && <p className={noteIsError ? 'error' : 'soft'} role="status">{note}</p>}
    </form>
  );
}
