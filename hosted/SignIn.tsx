import { type ReactNode, useState } from 'react';
import { Privacy } from './Privacy';
import { signIn, signOut } from './supabase';

const Page = ({ children }: { children: ReactNode }) => (
  <>
    <header><h1 className="brand">Say it better</h1></header>
    <main className="signin">{children}</main>
  </>
);

export function SignIn({ failed }: { failed: boolean }) {
  const [state, setState] = useState<'idle' | 'going' | 'failed'>(failed ? 'failed' : 'idle');
  const go = async () => {
    setState('going');
    const { error } = await signIn();
    if (error) setState('failed');
  };
  return (
    <Page>
      <h2>Get better at saying what you mean</h2>
      <p>Pick a challenge, talk it through, and get a score with one thing to fix. Then go again.</p>
      <div><button className="go" disabled={state === 'going'} onClick={() => void go()}>{state === 'going' ? 'Opening Google…' : 'Sign in with Google'}</button></div>
      {state === 'failed' && <p className="error" role="alert">Sign-in did not go through. Try again.</p>}
      <p className="soft">You need an invite to use this.</p>
      <Privacy />
    </Page>
  );
}

export const NotInvited = ({ email }: { email: string }) => (
  <Page>
    <h2>You are not on the list yet</h2>
    <p>You are signed in as {email}. Ask whoever sent you here to invite that address, or use a different account.</p>
    <div className="row">
      <button className="go" onClick={() => location.reload()}>Check again</button>
      <button onClick={() => void signOut()}>Use a different account</button>
    </div>
  </Page>
);
