/** Speech to text from the browser itself. */
import type { Dictation } from '../src/lib/claude';

interface Heard { isFinal: boolean; 0: { transcript: string } }
export interface Engine {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Heard> }) => void) | null;
  start(): void;
  stop(): void;
}

const findEngine = (): (new () => Engine) | undefined => {
  const w = window as unknown as Record<string, (new () => Engine) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export function browserMic(Recognition = findEngine(), agent = navigator.userAgent, lang = navigator.language): Dictation | null {
  if (!Recognition) return null;
  let onPartial = (_: { text: string }) => {};
  let onFinal = (_: { text: string }) => {};
  let onState = (_: { state: string }) => {};

  let wanted = false;
  let running = false;
  let partial = '';
  let again: ReturnType<typeof setTimeout> | undefined;
  let began = () => {};
  let failed = (_: unknown) => {};
  let ended = () => {};

  const engine = new Recognition();
  engine.lang = lang || 'en-US';
  engine.interimResults = true;
  // Android repeats earlier words in continuous mode. There, each phrase is its own short session.
  engine.continuous = !/Android/i.test(agent);

  engine.onstart = () => { running = true; began(); onState({ state: 'listening' }); };
  engine.onresult = (e) => {
    partial = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const text = e.results[i][0].transcript.trim();
      if (!text) continue;
      if (e.results[i].isFinal) onFinal({ text });
      else partial = `${partial} ${text}`.trim();
    }
    onPartial({ text: partial });
  };
  engine.onerror = ({ error }) => {
    // A pause is not a problem. It ends the session, and onend starts another.
    if (error === 'no-speech' || error === 'aborted') return;
    wanted = false;
    failed({ code: error === 'not-allowed' || error === 'service-not-allowed' ? 'not_granted' : 'failed' });
  };
  engine.onend = () => {
    running = false;
    if (partial) { onFinal({ text: partial }); partial = ''; }
    // Browsers stop listening after a silence. Keep going until the person says stop.
    if (wanted) { again = setTimeout(() => { if (wanted) engine.start(); }, 100); return; }
    ended();
    onState({ state: 'idle' });
  };

  return {
    start: () => new Promise<void>((resolve, reject) => {
      clearTimeout(again);
      wanted = true;
      began = resolve;
      failed = reject;
      try { engine.start(); } catch (e) { wanted = false; reject(e); }
    }),
    stop: () => new Promise<void>((resolve) => {
      wanted = false;
      clearTimeout(again);
      if (!running) { resolve(); return; }
      // The last words arrive after stop, so wait for the end, but not forever.
      const giveUp = setTimeout(resolve, 2_500);
      ended = () => { clearTimeout(giveUp); ended = () => {}; resolve(); };
      engine.stop();
    }),
    onPartial: (cb) => { onPartial = cb; },
    onFinal: (cb) => { onFinal = cb; },
    onState: (cb) => { onState = cb; },
  };
}
