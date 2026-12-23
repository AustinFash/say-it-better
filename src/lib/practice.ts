/** Everything that happens on a challenge: opening it, talking, grading, coaching. */
import { SUBS, type SubId } from '../data/categories';
import { type Challenge, isLevel } from '../data/challenges';
import { codeOf, type Sample, use } from './claude';
import { parseFeedback, parseLanguage, parsePatterns, parseReply, parseReview } from './parse';
import { newestFirst } from './progress';
import { agentPrompt, challengePrompt, gradePrompt, languagePrompt, patternsPrompt, replyPrompt, reviewPrompt } from './prompts';
import { newId, readSession } from './settings';
import { challengesIn, find, get, isLocked, say, set, setWork, timeFor, workOn } from './store';
import { addOwn, changeSettings, connectAccount, saveRound } from './sync';
import { countWords, usesWord } from './text';
import { SCORE_KEYS, type Round, type Try, type Work } from './types';

const NO_MIC = 'The mic is not available in this window. Open the page in Chrome, or click in the box and use your computer’s dictation.';

/* Opening. The address bar's #name is the open challenge, so Back and bookmarks work. */

/** Pages that are not a challenge. claude.ai keeps #settings for itself, so ours is #preferences. */
const isPage = (name: string): boolean => name === 'progress' || name === 'preferences';

export function open(id: string): void {
  if (isLocked(get().phase)) return;
  if (location.hash.slice(1) === id) followHash();
  else location.hash = id || 'home';
}
export const goHome = (): void => open('');

export function followHash(): void {
  const { phase, view } = get();
  if (phase === 'recording') void stopTalking();
  else if (isLocked(phase)) { history.replaceState(null, '', `#${view || 'home'}`); return; }
  const name = location.hash.slice(1);
  const c = find(name);
  const id = c || isPage(name) ? name : '';
  if (id === view) return;
  set({ view: id, partial: '', note: '', noteIsError: false });
  if (c) {
    set({ target: c.sub });
    if (get().mic === null && !workOn(id).text) say(NO_MIC);
    if (get().settings.last !== id) changeSettings((s) => ({ ...s, last: id }));
  }
  scrollTo(0, 0);
}

export function openNeighbor(step: 'next' | 'random'): void {
  const c = find(get().view);
  if (!c) return;
  const list = challengesIn(c.sub, get().own);
  const others = list.filter((x) => x.id !== c.id);
  if (!others.length) return;
  open(step === 'next' ? list[(list.findIndex((x) => x.id === c.id) + 1) % list.length].id
    : others[Math.floor(Math.random() * others.length)].id);
}

/* Talking */

let timer: ReturnType<typeof setInterval> | undefined;
let talkingOn = '';
let stopping = false;

const limitFor = (id: string): number => {
  const c = find(id);
  return (c && timeFor(c.sub, get().settings)) || Infinity;
};

/** True while a follow-up conversation is going on. */
export const isFollowing = (w: Work): boolean => Boolean(w.done && w.follow && !w.follow.review);

function startClock(): void {
  const id = talkingOn;
  const began = performance.now() - workOn(id).secs * 1000;
  clearInterval(timer);
  timer = setInterval(() => {
    const secs = Math.min(limitFor(id), (performance.now() - began) / 1000);
    setWork(id, { secs });
    if (secs >= limitFor(id)) void stopTalking();
  }, 200);
}

function append(id: string, words: string): void {
  const w = workOn(id);
  if (isFollowing(w) && w.follow) setWork(id, { follow: { ...w.follow, draft: `${w.follow.draft} ${words}`.trim() } });
  else setWork(id, { text: `${w.text} ${words}`.trim() });
}
const wordsSoFar = (w: Work): string => (isFollowing(w) ? w.follow!.draft : w.text);

function listening(): void {
  if (get().phase !== 'starting') return;
  set({ phase: 'recording' });
  // Follow-ups are not timed.
  if (!isFollowing(workOn(talkingOn))) startClock();
}

