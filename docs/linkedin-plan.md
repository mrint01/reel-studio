# LinkedIn part: plan from the job-automation chat (2026-12-23)

Not built yet. Talk it through with Hatem first, then plan and build.

## Goal
Hatem (full-stack: Java/Spring Boot, React, TypeScript, Node, AWS, React Native; 5+ years; NRW, EU Blue Card) needs a job within ~3 months.
About 500 applications got 1 interview, and phone screens end on "fluent German" (his German is B1, exam Jan 2027).
Posts about his own projects should make CTOs, tech leads and recruiters at English-speaking companies notice him (1.5k+ connections).

## Proposed design
- New `pages/linkedin/` like `pages/tilawah/` and `pages/yourturn/`. Reuse the YourTurn Playwright render (`pages/yourturn/render/`) for 30-60s videos of the real apps.
- No auto posting: the panel shows "Ready to post" (video download + text to copy). He posts by hand and pastes back the post URL.
- Stats: personal LinkedIn post analytics have no normal API (approved partners only), and scraping risks his account.
  So he types views/likes/comments into the panel, or the panel imports LinkedIn's analytics export. The panel shows which post and project did best.
- Rotation: one project, 3-4 posts (problem, how he solved it, hardest bug, result in numbers), then the next one.
  English, a hook in the first line, native video, links in the first comment, a soft "open to work" at the end.
- Keep the name and Vercel URL for now (renaming could break the Instagram setup).

## Project order
YourTurn, JobHawk / job automation (scraping, scoring, dashboard; not "auto-emails HR"), Ahki,
Sidekick (built an AI teacher to reach German C1: the German story), Wardrobe (photo cut-out, outfit builder, weather pick: very visual), Malak, AI Support Ticket Platform, Reel Studio, ProgressPal, Linkcom (only if a real client).
Skip: Instagram unfollow toolkit, car and apartment hunters, OpenJarvis (a Stanford project, not his).

## Also
- First post: a clear "I'm looking for a role" post. Then 2-3 project posts a week. The goal is the right 200 viewers, not going viral.
- 15 minutes a day: comment on and DM CTOs and recruiters.
- LinkedIn Premium: free month now, a reminder to cancel, keep it only if InMails get replies.

## Decided by Claude (Hatem said: you choose)
- Three kinds of posts: build stories 40%, tech for decision makers 40% (AI that saves money, automation, cloud cost, build vs buy, told from his own work), career 20% ("looking for a role" first, the German journey).
- Formats: short demo videos, PDF carousels, strong text posts. Tue/Wed/Thu 8-9am German time, 3 a week. English only.
- A project series is a "feature by feature" story, 3-5 posts:
  1. The problem and the result: 30s demo of the whole app.
  2-4. One feature per post: what it does (short clip) + the decision behind it (trade-off, cost, the hard bug). CTOs care about the decision, not the button.
  5. Lessons and numbers: what it would take to run it at a company.
  Each post says "part X of the <project> series" so people follow it. Between series parts, mix in tech and career posts.
- Stats without typing: he pastes the post link; reactions and comments are read daily from the public post page (no login, no account risk). Views are optional: a weekly screenshot or LinkedIn's export file.
- LinkedIn Premium: start the free month around 5 January (holidays are dead time), cancel 3 days before it ends unless InMails get replies.
