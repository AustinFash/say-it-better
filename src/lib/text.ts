export const normalize = (s: unknown): string =>
  String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

/** True when the quote really appears in the text, ignoring case and punctuation. */
export const includesWords = (text: string, quote: unknown): boolean => {
  const q = normalize(quote);
  return q !== '' && ` ${normalize(text)} `.includes(` ${q} `);
};

/** Like includesWords, but "idempotently" also counts as using "idempotent". */
export const usesWord = (text: string, word: string): boolean => {
  const w = normalize(word);
  return includesWords(text, word) || (w.length >= 5 && !w.includes(' ') && normalize(text).split(' ').some((x) => x.startsWith(w)));
};

const FILLER = /\b(um+|uh+|basically|literally|you know|i mean|kind of|sort of|kinda|sorta)\b|,\s*like\s*,|\b(?:was|is|just|and|so) like\b/gi;
export const countFillers = (text: string): number => (text.match(FILLER) ?? []).length;

export const countWords = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

export const wordsPerMinute = (text: string, secs: number): number =>
  secs >= 10 ? Math.round((countWords(text) / secs) * 60) : 0;

export const clock = (secs: number): string =>
  `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

export const stripMarkdown = (t: string): string => t.replace(/^#+\s*/gm, '').replace(/\*\*/g, '');
