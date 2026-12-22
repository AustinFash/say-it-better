/** A pretend Claude, mic and account for local development. Never part of the build. */
import type { Db, Dictation, Sample, Snapshot } from '../lib/claude';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function install(): void {
  const docs: Record<string, unknown> = JSON.parse(sessionStorage.getItem('mock-docs') ?? '{}');
  let listener: ((s: Snapshot) => void) | undefined;
  const emit = () => {
    sessionStorage.setItem('mock-docs', JSON.stringify(docs));
    listener?.({ metadata: { fromCache: false }, docs: Object.entries(docs).map(([id, v]) => ({ id, data: () => v })) });
  };
  const db: Db = {
    doc: (path) => {
      const id = path.split('/').pop()!;
      return {
        set: async (v) => { docs[id] = v; setTimeout(emit, 5); },
        delete: async () => { delete docs[id]; setTimeout(emit, 5); },
      };
    },
    collection: () => ({ onSnapshot: (next) => { listener = next; setTimeout(emit, 150); } }),
  };

  let onPartial = (_: { text: string }) => {};
  let onFinal = (_: { text: string }) => {};
  let onState = (_: { state: string }) => {};
  const dictation: Dictation = {
    start: async () => { setTimeout(() => onState({ state: 'listening' }), 20); setTimeout(() => onPartial({ text: 'So basically it does' }), 300); },
    stop: async () => { onFinal({ text: 'So basically it does a bunch of stuff with orders and then it saves them.' }); onState({ state: 'idle' }); },
    onPartial: (cb) => { onPartial = cb; }, onFinal: (cb) => { onFinal = cb; }, onState: (cb) => { onState = cb; },
  };

  let round = 0;
  const score = (n: number) => ({ score: n, quote: 'a bunch of stuff', note: 'This could mean anything.' });
  const sample = (async () => { await wait(80); return { text: 'What I would do\nLook at how orders are saved.' }; }) as unknown as Sample;
  sample.json = async (prompt) => {
    await wait(80);
    if (prompt.startsWith('Write one speaking')) return { challenge: 'Explain retries to a designer.', scene: 'They keep seeing spinners.' };
    if (prompt.startsWith('You are a language coach')) {
      return {
        swaps: [{ from: 'a bunch of stuff', to: 'three checks', why: 'A number is clearer.' }],
        sentences: [{ before: 'So basically it does a bunch of stuff with orders', after: 'It checks each order, charges it and saves it.', why: 'It names the work.' }],
        word: { word: 'idempotent', say: 'id-em-POH-tent', meaning: 'Safe to run twice with the same result.', example: 'Saving an order is idempotent.' },
        phrase: { text: 'The short version is', when: 'Use it to lead with your point.' },
      };
    }
    round += 1;
    return {
      scores: { clarity: score(4 + round), structure: score(5), specificity: score(3 + round), concision: score(6) },
      strength: 'You kept it in order.', fix: { title: 'Name the actual steps', why: 'The listener cannot picture it yet.', how: 'Say the three steps by name.' },
      tighter: 'It checks each order, charges it and saves it.', change: 'You were more specific this time.',
    };
  };

  const parts: Record<string, unknown> = { db, dictation, sample, user: { id: async () => 'dev' } };
  window.claude = { use: async (name) => parts[name] ?? null };
}
