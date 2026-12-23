import type { SubId } from './categories';

/** 1 easy, 2 medium, 3 hard. */
export type Level = 1 | 2 | 3;
export const LEVELS: Record<Level, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
export const isLevel = (x: unknown): x is Level => x === 1 || x === 2 || x === 3;

export interface Challenge { id: string; sub: SubId; level?: Level; text: string; scene: string }

type Row = [id: string, level: Level, text: string, scene?: string];

// Ids are saved in people's pins and history. Never change or reuse one.
const ROWS: Record<SubId, Row[]> = {
  work: [
    ['talk-4', 1, 'Someone asks, “So, what are you working on lately?”'],
    ['work-1', 2, 'Disagree with a coworker’s idea in a meeting.', 'They are proud of it, and the rest of the team is listening.'],
    ['work-2', 3, 'Give a coworker feedback they will not enjoy.', 'Their pull requests are huge, and reviews keep stalling because of it.'],
    ['work-3', 1, 'Ask for help without rambling.', 'You have been stuck for two hours. Say what you tried and what you need.'],
    ['work-4', 2, 'Say no to extra work.', 'A coworker wants a favor by Friday, and your week is already full.'],
    ['talk-6', 1, 'Ask your boss for a day off during a busy week.'],
    ['work-5', 3, 'Ask your manager for a raise.', 'You have one good result to point to and a number in mind.'],
    ['tech-9', 1, 'Give a standup update on work that is stuck.', 'You are waiting on another team, and the deadline is Friday.'],
  ],
  personal: [
    ['talk-1', 1, 'Disagree with a friend about a movie, and stay friendly.'],
    ['talk-8', 3, 'Tell a friend they hurt your feelings, without attacking them.'],
    ['talk-12', 1, 'Turn down an invitation without making an excuse.'],
    ['personal-1', 2, 'Apologize for something without defending yourself.', 'You forgot plans that mattered to them.'],
    ['personal-2', 3, 'Set a boundary with someone in your family.', 'They keep giving advice you did not ask for. You want to stay close.'],
    ['personal-3', 2, 'Comfort a friend who just lost their job.', 'They do not want solutions yet.'],
  ],
  people: [
    ['talk-0', 1, 'Explain what you do all day to a 10-year-old.'],
    ['talk-11', 1, 'Introduce yourself to a group of strangers.'],
    ['talk-5', 1, 'Explain a hobby to someone who thinks it sounds boring.'],
    ['people-1', 1, 'Answer “What do you do?” so they ask a follow-up.', 'You are at a party, and they are not in tech.'],
    ['people-2', 2, 'Start a conversation with someone standing alone.', 'You are at a meetup and know nobody.'],
    ['people-3', 2, 'End a conversation warmly.', 'It has run long, and you want to talk to someone else.'],
  ],
  stories: [
    ['talk-2', 1, 'Tell the story of a time something went wrong.'],
    ['talk-3', 1, 'Convince someone to try your favorite food.'],
    ['talk-7', 1, 'Describe the best purchase you made this year, and why.'],
    ['talk-9', 1, 'Teach someone how to do something you do well.'],
    ['talk-10', 2, 'Give your opinion on whether people should work from home.'],
    ['talk-13', 1, 'Describe a place you love so someone wants to visit.'],
  ],
  explain: [
    ['tech-2', 2, 'Explain what happens when you type a web address and press Enter.', 'Your listener is a junior engineer preparing for interviews.'],
    ['tech-4', 2, 'Explain caching, and when it causes trouble.', 'Your listener is an engineer who has only ever turned it on.'],
    ['tech-10', 2, 'Explain how a queue helps when traffic spikes.', 'Your listener is a new engineer who would just add more servers.'],
    ['tech-13', 3, 'Explain a race condition without using code.', 'Your listener is a smart friend who does not program.'],
    ['explain-1', 2, 'Explain a database index, and what it costs.', 'Your listener writes queries but has never added one.'],
    ['explain-2', 3, 'Explain how a language model writes an answer.', 'Your listener is an engineer who has only used the chat window.'],
  ],
  nontech: [
    ['tech-0', 1, 'Explain what an API is to someone in sales.', 'They keep hearing the word in customer calls and want to stop nodding along.'],
    ['tech-3', 2, 'Explain why a “simple” feature will take three weeks.', 'Your listener is a product manager who expected three days.'],
    ['tech-7', 2, 'Explain technical debt to someone who controls the budget.', 'You want two weeks to clean up a part of the code that keeps breaking.'],
    ['tech-12', 2, 'Explain how logging in works, from password to session.', 'Your listener is a designer working on the sign-in screen.'],
    ['nontech-1', 1, 'Explain why a launch should slip by one week.', 'Your listener is a marketing lead who has already booked ads.'],
  ],
  incidents: [
    ['tech-6', 2, 'Explain an outage to leadership.', 'A bad config change took the site down for 40 minutes. They want to know what happened, who was affected and why it will not happen again.'],
    ['tech-11', 2, 'Explain a hard bug you fixed.', 'You are in an interview. Cover how you found it, not only the fix.'],
    ['incidents-1', 3, 'Hand off a live incident to the next person on call.', 'Payments are failing for some users. You have ruled out the database, and a rollback is half done.'],
    ['incidents-2', 3, 'Tell a customer their data was shown to someone else.', 'It was one record, it is fixed, and they are upset. Be honest and brief.'],
    ['incidents-3', 1, 'Report a bug so another engineer can reproduce it.', 'Pick a real one you have seen. Give the steps, what you expected and what happened.'],
  ],
  whiteboard: [
    ['whiteboard-1', 2, 'Design a link shortener.', 'About 100 million new links a month, and far more clicks than new links. Links must never break.'],
    ['whiteboard-2', 3, 'Design a chat app.', 'One-to-one and small groups, with messages in order on every device, even after being offline.'],
    ['whiteboard-3', 2, 'Design a rate limiter for a public API.', 'Each customer gets 1,000 requests a minute, across many servers.'],
    ['whiteboard-4', 3, 'Design a news feed.', 'Most people follow a few hundred accounts. A few accounts have millions of followers.'],
    ['whiteboard-5', 2, 'Design a system that sends notifications.', 'Email, text and push. Nobody should get the same one twice, and a slow provider must not block the rest.'],
    ['whiteboard-6', 3, 'Design ticket sales for a sold-out concert.', '50,000 seats and a million people at 10 a.m. No seat may be sold twice.'],
  ],
  walkthrough: [
    ['tech-1', 2, 'Walk a new teammate through the architecture of a system you know well.', 'It is their first week. They can code, but have never seen this system.'],
    ['walkthrough-1', 1, 'Follow one request through your system, start to finish.', 'Pick a real feature. Your listener should be able to draw it afterward.'],
    ['walkthrough-2', 3, 'Explain what breaks first if your traffic grows ten times.', 'Your listener is a senior engineer who will ask how you know.'],
    ['walkthrough-3', 2, 'Describe your system in one minute, then name its weakest part.', 'Your listener is an architect joining for a review.'],
  ],
  tradeoffs: [
    ['tech-5', 3, 'Argue for one database over another.', 'You are in a design review, and a senior engineer prefers the other one.'],
    ['tech-8', 2, 'Explain monolith versus microservices, and pick one.', 'A five-person startup is asking which to use.'],
    ['tradeoffs-1', 1, 'Choose between building it and buying it.', 'Your team needs search in the product. A paid service would work, and so would three months of your time.'],
    ['tradeoffs-2', 2, 'Defend showing data that is a few seconds old.', 'A product manager wants every number to be live. That would cost a lot more to run.'],
    ['tradeoffs-3', 2, 'Choose between polling and a live connection.', 'A dashboard updates every few seconds for 20,000 people.'],
  ],
  better: [
    ['better-1', 1, 'Fix this prompt: “Make my resume better.”', 'You want a backend job at a mid-size company. The resume is two pages, and recruiters are not calling back.'],
    ['better-2', 1, 'Fix this prompt: “Write a blog post about AI.”', 'It is for your company’s blog. Readers run small shops and are tired of hype.'],
    ['better-3', 2, 'Fix this prompt: “Explain Kubernetes.”', 'You know Docker. You have a meeting tomorrow about whether your team needs it.'],
    ['better-4', 1, 'Fix this prompt: “Give me some app ideas.”', 'You have weekends free, know React, and want something you would use yourself.'],
    ['better-5', 3, 'Fix this prompt: “Is this a good plan?”', 'You are moving a database this weekend and want the holes found, not praise.'],
    ['better-6', 2, 'Follow up on an answer that missed the point.', 'You asked for a short email to a client. You got five stiff paragraphs.'],
  ],
  everyday: [
    ['prompt-0', 1, 'Prompt an AI to plan a weekend trip for you.'],
    ['prompt-1', 1, 'Prompt an AI to build a workout plan that fits your real week.'],
    ['prompt-2', 3, 'Prompt an AI to write a hard message you have been putting off.'],
    ['prompt-3', 2, 'Prompt an AI to design a simple app you wish existed.'],
    ['prompt-4', 2, 'Prompt an AI to teach you something you never understood.'],
    ['prompt-5', 1, 'Prompt an AI to help you decide on a big purchase.'],
    ['prompt-6', 1, 'Prompt an AI to plan five dinners you would actually cook.'],
    ['prompt-7', 2, 'Prompt an AI to name and describe a small business idea.'],
    ['prompt-8', 3, 'Prompt an AI to help you prepare for a tough conversation.'],
    ['prompt-9', 2, 'Prompt an AI to organize a messy part of your life.'],
  ],
  agents: [
    ['agent-0', 1, 'Get an agent to fix a checkout bug.', 'Some orders are charged twice since Tuesday’s release. It seems to happen when people double-click Pay. The code is in the checkout folder. The payment provider’s settings must not change. You want a test that proves the fix.'],
    ['agent-1', 2, 'Get an agent to speed up a slow page.', 'The orders page takes 8 seconds for big customers and is fine for small ones. You suspect one database query per row. It should load in under a second. The page must look the same.'],
    ['agent-2', 1, 'Get an agent to add CSV export.', 'Users want to export the filtered table, not all of it. Some have 50,000 rows. A similar export exists on the invoices page and should be copied in style.'],
    ['agent-3', 3, 'Get an agent to refactor without breaking anything.', 'One 1,200-line file handles users, billing and email. You want it split up. Behavior and public function names must stay the same. The tests are thin.'],
    ['agent-4', 2, 'Get an agent to find a bug, not fix it yet.', 'A test fails about one run in ten, only on the build server. You want the cause and the evidence before any code changes.'],
    ['agent-5', 2, 'Get an agent to review a risky pull request.', 'It changes who can see customer records. You care about permission holes and missing tests, not style.'],
    ['agent-6', 2, 'Get an agent to write tests for old code.', 'The discount code has no tests and strange rules nobody remembers. You want today’s behavior captured, even where it looks wrong.'],
    ['agent-7', 3, 'Get an agent to plan a database change.', 'You need to split a full name column into first and last. There are two million rows and no downtime is allowed. You want a plan to approve before any code.'],
    ['agent-8', 2, 'Get an agent to build a small internal tool.', 'Support needs to look up an order and resend its receipt. Only support staff may use it. It should fit your existing admin site.'],
    ['agent-9', 2, 'Redirect an agent that went the wrong way.', 'You asked for a small fix to a date bug. It rewrote the date library and changed 14 files. You want the small fix only, and the rest undone.'],
    ['agent-10', 3, 'Get an agent to upgrade a library.', 'You are two major versions behind on your web framework. You want it done in steps, with the app working after each one, and a list of anything risky.'],
    ['agent-11', 1, 'Get an agent to explain code you inherited.', 'You own a billing job now and nobody who wrote it is left. You need to know what it does, what can go wrong and where to start reading.'],
  ],
};

export const BASICS: Record<string, Challenge> = Object.fromEntries(
  (Object.entries(ROWS) as [SubId, Row[]][]).flatMap(([sub, rows]) =>
    rows.map(([id, level, text, scene = '']) => [id, { id, sub, level, text, scene }]),
  ),
);
