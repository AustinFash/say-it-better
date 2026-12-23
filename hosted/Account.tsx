import { useState } from 'react';
import { useApp } from '../src/lib/store';
import { Privacy } from './Privacy';
import { deleteAccount, signOut } from './supabase';

/** Sits under the settings: who is signed in, and how to leave. */
export function Account({ email }: { email: string }) {
  const unsaved = useApp((s) => [...Object.values(s.own), ...Object.values(s.rounds)].some((x) => x.unsaved));
  const [asking, setAsking] = useState<'' | 'leave' | 'delete'>('');
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const run = async (job: () => Promise<void>) => {
    setState('busy');
    try { await job(); } catch { setState('failed'); }
  };
  const busy = state === 'busy';
  return (
    <div className="account">
      <p>Signed in as {email}</p>
      {!asking && (
        <div className="row">
          <button disabled={busy} onClick={() => (unsaved ? setAsking('leave') : void run(signOut))}>Sign out</button>
          <button className="quiet" disabled={busy} onClick={() => setAsking('delete')}>Delete my account</button>
        </div>
      )}
      {asking === 'leave' && (
        <>
          <p>Some of your work has not reached your account yet. Signing out now loses it.</p>
          <div className="row">
            <button className="go" onClick={() => setAsking('')}>Stay signed in</button>
            <button disabled={busy} onClick={() => void run(signOut)}>Sign out anyway</button>
          </div>
        </>
      )}
      {asking === 'delete' && (
        <>
          <p>This deletes your rounds, scores, words, settings and challenges for good. There is no undo.</p>
          <div className="row">
            <button className="go" disabled={busy} onClick={() => setAsking('')}>Keep my account</button>
            <button disabled={busy} onClick={() => void run(deleteAccount)}>{busy ? 'Deleting…' : 'Delete everything'}</button>
          </div>
        </>
      )}
      {state === 'failed' && <p className="error" role="alert">That did not go through. Try again.</p>}
      <Privacy />
    </div>
  );
}