function settle(): void {
  clearInterval(timer);
  const { phase, partial } = get();
  if (phase !== 'recording' && phase !== 'starting') return;
  if (partial) append(talkingOn, partial);
  set({ partial: '', phase: 'idle' });
  const w = workOn(talkingOn);
  say(wordsSoFar(w) ? `Fix any words it misheard, then hit ${isFollowing(w) ? 'Reply' : 'Grade me'}.` : 'No words came through. Try again, or type.');
}

/** Must run straight from a click: the browser only opens the mic for one. */
export function startTalking(): void {
  const { mic, view, phase } = get();
  if (!mic || !view || isLocked(phase)) return;
  const started = mic.start();
  talkingOn = view;
  set({ phase: 'starting', note: '' });
  Promise.resolve(started).then(listening).catch((e: unknown) => {
    clearInterval(timer);
    set({ phase: 'idle' });
    if (codeOf(e) === 'not_granted') {
      set({ mic: null });
      say('The mic is off for this page. You can type, or use your computer’s dictation in the box.', true);
    } else say('The mic did not start. Try again, or type.', true);
  });
}

export async function stopTalking(): Promise<void> {
  const { mic } = get();
  if (stopping || !mic) return;
  stopping = true;
  clearInterval(timer);
  try { await mic.stop(); } catch { /* It had already stopped. */ }
  stopping = false;
  settle();
}

export async function connectMic(): Promise<void> {
  const mic = await use('dictation');
  set({ mic });
  if (!mic) { if (find(get().view) && !get().note) say(NO_MIC); return; }
  const active = () => ['starting', 'recording'].includes(get().phase);
  mic.onPartial(({ text }) => { if (active()) set({ partial: text }); });
  mic.onFinal(({ text }) => { if (active()) { set({ partial: '' }); append(talkingOn, text); } });
  mic.onState(({ state }) => {
    if (state === 'listening') listening();
    else if (state === 'idle' && get().phase === 'recording' && !stopping) settle();
  });
}

/* Claude */

let sampler: Promise<Sample | null> | undefined;
export const connectClaude = (): Promise<Sample | null> => (sampler ??= use('sample'));

async function claude(): Promise<Sample> {
  const s = await connectClaude();
  if (!s) throw Object.assign(new Error('No Claude here'), { code: 'unavailable' });
  return s;
}

const explain = (e: unknown, fallback: string): string => ({
  not_granted: 'This needs your OK to ask Claude. Try again and allow it.',
  rate_limited: 'You have hit a usage limit. Wait a bit, then try again.',
  unavailable: 'Claude is not available in this window. Open the page on claude.ai while signed in.',
  // The rest only come from the hosted version.
  daily_limit: 'You have used all your practice for today. It resets at midnight UTC.',
  everyone_limit: 'The app has reached its limit for today. It resets at midnight UTC.',
  not_invited: 'This account is not on the invite list.',
  signed_out: 'You have been signed out. Reload the page and sign in again.',
  too_long: 'That is too long to grade. Shorten it, then try again.',
}[codeOf(e)] ?? fallback);

export async function grade(): Promise<void> {
  const { view: id, phase, settings } = get();
  const c = find(id);
  const { text: raw, secs, tries } = workOn(id);
  const text = raw.trim();
  if (!c || isLocked(phase)) return;
  if (countWords(text) < 8) { say('Give it a couple of sentences first, so there is something to grade.', true); return; }
  set({ phase: 'grading' });
  say('Reading what you said…');
  try {
    const fb = parseFeedback(await (await claude()).json(gradePrompt(c, text, settings, tries.at(-1)), { cache: false }));
    const used = get().settings.bank.filter((w) => usesWord(text, w.word)).map((w) => w.word);
    const t: Try = { id: newId('t'), text, secs, fb, used };
    setWork(id, { tries: [...tries, t], done: true, follow: undefined });
    saveRound(t.id, roundFrom(c, t));
    if (used.length) changeSettings((s) => ({ ...s, bank: s.bank.map((w) => (used.includes(w.word) ? { ...w, uses: w.uses + 1 } : w)) }));
    set({ phase: 'idle' });
    say('');
    void coachLanguage(c, t);
    if (runsPrompt(c.sub)) void runPrompt(c, t);
  } catch (e) {
    set({ phase: 'idle' });
    say(explain(e, 'Grading did not go through. Your words are still here, so try again.'), true);
  }
}

