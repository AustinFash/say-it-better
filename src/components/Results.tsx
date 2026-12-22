import type { ReactNode } from 'react';
import type { Challenge } from '../data/challenges';
import { SUBS } from '../data/categories';
import { coachLanguage, isFollowing, openNeighbor, runPrompt, runsPrompt, startFollowUp, tryAgain } from '../lib/practice';
import { total } from '../lib/progress';
import { isLocked, useApp } from '../lib/store';
import { countFillers, includesWords, stripMarkdown, wordsPerMinute } from '../lib/text';
import { SCORE_KEYS, type ScoreKey, type Try, type Work } from '../lib/types';
import { Bars, nameOf } from './Bars';
import { FollowUp } from './FollowUp';

const scoresOf = (t: Try) => Object.fromEntries(SCORE_KEYS.map((k) => [k, t.fb.scores[k].score])) as Record<ScoreKey, number>;

interface Props { challenge: Challenge; work: Work; current: Try; previous?: Try }

/** The score, the one fix and what to do next. Everything else is folded away. */
export function Results({ challenge, work, current: t, previous: p }: Props) {
  const locked = useApp((s) => isLocked(s.phase));
  const waiting = useApp((s) => s.phase === 'replying');
  const note = useApp((s) => s.note);
  const noteIsError = useApp((s) => s.noteIsError);
  const { fb } = t;
  const fillers = countFillers(t.text);
  const pace = wordsPerMinute(t.text, t.secs);
  const dims = isFollowing(work) ? 'dims' : undefined;
  return (
    <>
      <section className={`panel headline ${dims ?? ''}`}>
        <div>
          <h2>{p && `${total(scoresOf(p))} → `}{total(scoresOf(t))} out of 40</h2>
          <p>{(p && fb.change) || fb.strength}</p>
          {t.used?.length ? <p><b>You used {t.used.map((w) => `“${w}”`).join(' and ')}.</b></p> : null}
        </div>
        <Bars scores={scoresOf(t)} before={p && scoresOf(p)} />
      </section>
      <section className={`panel fix ${dims ?? ''}`}><h2>{fb.fix.title}</h2><p>{fb.fix.how}</p></section>
      <div className={`row ${dims ?? ''}`}>
        <button className="go" disabled={locked} onClick={tryAgain}>Try it again</button>
        {!work.follow && <button disabled={locked} onClick={() => void startFollowUp(challenge, t)}>{waiting ? 'Waiting…' : 'Take a follow-up question'}</button>}
        <button className="quiet" disabled={locked} onClick={() => openNeighbor('next')}>Next challenge</button>
      </div>
      {!work.follow && note && <p className={noteIsError ? 'error' : 'soft'} role="status">{note}</p>}
      {work.follow && <FollowUp challenge={challenge} t={t} talk={work.follow} />}

      <div className={`more ${dims ?? ''}`}>
        <Fold title="Why you got these scores">
          {SCORE_KEYS.map((k) => <p key={k}><b>{nameOf(k)}, {fb.scores[k].score}.</b> {includesWords(t.text, fb.scores[k].quote) && <><q>{fb.scores[k].quote}</q> </>}{fb.scores[k].note}</p>)}
          <p>{fb.fix.why}</p>
          <p className="soft">{fillers} possible filler {fillers === 1 ? 'word' : 'words'}{pace > 0 && `, about ${pace} words a minute`}. Speech-to-text often drops “um” and “uh.”</p>
        </Fold>
        <Language challenge={challenge} t={t} />
        {runsPrompt(challenge.sub) && (
          <Fold title={SUBS[challenge.sub].kind === 'agent' ? 'How an agent would take it' : 'What the AI made of it'}>
            <div className="two">
              {p && <Output challenge={challenge} t={p} title="Last try" />}
              <Output challenge={challenge} t={t} title={p ? 'This try' : undefined} />
            </div>
          </Fold>
        )}
        <Fold title="A tighter version">
          <p className="soft">Try again before you lean on this. Finding the words yourself is the practice.</p>
          <p>{fb.tighter}</p>
        </Fold>
      </div>
    </>
  );
}

const Fold = ({ title, children }: { title: string; children: ReactNode }) => (
  <details><summary>{title}</summary><div className="fold-body">{children}</div></details>
);

function Language({ challenge, t }: { challenge: Challenge; t: Try }) {
  const busy = useApp((s) => s.busy[`${t.id}:lang`]);
  const missing = busy ? <p>Finding better words and sentences…</p>
    : <><p>These ideas did not load.</p><div><button onClick={() => void coachLanguage(challenge, t)}>Get them</button></div></>;
  const l = t.lang;
  return (
    <>
      <Fold title={l ? `Better words and sentences (${l.swaps.length + l.sentences.length})` : 'Better words and sentences'}>
        {!l ? missing : (
          <div className="two">
            <div><h3>Words to swap</h3>{l.swaps.length ? l.swaps.map((x, i) => <Swap key={i} before={x.from} after={x.to} why={x.why} />) : <p>No swaps this time.</p>}</div>
            <div><h3>Stronger sentences</h3>{l.sentences.length ? l.sentences.map((x, i) => <Swap key={i} before={x.before} after={x.after} why={x.why} />) : <p>No rewrites this time.</p>}</div>
          </div>
        )}
      </Fold>
      <Fold title={l?.word ? `A word to learn: ${l.word.word}` : 'A word and a phrase to learn'}>
        {!l ? missing : (
          <div className="two learn">
            {l.word && <div><h2>{l.word.word}</h2><p className="soft">{l.word.say}</p><p>{l.word.meaning}</p>{l.word.example && <p><q>{l.word.example}</q></p>}</div>}
            {l.phrase && <div><h2>{l.phrase.text}</h2><p>{l.phrase.when}</p></div>}
            {!l.word && !l.phrase && <p>Nothing new this time.</p>}
          </div>
        )}
      </Fold>
    </>
  );
}

const Swap = ({ before, after, why }: { before: string; after: string; why?: string }) => (
  <div className="swap"><p><s>{before}</s></p><p><b>{after}</b></p><p className="soft">{why}</p></div>
);

function Output({ challenge, t, title }: { challenge: Challenge; t: Try; title?: string }) {
  const busy = useApp((s) => s.busy[`${t.id}:out`]);
  return (
    <div>
      {title && <h3>{title}</h3>}
      {t.out ? <div className="out" tabIndex={0}>{stripMarkdown(t.out)}</div>
        : busy ? <p>Running it…</p>
          : <><p>This one did not run.</p><div><button onClick={() => void runPrompt(challenge, t)}>Run it</button></div></>}
    </div>
  );
}
