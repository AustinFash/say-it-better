import { describe, expect, it, vi } from 'vitest';
import { readJson } from './ask';
import { place } from './db';
import { browserMic, type Engine } from './mic';

let engine: Engine;
class Fake {
  starts = 0;
  constructor() { engine = this as unknown as Engine; }
  start() { this.starts += 1; queueMicrotask(() => engine.onstart?.()); }
  stop() { queueMicrotask(() => { hear(['last words', true]); engine.onend?.(); }); }
}
const hear = (...said: [string, boolean][]) =>
  engine.onresult?.({ resultIndex: 0, results: said.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } })) });

function listen(agent = 'Mac') {
  const mic = browserMic(Fake as unknown as new () => Engine, agent, 'en-US')!;
  const log: string[] = [];
  mic.onFinal(({ text }) => log.push(text));
  mic.onState(({ state }) => log.push(`(${state})`));
  return { mic, log };
}

describe('the browser mic', () => {
  it('keeps listening through a silence, and waits for the last words', async () => {
    vi.useFakeTimers();
    const { mic, log } = listen();
    await mic.start();
    hear(['first part', true], ['half a', false]);
    engine.onend?.();
    await vi.advanceTimersByTimeAsync(150);
    expect((engine as unknown as Fake).starts).toBe(2);
    await mic.stop();
    expect(log).toEqual(['(listening)', 'first part', 'half a', '(listening)', 'last words', '(idle)']);
    vi.useRealTimers();
  });
  it('says when the mic is blocked, and does not try again', async () => {
    const { mic } = listen();
    const started = mic.start();
    engine.onerror?.({ error: 'not-allowed' });
    engine.onend?.();
    await expect(started).rejects.toMatchObject({ code: 'not_granted' });
    expect((engine as unknown as Fake).starts).toBe(1);
  });
  it('uses short sessions on Android, and none where speech is missing', () => {
    listen('Android 16');
    expect(engine.continuous).toBe(false);
    listen();
    expect(engine.continuous).toBe(true);
    vi.stubGlobal('window', {});
    expect(browserMic(undefined, 'x', 'en')).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('the connection', () => {
  it('finds JSON inside a fence or a sentence', () => {
    expect(readJson('```json\n{"a":{"b":1}}\n```')).toEqual({ a: { b: 1 } });
    expect(() => readJson('Sorry, no.')).toThrow();
  });
  it('maps paths to lists', () => {
    expect(place('data/users/u/settings')).toEqual({ list: 'main', id: 'settings' });
    expect(place('data/users/u')).toEqual({ list: 'main', id: undefined });
    expect(place('data/users/u/lists/rounds/t1')).toEqual({ list: 'rounds', id: 't1' });
  });
});
