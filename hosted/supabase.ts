import { createClient } from '@supabase/supabase-js';

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;

// PKCE brings the sign-in back as ?code=, which leaves #challenge addresses alone.
export const supabase = createClient(__SUPABASE_URL__, __SUPABASE_KEY__, { auth: { flowType: 'pkce' } });

export const signIn = () => supabase.auth.signInWithOAuth({
  provider: 'google',
  options: { redirectTo: location.origin, queryParams: { prompt: 'select_account' } },
});

/** Forgets what this browser saved, so the next person here starts clean. */
export function clearBrowserCopy(): void {
  for (const key of Object.keys(localStorage)) if (key.startsWith('sib-')) localStorage.removeItem(key);
}

export async function signOut(): Promise<void> {
  // Only this browser. Other devices stay signed in.
  await supabase.auth.signOut({ scope: 'local' });
  clearBrowserCopy();
  location.reload();
}

export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await signOut();
}
