# YourTurn page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make German YourTurn reels automatically and post them to @yourturnbell from Reel Studio, next to @tilawah.sakina.

**Architecture:** A YourTurn reel is a script (JSON) of scenes. `make_yourturn.py` voices each scene with edge-tts,
then `render.mjs` opens `stage.html` in headless Chromium, calls `window.seek(t)` for every frame (30 fps,
1080×1920) and pipes PNGs into ffmpeg; the voice track is mixed in. Pages become first-class in the pipeline:
`pages/<id>/page.json` + `state/pages/<id>/queue.json`; Tilawah stays on its current files as page `tilawah`.

**Tech Stack:** Python 3 (pipeline), Node 18 + Playwright 1.64 (Chromium) for frames, ffmpeg, edge-tts
(`de-DE-ConradNeural`), plain HTML/CSS/JS for scenes (IBM Plex Sans, YourTurn orange #c2410c), React panel.

**Spec:** `docs/superpowers/specs/2026-12-20-yourturn-page-design.md`

## Global Constraints

- @tilawah.sakina keeps posting every slot; no change to its files' shape (`state/queue.json`, slots, workflows' defaults).
- Reels: 1080×1920, 30 fps, 9–30 s, German voice + burned-in German subtitles, ending card "Kostenlos in der Startphase · yourturnbell.com".
- Text stays inside the safe area: top 220 px and bottom 420 px and right 140 px are kept free of key text (Instagram UI).
- Caption: German first, then English, then Arabic; at most 5 hashtags; only claims found on the live website copy (`YourTurn/src/locales/de/marketing.json`). Never claim POS integration, paid plans, or locked-screen iPhone alerts.
- German uses "du" like the website.
- Slot: 15:00 Europe/Berlin daily, own Vercel triggers, 5 tries in 3 hours.
- Instagram secrets for the page: `IG_USER_ID_YOURTURN`, `IG_ACCESS_TOKEN_YOURTURN`. Files release: `yourturn-queue`.

## Review Focus

- A scene whose voice-over is longer than its animation: the scene must stretch to the audio, never cut the voice (test: duration = max(min_dur, audio + 0.35 s)).
- Long German words in subtitles (e.g. "Benachrichtigung"): must wrap inside 860 px, never overflow (check frames).
- Arabic caption: must stay valid UTF-8 right-to-left text, no broken letters (caption check rejects U+FFFD).
- A script used twice: the generator picks the next unused script id; reusing one is an error unless the bank is exhausted (then restart from the best performers, logged).
- Daylight saving: 15:00 Berlin is 14:00 UTC in winter and 13:00 UTC in summer; slot code computes in Europe/Berlin.

---

### Task 1: Scene stage and frame renderer

**Files:**
- Create: `pages/yourturn/render/stage.html`, `pages/yourturn/render/stage.js`, `pages/yourturn/render/stage.css`, `pages/yourturn/render/fonts/*.woff2`
- Create: `pages/yourturn/render/render.mjs`, `pages/yourturn/render/package.json` (playwright 1.64.1)

**Interfaces:**
- Produces: `node render.mjs <timeline.json> <out_video_noaudio.mp4>`; timeline = `{fps, scenes:[{type, start, dur, data, subtitle}], total}`. Stage exposes `window.loadTimeline(obj)` and `window.seek(seconds)`.
- Scene types: `hook`, `pager`, `phone_ready`, `steps`, `feature` (data.kind: stamp|reviews|tv|menu|stats|brand|languages|nodata), `fact`, `compare`, `cta`.

- [ ] Render a 3-scene test timeline to frames; check 6 frames by eye (text inside safe area, no overflow).
- [ ] Commit.

### Task 2: Reel maker and content bank

**Files:**
- Create: `make_yourturn.py` (script → timeline → mp4 + cover + preview sheet), `pages/yourturn/scripts.json`, `pages/yourturn/page.json`

**Interfaces:**
- Produces: `python3 make_yourturn.py <script_id> --out staging/` → `<id>.mp4`, `<id>-cover.jpg`, `<id>.png` (6-frame sheet), and prints JSON meta `{id, kind:"yourturn", title, caption, duration, script}`.
- `scripts.json`: `[{id, series, title, scenes:[{type, say, data}], caption_de, caption_en, caption_ar, tags}]`.

- [ ] Unit check: `scene_duration(min_dur=2.0, audio=3.1) == 3.45`.
- [ ] Write 14 scripts first (two weeks), then the rest of the 60.
- [ ] Render reels 1–3, look at sheets, fix, commit.

### Task 3: Pages in the pipeline

**Files:**
- Modify: `pipeline.py` (page-aware queue path, slots per page in its timezone, `generate --page`, `next --page`, `post --page` using page secrets and release)
- Modify: `.github/workflows/generate.yml`, `post.yml`, `post-at.yml` (input `page`, default `tilawah`)
- Modify: `panel/vercel.json`, `panel/api/tick.js` (YourTurn triggers: on time 15:00 Berlin + retries)

- [ ] Dry-run Tilawah `next --due --dry` unchanged; dry-run YourTurn `next --page yourturn --due --dry`.
- [ ] Commit.

### Task 4: Panel page switcher

**Files:**
- Modify: `panel/api/state.js`, `panel/api/action.js`, `panel/api/video.js` (page param), `panel/src/admin/AdminLayout.tsx` (switcher), pages that list items.

- [ ] Build passes; Tilawah view unchanged; YourTurn view lists its queue.
- [ ] Commit.

### Task 5: Review routine

- [ ] Add a YourTurn section to the routine (or a second routine at 15 min later) with the YourTurn checks from the spec.
