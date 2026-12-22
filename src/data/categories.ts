export type SubId =
  | 'work' | 'personal' | 'people' | 'stories'
  | 'explain' | 'nontech' | 'incidents'
  | 'whiteboard' | 'walkthrough' | 'tradeoffs'
  | 'better' | 'everyday' | 'agents';

/** How an answer is judged, and what the results page shows. */
export type Kind = 'talk' | 'tech' | 'design' | 'prompt' | 'agent';

export interface Sub { id: SubId; name: string; kind: Kind; secs: number; hint?: string }
export interface Category { id: string; name: string; about: string; subs: Sub[] }

export const CATEGORIES: Category[] = [
  {
    id: 'conversation', name: 'Conversation', about: 'Everyday talking, at work and outside it.',
    subs: [
      { id: 'work', name: 'Coworkers', kind: 'talk', secs: 60 },
      { id: 'personal', name: 'Friends and family', kind: 'talk', secs: 60 },
      { id: 'people', name: 'New people', kind: 'talk', secs: 60 },
      { id: 'stories', name: 'Stories and opinions', kind: 'talk', secs: 60 },
    ],
  },
  {
    id: 'technical', name: 'Technical', about: 'Explain how things work so the listener gets it.',
    subs: [
      { id: 'explain', name: 'Explain a concept', kind: 'tech', secs: 120 },
      { id: 'nontech', name: 'To non-engineers', kind: 'tech', secs: 120 },
      { id: 'incidents', name: 'Bugs and outages', kind: 'tech', secs: 120 },
    ],
  },
  {
    id: 'design', name: 'System design', about: 'Design out loud, walk through a system, defend a choice.',
    subs: [
      { id: 'whiteboard', name: 'Design it out loud', kind: 'design', secs: 300, hint: 'Start with what it must do, then the big pieces' },
      { id: 'walkthrough', name: 'Walk through a system', kind: 'design', secs: 180 },
      { id: 'tradeoffs', name: 'Defend a tradeoff', kind: 'design', secs: 120 },
    ],
  },
  {
    id: 'prompting', name: 'Prompting', about: 'Say what you want so an AI gets it right.',
    subs: [
      { id: 'better', name: 'Fix a weak prompt', kind: 'prompt', secs: 60 },
      { id: 'everyday', name: 'Everyday prompts', kind: 'prompt', secs: 60 },
      { id: 'agents', name: 'Coding agents', kind: 'agent', secs: 120 },
    ],
  },
];

export const SUBS = Object.fromEntries(
  CATEGORIES.flatMap((c) => c.subs.map((s) => [s.id, { ...s, category: c }])),
) as Record<SubId, Sub & { category: Category }>;

export const isSub = (x: unknown): x is SubId => typeof x === 'string' && Object.hasOwn(SUBS, x);

export const KINDS: Record<Kind, { hint: string; judge: string; words: string; ask: string }> = {
  talk: {
    hint: '',
    judge: 'CONVERSATION. Judge it as natural speech to a person, not as an essay.',
    words: 'everyday words they could use naturally with friends or at work',
    ask: 'a natural conversation',
  },
  tech: {
    hint: '',
    judge: 'TECHNICAL EXPLANATION by a software engineer. Judge whether it fits the listener named in the challenge, gives the big picture before the parts, says why and not only what, defines terms the listener would not know, and is technically right. If something is technically wrong, say so in a note.',
    words: 'precise engineering terms or strong verbs that working engineers really use',
    ask: 'explaining something technical to a named listener',
  },
  design: {
    hint: '',
    judge: 'SYSTEM DESIGN spoken by a software engineer. Judge whether it settles what the system must do and at what scale, names the main parts and how data moves between them, finds the likely bottleneck or failure, and gives the reason and the cost of each choice. It must be followable without a diagram. If something is technically wrong, say so in a note.',
    words: 'precise system design terms that engineers use in design reviews',
    ask: 'talking through the design of a system, with scale, parts, data flow and tradeoffs',
  },
  prompt: {
    hint: 'Say it the way you would say it to an AI',
    judge: 'PROMPTING. The answer is a spoken prompt for an AI. Judge whether it gives the goal, context, constraints and what a good result looks like. Useful context is not wordiness.',
    words: 'words that make a request to an AI more exact',
    ask: 'dictating a prompt to an AI assistant',
  },
  agent: {
    hint: 'Brief the agent. It knows only what you say',
    judge: 'BRIEFING A CODING AGENT. Judge whether it gives the outcome wanted, the context and where to look, what not to touch, and how to check the work is done. Note important facts from the situation that were left out. Useful context is not wordiness.',
    words: 'precise engineering terms that make an instruction to a coding agent exact',
    ask: 'briefing a coding agent on a task',
  },
};
