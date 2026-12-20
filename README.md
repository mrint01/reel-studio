# Reel Studio

Makes, checks and posts Instagram Reels automatically, with a console to run it all.
Panel: https://reel-studio-production.vercel.app

Pages (each Instagram account has its own folder under `pages/`):
- **@tilawah.sakina** (`pages/tilawah/`): daily Quran recitation, dua, Asma al-Husna, tasbih, quiz, prophet stories and Friday Al-Kahf.
- **@yourturnbell** (`pages/yourturn/`): German, English and Arabic explainer reels for the YourTurn restaurant pager.

## Folders
```
pipeline.py            shared: queue, checks, posting, Instagram API (RS_PAGE=<page> picks the page, default tilawah)
pages/
  tilawah/             reel makers (make_reel, make_dua, make_asma, make_tasbih, make_quiz, make_story, make_long,
                       weekly, covers...), catalogs, fonts, timings, profile pictures
    state/             queue.json, config.json, daily.json, weekly.json   (committed; the automation edits them)
  yourturn/            page.json, make_yourturn.py, scripts.json, render/ (HTML stage + Playwright)
    state/             queue.json (config.json once changed in the panel)
panel/                 the console (Vercel); panel/profile.json = the admin's name
.github/workflows/     making, posting, stats, Friday Al-Kahf
staging/, local/       work files and old renders (not in git)
```
A new page = a new `pages/<id>/` with its `page.json`, its makers and its `state/`, plus its secrets
`IG_USER_ID_<ID>` / `IG_ACCESS_TOKEN_<ID>`.

## How it works
1. `pipeline.py generate`: renders reels (`pages/tilawah/make_reel.py` = ayahs + recitation, `pages/tilawah/make_tasbih.py` = dhikr counter) into `staging/`, runs automatic checks, and writes a contact sheet per reel.
2. Review: a human or Claude looks at the contact sheet, then runs `pipeline.py approve <id>` (uploads the video to the `queue` release) or `pipeline.py reject <id> --note "..."`.
3. `.github/workflows/post.yml` runs at 09:00 and 19:00 Tunisia time: it picks the next approved reel (alternating ayah/tasbih), hosts it on GitHub Pages, and publishes it through the Instagram API.

Turn automation off by setting `"enabled": false` in `pages/<page>/state/config.json` (or the switch in the panel).

## Secrets (repo Settings, then Secrets and variables, then Actions)
- `IG_USER_ID`: Instagram professional account id
- `IG_ACCESS_TOKEN`: long-lived Instagram token (Instagram API with Instagram Login)

## Sources
Quran text and translation (Sahih International) from api.quran.com. Recitations from everyayah.com. Fonts: Amiri, Amiri Quran, Lora (SIL OFL).

## Reel Studio: the console (panel/) on Vercel
A password-protected dashboard: review reels, see what posts next, posted reels with views and likes, workflow runs, and the automation ON/OFF switch.

Deploy (once, about 5 minutes):
1. **GitHub token for the panel:** github.com → Settings → Developer settings → Fine-grained tokens → Generate new token
   - Repository access: *Only select repositories* → `reel-studio`
   - Permissions: **Contents: Read and write**, **Actions: Read and write** (Metadata read-only is added automatically)
   - Expiration: up to 1 year. Copy the token.
2. **vercel.com** → Add New → Project → import `mrint01/reel-studio`
   - **Root Directory: `panel`** (Framework is detected as Vite)
   - Environment Variables:
     - `PANEL_PASSWORD`: the password you will sign in with
     - `SESSION_SECRET`: any long random text (changing it signs every device out)
     - `GITHUB_TOKEN`: the token from step 1
     - `IG_ACCESS_TOKEN`: optional, the Instagram token, for views and likes
   - Deploy. Every push to `main` redeploys it.

Run it locally: `cd panel && npm install`, then `GITHUB_TOKEN=... PANEL_PASSWORD=... npm run dev:api` in one terminal and `npm run dev` in another.

## Daily flow
| UTC | Tunisia | What |
|---|---|---|
| 05:00 | 06:00 | `generate.yml` tops the queue up to `buffer` reels (status *pending*) |
| 06:00 | 07:00 | Claude routine "Reel Studio – review reels" looks at each preview, approves or rejects |
| 08:00 | 09:00 | `post.yml` posts the next approved reel |
| 18:00 | 19:00 | `post.yml` posts the next approved reel |
