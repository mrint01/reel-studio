# YourTurn Instagram page in Reel Studio: design

Status: draft, 20 December 2026. The owner handed over the "how" ("take charge, get clients fast");
everything marked **(my call)** was decided by Claude and can be overruled.

## 1. Why

YourTurn (yourturnbell.com, code in `~/src/Personal/YourTurn`) replaces restaurant pagers with the guest's own
phone: the guest scans a QR code at the counter and their phone rings when the food is ready. No app, no hardware,
no personal data. Extras: digital stamp card, Google review requests, TV pickup screen, menu by QR, stats.
It is free during the launch phase and launches in Germany.

The goal of the Instagram page is **restaurant clients**: owners of burger, döner/kebab, café, bakery, food-truck,
bubble-tea and pizza counters who sign up ("Kostenlos starten") or ask for the demo. An audience is a means, not
the goal.

## 2. Goals, non-goals, anti-goals

**Goals**
- A second Instagram page, run by Reel Studio like @tilawah.sakina: reels made, checked and posted on their own.
- German reels (spoken + on-screen text) with the caption in German, then short English and Arabic versions.
- Every reel ends with one clear action: "Kostenlos in der Startphase · yourturnbell.com" (link in bio).
- Measure what brings clients: Instagram views/saves/profile visits per reel, and sign-ups that came from Instagram.
- Built so that later the page can split into separate German / English / Arabic reels (different content per
  audience: Germany, Europe, Arabic speakers) without a rewrite.

**Non-goals (for now)**
- Separate reels per language (later, see above).
- Paid ads, filming real restaurants, trending audio (the Instagram API cannot add licensed music).
- Direct outreach to restaurants (DMs, email, calls). It is the fastest way to clients for a B2B product and is
  proposed as its own project (see 9), but it is not part of this build.

**Anti-goals (a failure even if it works)**
- Looking like spam: too many posts a day, the same reel reposted, hashtag walls.
- Promising what the product does not do (POS integration, paid plans, features not live).
- Breaking @tilawah.sakina: its posting, schedule and panel must keep working unchanged throughout.

## 3. The Instagram page

- **Handle:** `@yourturnbell` (matches the domain). Fallbacks: `@yourturn.app`, `@yourturnbell.de`.
- **Name field:** `YourTurn · Digitaler Pager` (the name field is searchable, so "Pager" helps people find it).
- **Type:** Professional account → **Business**, category **Software** (or "App page"). Needed for posting through
  the API and for insights.
- **Bio** (145 chars):
  ```
  📟 Schluss mit Abholpagern
  📲 Gast scannt QR – Handy klingelt, wenn das Essen fertig ist
  ✅ Ohne App · ohne Hardware
  🎁 Kostenlos in der Startphase 👇
  ```
- **Link:** `https://www.yourturnbell.com/?utm_source=instagram&utm_medium=bio` (my call: the UTM tag lets sign-ups
  from Instagram be counted).
