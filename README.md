# Say it better

Practice speaking and prompting out loud. Pick a challenge, talk, get scored, fix one thing, and go again.

**What it does**

- 85 challenges in four categories: Conversation, Technical, System design and Prompting (including briefing coding agents), each rated easy, medium or hard
- Suggests one to do today, based on what you have practiced and where your scores are lowest
- Scores each answer on clarity, structure, specificity and concision, with one main fix
- Suggests words to swap, stronger sentences, a new word and a phrase to keep
- Asks follow-up questions as the listener, then reviews how you handled them
- Saves every round, charts your scores and finds habits you repeat
- Brings new words back until you have used each one three times
- Compares each retry with the one before it
- Generates new challenges from your own topic, and lets you pin the ones you like
- For prompts, shows what the AI made of yours. For agent briefs, shows what an agent would have to guess

## Built with

React, TypeScript, Vite, Zustand and Vitest.

## Run it

You need Node 22 or later.

```bash
npm install
npm run dev
```

Then open the address it prints with `/?mock` at the end.

There are two ways to run it for real: as an artifact on claude.ai, or [hosted on your own accounts](docs/hosting.md).

The first runs as an artifact on claude.ai, which provides the grading, speech-to-text and saved data. None of those exist on localhost, so `?mock` swaps in pretend ones for development. Without it you can browse and type, but not talk or get graded.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Checks types |
| `npm run build` | Checks types and builds the claude.ai version to `dist/` |
| `npm run hosted:deploy` | Builds the hosted version and puts it online |

## Where things are

| Path | What is there |
| --- | --- |
| `src/data/` | The categories and the challenges. Add your own here |
| `src/lib/prompts.ts` | What Claude is told when it grades and coaches |
| `src/lib/practice.ts` | Opening a challenge, talking, grading, generating |
| `src/lib/progress.ts` | Averages, today's pick and which words come back |
| `src/lib/sync.ts` | Saving to your account, with a copy in the browser |
| `src/components/` | The screens |
| `hosted/` | Sign-in, storage and mic for the hosted version |
| `worker/` | The hosted backend, which holds the API key |
| `supabase/schema.sql` | The hosted database, its privacy rules and limits |
| `src/dev/mockClaude.ts` | The pretend Claude used by `?mock` |