const roundFrom = (c: Challenge, t: Try): Round => ({
  challenge: c.id, sub: c.sub, text: c.text, level: c.level, at: Date.now(), secs: Math.round(t.secs), answer: t.text.slice(0, 8000),
  scores: Object.fromEntries(SCORE_KEYS.map((k) => [k, t.fb.scores[k].score])) as Round['scores'],
  fix: `${t.fb.fix.title}. ${t.fb.fix.how}`.trim(),
});

export const runsPrompt = (sub: SubId): boolean => ['prompt', 'agent'].includes(SUBS[sub].kind);

const patchTry = (id: string, tryId: string, patch: Partial<Try>) =>
  setWork(id, { tries: workOn(id).tries.map((t) => (t.id === tryId ? { ...t, ...patch } : t)) });

async function whileBusy(key: string, job: () => Promise<void>): Promise<void> {
  if (get().busy[key]) return;
  set((s) => ({ busy: { ...s.busy, [key]: true } }));
  await job();
  set((s) => ({ busy: { ...s.busy, [key]: false } }));
}

export const coachLanguage = (c: Challenge, t: Try): Promise<void> => whileBusy(`${t.id}:lang`, async () => {
  try {
    const lang = parseLanguage(await (await claude()).json(languagePrompt(c, t.text, get().settings.words), { cache: false }), t.text);
    patchTry(c.id, t.id, { lang });
    const w = lang.word;
    if (w) {
      const entry = { word: w.word, meaning: w.meaning, say: w.say ?? '', example: w.example ?? '', sub: c.sub, at: Date.now(), uses: 0 };
      changeSettings((s) => ({
        ...s,
        words: [...s.words, w.word].slice(-200),
        bank: s.bank.some((b) => b.word === w.word) ? s.bank : [...s.bank, entry].slice(-120),
      }));
    }
  } catch { patchTry(c.id, t.id, { lang: null }); }
});

export const runPrompt = (c: Challenge, t: Try): Promise<void> => whileBusy(`${t.id}:out`, async () => {
  try {
    const input = SUBS[c.sub].kind === 'agent' ? agentPrompt(t.text) : t.text;
    patchTry(c.id, t.id, { out: (await (await claude())(input, { cache: false })).text });
  } catch { patchTry(c.id, t.id, { out: '' }); }
});

export function tryAgain(): void {
  setWork(get().view, { text: '', secs: 0, done: false, follow: undefined });
  say('');
  scrollTo(0, 0);
}
export function clearWords(): void {
  setWork(get().view, { text: '', secs: 0 });
  say('');
}

/* Follow-ups: Claude plays the listener, for a few turns, then reviews the replies. */

export const MAX_REPLIES = 3;

async function replying(job: () => Promise<void>, failed: string): Promise<void> {
  if (isLocked(get().phase)) return;
  set({ phase: 'replying' });
  say('');
  try {
    await job();
    set({ phase: 'idle' });
  } catch (e) {
    set({ phase: 'idle' });
    say(explain(e, failed), true);
  }
}

export const startFollowUp = (c: Challenge, t: Try): Promise<void> => replying(async () => {
  const text = parseReply(await (await claude()).json(replyPrompt(c, t.text, []), { cache: false }));
  setWork(c.id, { follow: { turns: [{ who: 'them', text }], draft: '' } });
}, 'That did not go through. Try again.');

