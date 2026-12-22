import type { Challenge } from '../data/challenges';
import { finishFollowUp, MAX_REPLIES, sendReply } from '../lib/practice';
import { isLocked, setWork, useApp } from '../lib/store';
import type { FollowUp as Talk, Try } from '../lib/types';
import { MicButton } from './MicButton';

export function FollowUp({ challenge: c, t, talk }: { challenge: Challenge; t: Try; talk: Talk }) {
  const phase = useApp((s) => s.phase);
  const partial = useApp((s) => s.partial);
  const note = useApp((s) => s.note);
  const noteIsError = useApp((s) => s.noteIsError);
  const locked = isLocked(phase);
  const replies = talk.turns.filter((x) => x.who === 'you').length;
  const { review } = talk;
  return (
    <section className="panel follow" aria-label="Follow-up conversation">
      <h2>{review ? `You scored ${review.score} out of 10 on your replies` : 'Keep the conversation going'}</h2>
      {review && (
        <>
          <p>{review.strength}</p>
          <p><b>{review.fix}</b></p>
          {review.said && <div className="swap"><p><s>{review.said}</s></p><p><b>{review.better}</b></p></div>}
        </>
      )}
      <ol aria-live="polite">
        {talk.turns.map((turn, i) => <li key={i} className={turn.who}><small>{turn.who === 'you' ? 'You' : 'Them'}</small>{turn.text}</li>)}
      </ol>
      {!review && (
        <>
          <textarea id="reply" aria-label="Your reply" maxLength={8000} readOnly={locked} placeholder="Answer out loud, or type."
            value={`${talk.draft}${partial ? ` ${partial}` : ''}`.trimStart()} onChange={(e) => setWork(c.id, { follow: { ...talk, draft: e.target.value } })} />
          <div className="row">
            <MicButton hasWords={Boolean(talk.draft)} />
            <button disabled={locked || !talk.draft.trim()} onClick={() => void sendReply(c, t)}>{phase === 'replying' ? 'Waiting…' : 'Reply'}</button>
            {replies > 0 && <button className="quiet" disabled={locked} onClick={() => void finishFollowUp(c, t)}>Finish and review</button>}
            <span className="soft push">Reply {replies + 1} of {MAX_REPLIES}</span>
          </div>
          {note && <p className={noteIsError ? 'error' : 'soft'} role="status">{note}</p>}
        </>
      )}
    </section>
  );
}
