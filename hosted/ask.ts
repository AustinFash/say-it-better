import type { Sample } from '../src/lib/claude';

const problem = (code: string) => Object.assign(new Error(code), { code });

/** Claude is asked for JSON only, but may wrap it in a code fence or a stray sentence. */
export function readJson(text: string): unknown {
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from < 0 || to < from) throw problem('no_answer');
  return JSON.parse(text.slice(from, to + 1));
}

/** Claude, by way of our own backend. */
export function askClaude(token: () => Promise<string | undefined>): Sample {
  const ask = async (prompt: string): Promise<{ text: string }> => {
    const t = await token();
    if (!t) throw problem('signed_out');
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify({ prompt }),
    });
    const body = (await res.json().catch(() => null)) as { text?: string; code?: string } | null;
    if (!res.ok || typeof body?.text !== 'string') throw problem(body?.code ?? 'no_answer');
    return { text: body.text };
  };
  return Object.assign((prompt: string) => ask(prompt), {
    json: async (prompt: string) => readJson((await ask(prompt)).text),
  });
}
