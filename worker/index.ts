/**
 * The backend. It does one job: check that the person may ask, then pass the question to Claude.
 * The API key lives here and never reaches the browser.
 */
import Anthropic from '@anthropic-ai/sdk';

export interface Env {
  SUPABASE_URL: string;
  /** The publishable key. It is safe to share: the database rules decide who sees what. */
  SUPABASE_KEY: string;
  CLAUDE_MODEL: string;
  /** Secret. Set it with `npx wrangler secret put ANTHROPIC_API_KEY`. */
  ANTHROPIC_API_KEY: string;
  /** Only for tests, to stand in for the real API. */
  ANTHROPIC_BASE_URL?: string;
}

const MAX_PROMPT = 100_000;
const MAX_ANSWER_TOKENS = 8_000;

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const refuse = (status: number, code: string) => reply(status, { code });

/** Asks the database to check the sign-in and the invite, and count this request. */
async function takeTurn(env: Env, auth: string): Promise<string> {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/take_turn`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_KEY, authorization: auth, 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) return 'signed_out';
  if (!res.ok) throw new Error(`take_turn answered ${res.status}`);
  return String(await res.json());
}

async function ask(request: Request, env: Env): Promise<Response> {
  const auth = request.headers.get('authorization') ?? '';
  if (!/^Bearer \S+$/.test(auth)) return refuse(401, 'signed_out');

  const body = (await request.json().catch(() => null)) as { prompt?: unknown } | null;
  const prompt = body?.prompt;
  if (typeof prompt !== 'string' || !prompt.trim()) return refuse(400, 'bad_request');
  if (prompt.length > MAX_PROMPT) return refuse(413, 'too_long');

  let turn: string;
  try {
    turn = await takeTurn(env, auth);
  } catch (e) {
    console.error('Could not check the request.', e instanceof Error ? e.message : '');
    return refuse(503, 'unreachable');
  }
  if (turn === 'signed_out') return refuse(401, turn);
  if (turn === 'not_invited') return refuse(403, turn);
  if (turn === 'daily_limit' || turn === 'everyone_limit') return refuse(429, turn);
  // Anything unexpected is a no.
  if (turn !== 'ok') return refuse(503, 'unreachable');

  const claude = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1, timeout: 90_000 });
  try {
    const message = await claude.beta.messages.create({
      model: env.CLAUDE_MODEL,
      max_tokens: MAX_ANSWER_TOKENS,
      output_config: { effort: 'medium' },
      // If a safety check declines by mistake, another model answers instead.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content: prompt }],
    });
    const text = message.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
    if (message.stop_reason !== 'end_turn' || !text) {
      console.error('Unusable answer.', message.stop_reason);
      return refuse(502, 'no_answer');
    }
    return reply(200, { text });
  } catch (e) {
    // Log what went wrong, never what the person said.
    if (e instanceof Anthropic.RateLimitError) { console.error('Claude rate limit.'); return refuse(429, 'rate_limited'); }
    if (e instanceof Anthropic.AuthenticationError) console.error('Claude refused the API key.');
    else if (e instanceof Anthropic.APIError) console.error('Claude API error.', e.status, e.type);
    else console.error('Could not ask Claude.', e instanceof Error ? e.name : '');
    return refuse(502, 'no_answer');
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname !== '/api/ask') return refuse(404, 'not_found');
    if (request.method !== 'POST') return refuse(405, 'bad_request');
    return ask(request, env);
  },
};
