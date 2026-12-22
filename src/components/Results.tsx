import type { Challenge } from '../data/challenges';
import { SUBS } from '../data/categories';
import { coachLanguage, openNeighbor, runPrompt, runsPrompt, tryAgain } from '../lib/practice';
import { useApp } from '../lib/store';
import { countFillers, includesWords, stripMarkdown, wordsPerMinute } from '../lib/text';
import { SCORE_KEYS, type Try } from '../lib/types';

const total = (t: Try) => SCORE_KEYS.reduce((n, k) => n + t.fb.scores[k].score, 0);

interface Props { challenge: Challenge; current: Try; previous?: Try }

export function Results({ challenge, current: t, previous: p }: Props) {
  const { fb } = t;
  const fillers = countFillers(t.text);
  const pace = wordsPerMinute(t.text, t.secs);
  const word = p?.lang?.word?.word;
  return (
    <>
      <section className="panel">
        <h2>{p && `${total(p)} → `}{total(t)} out of 40</h2>
        {p && fb.change && <p>{fb.change}</p>}
        <p>{fb.strength}</p>
        {word && includesWords(t.text, word) && <p><b>You worked in “{word}.”</b></p>}
        <div>
          {SCORE_KEYS.map((k) => {
            const s = fb.scores[k];
            return (
              <div className="score" key={k}>
                <b>{k[0].toUpperCase() + k.slice(1)}</b>
                <div className="bar"><i style={{ width: `${s.score * 10}%` }} /></div>
                <b>{p && `${p.fb.scores[k].score} → `}{s.score}</b>
                <p>{includesWords(t.text, s.quote) && <><q>{s.quote}</q> </>}{s.note}</p>
              </div>
            );
          })}
        </div>
        <p className="soft">{fillers} possible filler {fillers === 1 ? 'word' : 'words'}{pace > 0 && `, about ${pace} words a minute`}. Speech-to-text often drops “um” and “uh.”</p>
      </section>
      <section className="panel fix"><h2>{fb.fix.title}</h2><p>{fb.fix.why}</p><p><b>{fb.fix.how}</b></p></section>
      <div className="row">
        <button className="go" onClick={tryAgain}>Try it again</button>
        <button onClick={() => openNeighbor('next')}>Next challenge</button>
      </div>
      <section className="panel">
        <details><summary>See a tighter version</summary><p>{fb.tighter}</p></details>
        <p className="soft">Try again before you look. Finding the words yourself is the practice.</p>
      </section>
      <LanguageCoach challenge={challenge} t={t} />
      {runsPrompt(challenge.sub) && (
        <div className="two">
          {p && <Output challenge={challenge} t={p} label="your last try" />}
          <Output challenge={challenge} t={t} label={p ? 'this try' : 'it'} />
        </div>
      )}
    </>
  );
}

function LanguageCoach({ challenge, t }: { challenge: Challenge; t: Try }) {
  const busy = useApp((s) => s.busy[`${t.id}:lang`]);
  if (!t.lang) {
    return busy
      ? <section className="panel"><p>Finding better words and sentences…</p></section>
      : <section className="panel"><p>Word and sentence ideas did not load.</p><div><button onClick={() => void coachLanguage(challenge, t)}>Get them</button></div></section>;
  }
  const { swaps, sentences, word, phrase } = t.lang;
  return (
    <>
      <div className="two">
        <section className="panel"><h3>Words to swap</h3>
          <div>{swaps.length ? swaps.map((x, i) => <Swap key={i} before={x.from} after={x.to} why={x.why} />) : <p>No swaps this time.</p>}</div>
        </section>
        <section className="panel"><h3>Stronger sentences</h3>
          <div>{sentences.length ? sentences.map((x, i) => <Swap key={i} before={x.before} after={x.after} why={x.why} />) : <p>No rewrites this time.</p>}</div>
        </section>
      </div>
      <div className="two">
        {word && <section className="panel learn"><h3>A word to try</h3><h2>{word.word}</h2><p className="soft">{word.say}</p><p>{word.meaning}</p>{word.example && <p><q>{word.example}</q></p>}</section>}
        {phrase && <section className="panel learn"><h3>A phrase to keep</h3><h2>{phrase.text}</h2><p>{phrase.when}</p></section>}
      </div>
    </>
  );
}

const Swap = ({ before, after, why }: { before: string; after: string; why?: string }) => (
  <div className="swap"><p><s>{before}</s></p><p><b>{after}</b></p><p className="soft">{why}</p></div>
);

function Output({ challenge, t, label }: { challenge: Challenge; t: Try; label: string }) {
  const busy = useApp((s) => s.busy[`${t.id}:out`]);
  const agent = SUBS[challenge.sub].kind === 'agent';
  return (
    <section className="panel">
      <h3>{agent ? 'How an agent would take' : 'What the AI made of'} {label}</h3>
      {t.out ? <div className="out" tabIndex={0}>{stripMarkdown(t.out)}</div>
        : busy ? <p>Running it…</p>
          : <><p>This one did not run.</p><div><button onClick={() => void runPrompt(challenge, t)}>Run it</button></div></>}
    </section>
  );
}
