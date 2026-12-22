/** Starts the hosted version: sign in first, then hand the app its storage, its mic and Claude. */
import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles.css';
import { askClaude } from './ask';
import { accountDb } from './db';
import { browserMic } from './mic';
import { NotInvited, SignIn } from './SignIn';
import { clearBrowserCopy, supabase } from './supabase';

const root = createRoot(document.getElementById('root')!);
const show = (page: ReactNode) => root.render(<StrictMode>{page}</StrictMode>);

async function main() {
  const query = new URLSearchParams(location.search);
  const cameBack = query.has('code') || query.has('error');
  const { data: { session } } = await supabase.auth.getSession();
  if (cameBack) history.replaceState(null, '', location.pathname + location.hash);
  if (!session) { show(<SignIn failed={cameBack} />); return; }

  const { user } = session;
  const email = user.email ?? 'an account with no email';
  // This browser's copy belongs to one person. The app reads it as it loads, so check before loading it.
  if (localStorage.getItem('sib-owner') !== user.id) {
    clearBrowserCopy();
    localStorage.setItem('sib-owner', user.id);
  }
  supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') location.reload(); });

  const { data: invited } = await supabase.rpc('is_invited');
  // Only a clear no keeps someone out here. The database makes the real check on every request.
  if (invited === false) { show(<NotInvited email={email} />); return; }

  const parts: Record<string, unknown> = {
    db: accountDb(supabase, user.id),
    sample: askClaude(async () => (await supabase.auth.getSession()).data.session?.access_token),
    dictation: browserMic(),
    user: { id: async () => user.id },
  };
  window.claude = { use: async (name) => parts[name] ?? null };

  const [{ App }, { Account }, { start }] = await Promise.all([import('../src/App'), import('./Account'), import('../src/lib/practice')]);
  start();
  show(<App account={<Account email={email} />} />);
}

main().catch(() => show(
  <main className="signin"><h2>This did not load</h2><p>Check your connection, then try again.</p><div><button className="go" onClick={() => location.reload()}>Try again</button></div></main>,
));