- **Profile picture:** `pages/yourturn/instagram-profile.png` (the YourTurn bell on brand orange #c2410c).
- Contact button: email (the YourTurn contact address).

## 4. Content (my call)

Restaurant owners scroll fast and mostly with sound off. Each reel: one problem, how YourTurn solves it, under
30 seconds, burned-in German subtitles, a German voice-over, one ending card with the action.
Everything is made from YourTurn's own visuals (guest phone, counter screen, stamp card, TV screen), so nothing
is filmed and nothing shows real people.

| Series | Example | Job |
|---|---|---|
| **Pager vs. phone** | An old pager blinking, lost, battery dead → the guest's phone ringing "Deine Bestellung ist fertig! #42" | The core pitch |
| **In 3 steps** | Type the number → guest scans → "Fertig!", as a 10-second demo | Show how simple it is |
| **Feature spotlight** | One per reel: stamp card, Google reviews, TV pickup screen, menu by QR, stats, own logo and colours | Show the extras |
| **Fact card** | "0 € Hardware", "10 Sekunden pro Bestellung", "4 Sprachen", "keine Kundendaten" | Short, shareable |
| **For your business** | "Für Dönerläden", "Für Bäckereien", "Für Foodtrucks", "Für Bubble Tea" | Reach each type of owner |
| **Owner pain** | "Wieder ein Pager weg?", "Gäste stehen am Tresen und warten?" | Hook first, then the fix |

- **Content bank:** about 60 reel scripts written up front (two months at one a day), each with: series, German hook,
  scenes, German voice-over text, German caption, English and Arabic caption, 3–5 hashtags
  (`#gastronomie #imbiss #döner #restaurant #gastro` style). Claims are checked against the live website
  (`src/locales/de/marketing.json` in the YourTurn repo) so nothing is promised that the product does not do.
- **Rhythm:** 1 reel a day at **15:00 Berlin time** (the quiet hour between lunch and dinner). Germany switches to
  summer time; the slot follows Europe/Berlin, not Tunisia time.
- **Review:** the Claude routine checks rendering like it does for Tilawah Sakina; the owner can overrule anything
  in the panel. A page never posts something that was not approved.
- **Later:** a weekly routine writes new scripts from what performed best (views, saves, profile visits).

## 5. How it gets made: approaches considered

1. **Separate copy of Reel Studio for YourTurn** (new repo, new panel). Fast to start, but two of everything to
   keep working, and the owner asked for one platform. Rejected.
2. **Full rewrite of Reel Studio into a generic multi-page engine first, then add YourTurn.** Cleanest end state,
   but it touches every working part of @tilawah.sakina before any YourTurn reel exists. Rejected as too risky.
3. **Pages inside the same Reel Studio, added beside what works (chosen, my call).** A "page" becomes a
   first-class idea (its own config, queue, schedule, Instagram token, reel makers). @tilawah.sakina stays on
   its current files as the default page and keeps running untouched; YourTurn is the first page built on the new
   page-aware paths. Tilawah can move onto them later, when it's safe.

## 6. Design

### 6.1 Pages
- `pages/<page_id>/page.json`: handle, display name, timezone (`Europe/Berlin` for YourTurn), posting slots
  (`{"15:00": "yourturn"}`), language, brand colours, caption languages (`["de", "en", "ar"]`).
- Per-page state: `state/pages/yourturn/queue.json` (same item shape as today's queue, plus `page`).
  Tilawah keeps `state/queue.json` (page id `tilawah`).
- Per-page GitHub release for files: `yourturn-queue` (videos, previews, covers), so clean-ups never mix pages.
- Per-page Instagram secrets: `IG_USER_ID_YOURTURN`, `IG_ACCESS_TOKEN_YOURTURN` in GitHub (and in Vercel for the
  panel's stats). Tilawah keeps `IG_USER_ID` / `IG_ACCESS_TOKEN`.

### 6.2 Making a YourTurn reel
- **Renderer (my call):** each scene is an HTML/CSS template in YourTurn's look (Plus Jakarta / system sans, brand
  orange, phone and counter mockups like the website's). Headless Chromium (Playwright) steps the CSS animations
  frame by frame (Web Animations API `currentTime`), saves PNG frames at 30 fps, 1080×1920; ffmpeg joins them with
  the audio. This gives web-quality motion that matches the website exactly and is deterministic (the same script
  always renders the same reel).
- **Voice:** edge-tts German voice (`de-DE-ConradNeural` or `de-DE-KatjaNeural`), as already used for the stories.
  Plus small sound effects (the phone "ding" when an order is ready). No music in v1.
- **Subtitles:** burned in, large, synced to the voice-over word timings edge-tts returns.
- **Cover:** first strong frame with the hook in large text (the grid should read like a series).
- **Checks** (automatic, before review): 9–30 s length, 1080×1920, audio present, no text outside the safe area
  (Instagram's UI covers the bottom ~20% and the right edge), caption ≤ 2,200 chars and ≤ 5 hashtags.
- **Preview** for review: the same 6-frame contact sheet as today.

### 6.3 Posting
- `post.yml` / `post-at.yml` learn a `page` input. Each page's slots get their own Vercel triggers
  (on time + retries, the same 5 tries in 3 hours). Posting uses the page's own token and release.
- `generate.yml` learns a `page` input; YourTurn renders from the content bank (next unused script) and keeps
  a stock of about 5 approved reels.

### 6.4 Panel
- A **page switcher** in the top bar (where the @tilawah.sakina link is today). Every page (overview, queue,
  review, posted, analytics, not posted) shows the chosen page. The choice is remembered on the device.
- Tilawah-only parts (Every Friday, stories, Asma, quiz) appear only on the Tilawah page.
- YourTurn analytics adds sign-ups from Instagram if the YourTurn backend can report them (UTM source on
  sign-up/contact); otherwise views, saves, profile visits and link clicks from Instagram insights.

### 6.5 Claude review routine
- A second routine (or a page section in the current prompt) for YourTurn: checks German text renders correctly,
  nothing is cut off or under Instagram's UI area, the ending card is present, the caption has DE + EN + AR and no
  claim missing from the website. Arabic in the caption must read right to left without broken letters.

## 7. Constraints

- @tilawah.sakina must keep posting every slot during the whole build (no shared-file breakage; test with
  dry runs).
- The Instagram account must be Business and connected to the same Meta app; the owner creates the token (Claude
  never handles tokens).
- Vercel cron limit and GitHub Actions minutes are shared by both pages.
- German law: the page must have an Impressum reachable from the profile (the website's Impressum, via the link).

## 8. Left to the builder

Exact template designs, voice choice between the two German voices, the first 60 scripts, file layout inside
`pages/yourturn/`, and the order of build steps (renderer first, then posting, then panel).

## 9. Proposed next projects (not in this build)

- **Direct outreach**, the fastest route to clients for a B2B product: a list of counter-service restaurants
  in one city from Google Maps, then personal Instagram DMs and walk-in visits with a printed QR poster.
  Cold email/calls to businesses are restricted in Germany (UWG §7), so outreach must stay within the rules.
- **Separate English and Arabic reels** for Europe and Arabic-speaking audiences, once the German page shows what
  works.
