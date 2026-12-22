import { useState } from 'react';
import { CATEGORIES, type SubId } from '../data/categories';
import type { Challenge } from '../data/challenges';
import { generate, open, useMyWords } from '../lib/practice';
import { allChallenges, find, isLocked, useApp } from '../lib/store';
import { ChallengeRow } from './ChallengeRow';

const SHOWN = 4;

export function Home() {
  const own = useApp((s) => s.own);
  const stars = useApp((s) => s.settings.stars);
  const last = useApp((s) => s.settings.last);
  const [search, setSearch] = useState('');
  const all = allChallenges(own);
  const pinned = stars.map((id) => find(id, own)).filter((c): c is Challenge => c !== null);
  const resume = find(last, own);
  const query = search.trim().toLowerCase();
  const found = query ? all.filter((c) => `${c.text} ${c.scene}`.toLowerCase().includes(query)) : [];

  return (
    <main className="home">
      <Composer />
      <div className="finder">
        <input id="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search all challenges" aria-label="Search all challenges" />
        {resume && <button onClick={() => open(resume.id)}>Continue: {resume.text}</button>}
      </div>
      {query ? (
        <section aria-live="polite">
          <h2>{found.length} {found.length === 1 ? 'match' : 'matches'}</h2>
          <ul className="grid">{found.map((c) => <ChallengeRow key={c.id} challenge={c} showPlace />)}</ul>
        </section>
      ) : (
        <>
          {pinned.length > 0 && (
            <section>
              <h2>Pinned</h2>
              <ul className="grid">{pinned.map((c) => <ChallengeRow key={c.id} challenge={c} showPlace />)}</ul>
            </section>
          )}
          {CATEGORIES.map((cat) => (
            <section key={cat.id} className="category">
              <div><h2>{cat.name}</h2><p className="soft">{cat.about}</p></div>
              <div className="subs">
                {cat.subs.map((sub) => <SubList key={sub.id} name={sub.name} list={all.filter((c) => c.sub === sub.id)} />)}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}

function SubList({ name, list }: { name: string; list: Challenge[] }) {
  const [more, setMore] = useState(false);
  return (
    <div className="sub">
      <h3>{name}</h3>
      <ul>{(more ? list : list.slice(0, SHOWN)).map((c) => <ChallengeRow key={c.id} challenge={c} />)}</ul>
      {list.length > SHOWN && <button className="quiet" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${list.length}`}</button>}
    </div>
  );
}

function Composer() {
  const topic = useApp((s) => s.topic);
  const target = useApp((s) => s.target);
  const phase = useApp((s) => s.phase);
  const note = useApp((s) => s.note);
  const noteIsError = useApp((s) => s.noteIsError);
  const locked = isLocked(phase);
  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); void generate(); }}>
      <h2>What do you want to get better at saying?</h2>
      <div className="row">
        <label className="field grow">Your topic
          <input id="topic" value={topic} maxLength={400} disabled={locked} placeholder="Our login service, or leave blank for a surprise" onChange={(e) => useApp.setState({ topic: e.target.value })} />
        </label>
        <label className="field">Kind of practice
          <select id="target" value={target} disabled={locked} onChange={(e) => useApp.setState({ target: e.target.value as SubId })}>
            {CATEGORIES.map((c) => <optgroup key={c.id} label={c.name}>{c.subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
          </select>
        </label>
        <button className="go" disabled={locked}>{phase === 'making' ? 'Generating…' : 'Generate'}</button>
        <button type="button" disabled={locked || !topic.trim()} onClick={useMyWords}>Use my words</button>
      </div>
      {note && <p className={noteIsError ? 'error' : 'soft'} role="status">{note}</p>}
    </form>
  );
}