export function sendReply(c: Challenge, t: Try): Promise<void> {
  const follow = workOn(c.id).follow;
  if (!follow?.draft.trim()) return Promise.resolve();
  const turns = [...follow.turns, { who: 'you' as const, text: follow.draft.trim() }];
  if (turns.filter((x) => x.who === 'you').length >= MAX_REPLIES) return finishFollowUp(c, t, turns);
  return replying(async () => {
    const text = parseReply(await (await claude()).json(replyPrompt(c, t.text, turns), { cache: false }));
    setWork(c.id, { follow: { turns: [...turns, { who: 'them', text }], draft: '' } });
  }, 'Your reply did not go through. It is still here, so try again.');
}

export const finishFollowUp = (c: Challenge, t: Try, turns = workOn(c.id).follow?.turns ?? []): Promise<void> => replying(async () => {
  const said = turns.filter((x) => x.who === 'you').map((x) => x.text).join(' ');
  const review = parseReview(await (await claude()).json(reviewPrompt(c, t.text, turns, get().settings.tough), { cache: false }), said);
  // A last question nobody answered is left out.
  const kept = turns.at(-1)?.who === 'them' ? turns.slice(0, -1) : turns;
  setWork(c.id, { follow: { turns: kept, draft: '', review } });
  const round = get().rounds[t.id];
  if (round) saveRound(t.id, { ...round, followUp: { score: review.score, fix: review.fix } });
}, 'The review did not go through. Your replies are still here, so try again.');

export const findPatterns = (): Promise<void> => replying(async () => {
  const rounds = newestFirst(get().rounds).slice(0, 20).map(([, r]) => r);
  const items = parsePatterns(await (await claude()).json(patternsPrompt(rounds), { cache: false }));
  changeSettings((s) => ({ ...s, patterns: { at: Date.now(), items } }));
}, 'That did not go through. Try again.');

/* New challenges */

export async function generate(): Promise<void> {
  const { phase, target, topic, settings, own, level } = get();
  if (isLocked(phase)) return;
  set({ phase: 'making' });
  say('Generating a challenge…');
  try {
    const existing = challengesIn(target, own).map((c) => c.text);
    const r = (await (await claude()).json(
      challengePrompt(target, topic.trim(), settings.focus, timeFor(target, settings), existing, level), { cache: false },
    )) as { challenge?: unknown; scene?: unknown; level?: unknown } | null;
    if (!r?.challenge) throw new Error('Unexpected answer');
    set({ phase: 'idle', topic: '', note: '', composing: false });
    const rated = level || r.level;
    open(addOwn({ sub: target, text: String(r.challenge), scene: String(r.scene ?? ''), ...(isLevel(rated) && { level: rated }) }));
  } catch (e) {
    set({ phase: 'idle' });
    say(explain(e, 'That did not go through. Try again.'), true);
  }
}

export function useMyWords(): void {
  const { topic, target, phase, level } = get();
  if (!topic.trim() || isLocked(phase)) return;
  set({ topic: '', composing: false });
  open(addOwn({ sub: target, text: topic.trim(), scene: '', ...(level && { level }) }));
}

/* Start */

export function start(): void {
  addEventListener('hashchange', followHash);
  followHash();
  void connectMic();
  void connectClaude();
  // A challenge of your own may only be known once the account answers.
  void connectAccount(() => { if (!get().view) followHash(); });

  const hot = window.claude?.hot;
  const restore = (data: unknown) => {
    const s = readSession(data);
    if (!s) return;
    set((now) => ({ work: { ...s.work, ...now.work }, topic: now.topic || s.topic }));
    if (!get().view && s.view && (find(s.view) || isPage(s.view))) open(s.view);
  };
  if (hot?.ready) hot.ready(restore); else restore(hot?.data);
  hot?.snapshot?.(() => ({ work: get().work, topic: get().topic, view: get().view }));
}
