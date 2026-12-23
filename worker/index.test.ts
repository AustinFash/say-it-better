import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from './index';

const env: Env = { SUPABASE_URL: 'https://db.test', SUPABASE_KEY: 'public', CLAUDE_MODEL: 'claude-sonnet-5-6', ANTHROPIC_API_KEY: 'test-key' };
const message = (over = {}) => ({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"a":1}' }], stop_reason: 'end_turn', usage: {}, ...over });

function stub(turn: Response | Error, claude: () => Response = () => Response.json(message())) {
  const calls: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push({ url, headers: new Headers(init?.headers), body: JSON.parse(String(init?.body ?? '{}')) });
    if (url.startsWith('https://db.test')) { if (turn instanceof Error) throw turn; return turn; }
    return claude();
  });
  return calls;
}
const ask = (body: unknown = { prompt: 'Grade this' }, auth = 'Bearer person') =>
  worker.fetch(new Request('https://app.test/api/ask', { method: 'POST', headers: auth ? { authorization: auth } : {}, body: JSON.stringify(body) }), env);

afterEach(() => vi.unstubAllGlobals());
vi.spyOn(console, 'error').mockImplementation(() => {});

describe('the backend', () => {
  it('asks Claude and returns only the text', async () => {
    const calls = stub(Response.json('ok'));
    const res = await ask();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: '{"a":1}' });
    expect(calls[0].headers.get('authorization')).toBe('Bearer person');
    expect(calls[1].body).toMatchObject({ model: 'claude-sonnet-5-6', messages: [{ role: 'user', content: 'Grade this' }] });
    expect(calls[1].headers.get('authorization')).toBe('Bearer test-key');
  });
  it('never reaches Claude unless the database says ok', async () => {
    const cases: [Response | Error, number, string][] = [
      [Response.json('not_invited'), 403, 'not_invited'], [Response.json('daily_limit'), 429, 'daily_limit'],
      [Response.json('everyone_limit'), 429, 'everyone_limit'], [Response.json({}, { status: 401 }), 401, 'signed_out'],
      [Response.json({}, { status: 500 }), 503, 'unreachable'], [new Error('offline'), 503, 'unreachable'], [Response.json(null), 503, 'unreachable'],
    ];
    for (const [turn, status, code] of cases) {
      const calls = stub(turn);
      const res = await ask();
      expect([res.status, await res.json()]).toEqual([status, { code }]);
      expect(calls).toHaveLength(1);
    }
  });
  it('turns away bad requests before counting them', async () => {
    const calls = stub(Response.json('ok'));
    expect((await ask(undefined, '')).status).toBe(401);
    expect((await ask({})).status).toBe(400);
    expect((await ask({ prompt: 'x'.repeat(100_001) })).status).toBe(413);
    expect((await worker.fetch(new Request('https://app.test/api/ask'), env)).status).toBe(405);
    expect((await worker.fetch(new Request('https://app.test/api/other'), env)).status).toBe(404);
    expect(calls).toHaveLength(0);
  });
  it('does not pass on refusals, cut-off answers or error details', async () => {
    stub(Response.json('ok'), () => Response.json(message({ stop_reason: 'max_tokens' })));
    expect(await (await ask()).json()).toEqual({ code: 'no_answer' });
    stub(Response.json('ok'), () => Response.json(message({ stop_reason: 'refusal', content: [] })));
    expect(await (await ask()).json()).toEqual({ code: 'no_answer' });
    stub(Response.json('ok'), () => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'bad key' } }, { status: 401 }));
    const res = await ask();
    expect([res.status, await res.json()]).toEqual([502, { code: 'no_answer' }]);
  });
});
