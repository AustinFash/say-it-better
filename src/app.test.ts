import { describe, expect, it } from 'vitest';
import { BASICS } from './data/challenges';
import { CATEGORIES, SUBS } from './data/categories';
import { parseFeedback, parseLanguage, parseReview } from './lib/parse';
import { pickToday, weakest, wordToBringBack } from './lib/progress';
import { readAllOwn, readRound, readSession, readSettings } from './lib/settings';
import { clock, countFillers, includesWords, usesWord, wordsPerMinute } from './lib/text';
import type { Round, Word } from './lib/types';

const scores = (n: unknown) => Object.fromEntries(['clarity', 'structure', 'specificity', 'concision'].map((k) => [k, { score: n }]));

describe('challenges', () => {
  it('keeps every id from version 1, since pins point at them', () => {
    const old = [['talk', 14], ['tech', 14], ['prompt', 10], ['agent', 12]] as const;
    for (const [track, n] of old) for (let i = 0; i < n; i++) expect(BASICS).toHaveProperty([`${track}-${i}`]);
  });
  it('has no repeated ids or text, and at least four per subcategory', () => {
    const all = Object.values(BASICS);
    expect(new Set(all.map((c) => c.text)).size).toBe(all.length);
    for (const s of Object.keys(SUBS)) expect(all.filter((c) => c.sub === s).length).toBeGreaterThanOrEqual(4);
    expect(CATEGORIES).toHaveLength(4);
  });
});

describe('saved data', () => {
  it('moves version 1 settings over', () => {
    const s = readSettings({ track: 'tech', last: { tech: 'tech-4' }, time: { talk: 60, tech: 300, prompt: 0, agent: 120 }, stars: ['agent-2', 5], accent: 'green' });
    expect(s).toMatchObject({ last: 'tech-4', stars: ['agent-2'], accent: 'green' });
    expect(s.time).toEqual({ explain: 300, nontech: 300, incidents: 300, better: 0, everyday: 0 });
    expect(readSettings(s)).toEqual(s);
  });
  it('falls back on junk', () => {
    expect(readSettings({ accent: 'constructor', tough: 9, time: { work: 7 }, last: 4 })).toEqual(readSettings(null));
  });
  it('moves version 1 challenges over', () => {
    expect(readAllOwn({ c1: { track: 'agent', text: 'Hi', un: true }, c2: { track: 'nope', text: 'x' } }))
      .toEqual({ c1: { sub: 'agents', text: 'Hi', scene: '', at: 0, unsaved: true } });
  });
  it('restores practice from version 1 and from now', () => {
    const v1 = readSession({ done: true, S: { id: 'tech-4', text: 'now', secs: 3, tries: [{ text: 'a', fb: {} }], work: { 'talk-1': { text: 'draft', tries: [] } } } });
    expect(v1?.view).toBe('tech-4');
    expect(v1?.work['tech-4']).toMatchObject({ text: 'now', done: true });
    expect(v1?.work['talk-1'].text).toBe('draft');
    expect(readSession({ work: { a: { text: 'x' } }, topic: 't', view: 'a' })).toMatchObject({ topic: 't', view: 'a' });
    expect(readSession(undefined)).toBeNull();
  });
});

describe('answers from Claude', () => {
  it('keeps scores in range and refuses broken ones', () => {
    const base = { fix: { title: 'Lead with it.' }, tighter: 'x' };
    const fb = parseFeedback({ ...base, scores: scores(14) });
    expect(fb.scores.clarity.score).toBe(10);
    expect(fb.fix.title).toBe('Lead with it');
    expect(() => parseFeedback({ ...base, scores: scores('high') })).toThrow();
    expect(() => parseFeedback(null)).toThrow();
  });
  it('drops suggestions about words nobody said', () => {
    const l = parseLanguage({ swaps: [{ from: 'A bunch', to: 'three' }, { from: 'never said', to: 'x' }], sentences: 'no' }, 'I did a bunch, of things');
    expect(l.swaps.map((s) => s.from)).toEqual(['A bunch']);
    expect(l.sentences).toEqual([]);
  });
});

describe('text', () => {
  it('counts and formats', () => {
    expect(countFillers('Um, so basically it was like, you know, fine')).toBe(4);
    expect(includesWords('The cat sat', 'at')).toBe(false);
    expect(wordsPerMinute('one two three', 5)).toBe(0);
    expect(clock(125)).toBe('2:05');
  });
});

const round = (over: Partial<Round> = {}): Round => ({
  challenge: 'talk-0', sub: 'people', text: 'x', at: 1, secs: 30, answer: 'a', fix: 'f',
  scores: { clarity: 5, structure: 5, specificity: 5, concision: 5 }, ...over,
});

describe('progress', () => {
  it('rates every challenge, with all three levels in every category', () => {
    for (const cat of CATEGORIES) {
      const levels = Object.values(BASICS).filter((c) => SUBS[c.sub].category === cat).map((c) => c.level);
      expect(new Set(levels)).toEqual(new Set([1, 2, 3]));
    }
  });
  it('starts easy, then turns to what has not been practiced', () => {
    const first = pickToday([], '2026-1-1');
    expect(first.challenge.level).toBe(1);
    expect(pickToday([], '2026-1-1')).toEqual(first);
    const next = pickToday([round()], '2026-1-1');
    expect(SUBS[next.challenge.sub].category.id).not.toBe('conversation');
    expect(next.reason).toContain('not practiced');
  });
  it('gets harder as scores rise, and never repeats while there is something new', () => {
    const strong = round({ scores: { clarity: 9, structure: 9, specificity: 9, concision: 9 } });
    expect(pickToday([strong], '2026-1-1').challenge.level).toBe(3);
    const tried = Object.values(BASICS).slice(0, 80).map((c) => round({ challenge: c.id, sub: c.sub }));
    for (let skip = 0; skip < 4; skip++) expect(pickToday(tried, 'd', skip).challenge).toBeDefined();
  });
  it('names a weakest score only when there is one', () => {
    expect(weakest([round(), round(), round()])).toBeNull();
    const low = round({ scores: { clarity: 6, structure: 6, specificity: 3, concision: 6 } });
    expect(weakest([low, low])).toBeNull();
    expect(weakest([low, low, low])).toEqual({ key: 'specificity', score: 3 });
  });
  it('brings back unlearned words from the same category only', () => {
    const w = (word: string, sub: Word['sub'], uses: number, at: number): Word => ({ word, sub, uses, at, meaning: 'm', say: '', example: '' });
    const bank = [w('learned', 'explain', 3, 1), w('other', 'work', 0, 1), w('newer', 'nontech', 0, 5), w('older', 'explain', 0, 2)];
    expect(wordToBringBack(bank, 'incidents')?.word).toBe('older');
    expect(wordToBringBack(bank, 'agents')).toBeNull();
    expect(usesWord('It retries idempotently', 'idempotent')).toBe(true);
    expect(usesWord('a cattle farm', 'cat')).toBe(false);
  });
  it('reads history back and refuses broken rows', () => {
    const r = round({ level: 2, followUp: { score: 6, fix: 'x' } });
    expect(readRound(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(readRound({ ...r, scores: { clarity: 1 } })).toBeNull();
  });
  it('quotes a reply only if it was said', () => {
    expect(parseReview({ score: 12, fix: 'f', said: 'not mine', better: 'b' }, 'my words')).toMatchObject({ score: 10, said: '', better: '' });
  });
});
