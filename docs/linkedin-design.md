# LinkedIn page: design (2026-12-23)

Goal and strategy: see `docs/linkedin-plan.md`. This file says how it is built.

## The flow
1. **Bank**: `pages/linkedin/posts.json` holds written posts in their planned order (by Claude, from the facts in
   `pages/linkedin/projects.json`). `make_linkedin.py write` asks Claude for the next ones (local, Claude CLI).
2. **Make**: `make_linkedin.py make --count N` renders the media of the next unused bank posts (video, carousel PDF or
   image) into `staging/linkedin/`, runs checks, uploads the files to the `linkedin-media` release and adds a
   `pending` item to `pages/linkedin/state/queue.json`. It runs on GitHub Actions (`linkedin-make.yml`, started from
   the panel or by its weekly cron) or on the PC.
3. **Review** in the panel: approve (gets the next free posting day: Tue, Wed, Thu at 08:30 Berlin), edit the text, or reject.
4. **Post by hand**: on a posting day the panel's Today page shows the post: copy text, download the file, copy the
   first comment (the links). He posts on LinkedIn, then pastes the post link: the item becomes `posted`.
5. **Stats**: `make_linkedin.py stats` (daily, `linkedin-stats.yml`) opens each posted link without logging in and
   reads the reaction and comment counts from the public page (schema.org `interactionStatistic`). Views are optional:
   typed in on the Posted page. Nothing ever logs in to LinkedIn.
6. **Learn**: the Analytics page ranks posts by score (reactions + 3 x comments) and groups them by kind, project and
   format. `write` gives Claude that summary, so new posts copy what worked.

## Posts
- kinds: `build` (a project series part), `tech` (an idea for CTOs/CEOs from his own work), `career` (job search, German journey).
- formats:
  - `video`: 1080x1350 (4:5) silent MP4 with big on-screen text, 15-40 s; scenes on an HTML stage rendered by Playwright.
  - `carousel`: 1080x1350 slides rendered to one PDF (LinkedIn "document" post), 5-9 slides.
  - `image`: one 1080x1350 PNG.
  - `text`: text only.
- every post: `text` (hook in the first line, under 3000 chars, at most 3 hashtags, no links), `comment` (the links,
  posted as the first comment), `title` (for the panel).
- checks: first line under 150 chars, text under 3000, at most 3 hashtags, no http in the text, media size and length.

## Panel
A third page in the page switcher, "LinkedIn", with its own menu: Today, Review, Plan, Posted, Analytics, Settings.
API: `panel/api/linkedin.js` (state and actions: approve, reject, edit, posted with link, views, unpost, make, settings).

## Files
```
pages/linkedin/
  page.json            id, name, days, time, release
  projects.json        facts and media of each project
  posts.json           the bank: written posts in order
  media/<project>/     screenshots used by the renderer
  make_linkedin.py     make / stats / write / status
  render/              stage.html, stage.css, stage.js, render.mjs (video, slides, image)
  state/queue.json     items (committed; the panel and workflows edit it)
  state/config.json    enabled, days, time
```
