import { includesWords } from './text';
import { SCORE_KEYS, type Feedback, type Language } from './types';

const badShape = () => Object.assign(new Error('Unexpected answer'), { code: 'shape' });

/** Claude's grading answer, checked before anything is shown. */
export function parseFeedback(raw: unknown): Feedback {
  const r = raw as Partial<Feedback> | null;
  if (!r?.scores || !r.fix?.title || !r.tighter) throw badShape();
  const scores = {} as Feedback['scores'];
  for (const k of SCORE_KEYS) {
    const v = r.scores[k];
    const n = Math.round(Number(v?.score));
    if (!Number.isFinite(n)) throw badShape();
    scores[k] = { score: Math.min(10, Math.max(1, n)), quote: String(v.quote ?? ''), note: String(v.note ?? '') };
  }
  return {
    scores,
    strength: String(r.strength ?? ''),
    fix: { title: String(r.fix.title).replace(/\.$/, ''), why: String(r.fix.why ?? ''), how: String(r.fix.how ?? '') },
    tighter: String(r.tighter),
    change: r.change ? String(r.change) : undefined,
  };
}

/** Keeps only suggestions about words the person really said. */
export function parseLanguage(raw: unknown, text: string): Language {
  const r = (raw ?? {}) as Partial<Language>;
  const list = <T,>(x: T[] | undefined): T[] => (Array.isArray(x) ? x.filter(Boolean) : []);
  return {
    swaps: list(r.swaps).filter((x) => x.to && includesWords(text, x.from)).slice(0, 5)
      .map((x) => ({ from: String(x.from), to: String(x.to), why: String(x.why ?? '') })),
    sentences: list(r.sentences).filter((x) => x.after && includesWords(text, x.before)).slice(0, 3)
      .map((x) => ({ before: String(x.before), after: String(x.after), why: String(x.why ?? '') })),
    word: r.word?.word && r.word.meaning
      ? { word: String(r.word.word), say: String(r.word.say ?? ''), meaning: String(r.word.meaning), example: String(r.word.example ?? '') } : null,
    phrase: r.phrase?.text ? { text: String(r.phrase.text), when: String(r.phrase.when ?? '') } : null,
  };
}
