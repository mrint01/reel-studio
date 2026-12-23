"""LinkedIn page (Hatem's own profile): written posts -> media -> review in the panel -> posted by hand -> stats.

    python3 make_linkedin.py make [--count N] [--id li-002] [--local]   # render the next bank posts, add them as pending
    python3 make_linkedin.py preview <post_id>                          # render one post into staging/linkedin/preview
    python3 make_linkedin.py stats                                      # read reactions and comments of posted links
    python3 make_linkedin.py write [--count N]                          # ask Claude (local CLI) for the next posts
    python3 make_linkedin.py status

The bank is posts.json (written posts in order). The queue is state/queue.json (the panel edits it too).
Files go to the GitHub release 'linkedin-media'. Nothing here logs in to LinkedIn: stats come from the public post page.
"""
import argparse
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

PAGE = Path(__file__).parent
HERE = PAGE.parent.parent
RENDER = PAGE / "render"
BANK = PAGE / "posts.json"
PROJECTS = PAGE / "projects.json"
QUEUE = PAGE / "state" / "queue.json"
STAGING = HERE / "staging" / "linkedin"
RELEASE = json.loads((PAGE / "page.json").read_text())["release"]
FPS = 30
# seconds a scene stays on screen (a scene's own "dur" wins); a points scene gets more per item
DUR = {"hook": 3.2, "statement": 3.4, "shot": 4.2, "phones": 4.2, "points": 2.0, "stat": 3.2, "stack": 3.4, "compare": 5.0, "end": 3.6}
PER_ITEM = 1.0
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def load(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def bank():
    return json.loads(BANK.read_text())


def queue():
    return load(QUEUE, {"items": []})


# ---------- checks ----------
def text_checks(post):
    """LinkedIn rules of thumb: a short first line (it is all people see before "...more"), under 3000 characters,
    at most 3 hashtags, links only in the first comment (links in the post itself are shown to fewer people)."""
    text = post.get("text", "")
    first = text.split("\n", 1)[0]
    return {
        "hook_under_150": 0 < len(first) <= 150,
        "text_under_3000": len(text) <= 3000,
        "max_3_hashtags": len(re.findall(r"(?<!\w)#\w", text)) <= 3,
        "no_links_in_text": "http" not in text and "www." not in text,
        "has_comment": bool(post.get("comment")) or post.get("kind") == "career",
    }


# ---------- media ----------
def timeline(post):
    t, scenes = 0.0, []
    for s in post.get("scenes", []):
        d = s.get("data", {})
        dur = s.get("dur") or (DUR["points"] + PER_ITEM * len(d.get("items", [])) if s["type"] == "points" else DUR.get(s["type"], 3.5))
        scenes.append({"type": s["type"], "start": round(t, 2), "dur": round(dur, 2), "data": d})
        t += dur
    chip = f"{post['series']} · Part {post['part']}" if post.get("series") else {"tech": "Engineering notes", "career": "Open to work"}.get(post["kind"], "")
    return {"fps": FPS, "total": round(t, 2), "chip": chip, "scenes": scenes}


def node_env():
    """Playwright needs Node 20+. On this PC /usr/bin/node is 18, so the newest nvm Node goes first in PATH."""
    import os
    env = dict(os.environ)
    nvm = sorted((Path.home() / ".nvm/versions/node").glob("v*/bin"), key=lambda p: [int(x) for x in p.parent.name[1:].split(".")])
    if nvm:
        env["PATH"] = f"{nvm[-1]}:{env.get('PATH', '')}"
    return env


def node_render(mode, tl, out):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(tl, f)
    if not (RENDER / "node_modules").exists():
        subprocess.run(["npm", "install", "--no-audit", "--no-fund", "--silent"], cwd=RENDER, check=True, env=node_env())
    subprocess.run(["node", "render.mjs", mode, f.name, str(out)], cwd=RENDER, check=True, env=node_env())
    Path(f.name).unlink()


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height,codec_name:format=duration,size", "-of", "json", str(path)],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def build_media(post, out_dir):
    """Renders the post's files into out_dir. Returns ({role: Path}, checks, stats)."""
    from PIL import Image
    out_dir.mkdir(parents=True, exist_ok=True)
    fmt, files, checks, stats = post["format"], {}, {}, {}
    if fmt == "text" or not post.get("scenes"):
        return files, checks, stats
    tl = {**timeline(post), "swipe": fmt == "carousel"}
    slides = out_dir / "slides"
    node_render("slides", tl, slides)  # every format gets stills: the cover and the panel preview
    pngs = sorted(slides.glob("s*.png"), key=lambda p: int(p.stem[1:]))
    cover = out_dir / "cover.jpg"
    Image.open(pngs[0]).convert("RGB").save(cover, quality=88)
    files["cover"] = cover
    if fmt == "video":
        mp4 = out_dir / "video.mp4"
        node_render("video", tl, mp4)
        info = probe(mp4)
        v = info["streams"][0]
        dur, size = float(info["format"]["duration"]), int(info["format"]["size"]) / 1e6
        checks |= {"size_1080x1350": (v.get("width"), v.get("height")) == (1080, 1350), "h264": v.get("codec_name") == "h264",
                   "length_10_60s": 10 <= dur <= 60, "under_200mb": size < 200}
        stats |= {"duration": round(dur, 1), "size_mb": round(size, 1)}
        files["video"] = mp4
    elif fmt == "carousel":
        pdf = out_dir / "carousel.pdf"
        images = [Image.open(p).convert("RGB") for p in pngs]
        images[0].save(pdf, save_all=True, append_images=images[1:], resolution=100)
        checks |= {"slides_3_12": 3 <= len(pngs) <= 12, "under_100mb": pdf.stat().st_size < 100e6}
        stats |= {"slides": len(pngs)}
        files["pdf"] = pdf
    elif fmt == "image":
        png = out_dir / "image.png"
        shutil.copy(pngs[0], png)
        files["image"] = png
    return files, checks, stats


# ---------- make ----------
def upload(paths):
    if subprocess.run(["gh", "release", "view", RELEASE], capture_output=True, cwd=HERE).returncode != 0:
        subprocess.run(["gh", "release", "create", RELEASE, "--title", "LinkedIn media", "--notes", "Files of the LinkedIn posts (Reel Studio)."], check=True, cwd=HERE)
    subprocess.run(["gh", "release", "upload", RELEASE, *map(str, paths), "--clobber"], check=True, cwd=HERE)


EXT = {"cover": "cover.jpg", "video": "mp4", "pdf": "pdf", "image": "png"}


def cmd_make(args):
    q = queue()
    used = {it["post"] for it in q["items"]}  # a rejected post is made again only with --id
    posts = [p for p in bank() if p["id"] in (args.id or [])] if args.id else [p for p in bank() if p["id"] not in used]
    if not args.id:
        stock = sum(1 for it in q["items"] if it["status"] in ("pending", "approved"))
        posts = posts[:max(0, (args.count or 0) or (6 - stock))]
    if not posts:
        print("nothing to make" + ("" if args.id else ": the bank is used up, run `write` or add posts to posts.json"))
        return
    for post in posts:
        item_id = datetime.now().strftime("%Y%m%d-%H%M%S") + "-linkedin"
        work = STAGING / item_id
        files, checks, stats = build_media(post, work)
        checks |= text_checks(post)
        named = {}
        for role, path in files.items():
            name = f"{item_id}-{EXT[role]}" if role == "cover" else f"{item_id}.{EXT[role]}"
            dest = STAGING / name
            shutil.move(str(path), dest)
            named[role] = dest
        if named and not args.local:
            upload(named.values())
        ok = all(checks.values())
        item = {"id": item_id, "post": post["id"], "kind": post["kind"], "format": post["format"], "project": post.get("project"),
                "series": post.get("series"), "part": post.get("part"), "title": post["title"], "text": post["text"],
                "comment": post.get("comment", ""), "files": {r: p.name for r, p in named.items()}, **stats, "checks": checks,
                "status": "pending" if ok else "rejected", "review": None if ok else "failed automatic checks: " + ", ".join(k for k, v in checks.items() if not v),
                "created": now()}
        q = queue()  # the panel may have changed it while we rendered
        q["items"].append(item)
        save(QUEUE, q)
        shutil.rmtree(work, ignore_errors=True)
        print(f"{item_id}: {post['id']} {post['format']} {'OK' if ok else checks}")
        time.sleep(1)  # ids are per second


def cmd_preview(args):
    post = next((p for p in bank() if p["id"] == args.id), None) or sys.exit(f"no post {args.id}")
    out = STAGING / "preview" / args.id
    shutil.rmtree(out, ignore_errors=True)
    files, checks, stats = build_media(post, out)
    print(json.dumps({"files": {k: str(v) for k, v in files.items()}, "checks": checks | text_checks(post), **stats}, indent=1))


# ---------- stats ----------
def read_public(url, get=None):
    """Reaction and comment counts from the public post page (no login). None when LinkedIn shows a sign-in wall."""
    if get is None:
        def get(u):
            req = urllib.request.Request(u, headers={"User-Agent": UA, "Accept-Language": "en-US,en;q=0.8"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
    page = get(url)
    out = {}
    for m in re.finditer(r'"interactionType":"https?://schema\.org/(\w+)","userInteractionCount":(\d+)', page):
        kind = {"LikeAction": "reactions", "CommentAction": "comments"}.get(m.group(1))
        if kind and kind not in out:
            out[kind] = int(m.group(2))
    for attr, kind in (("data-num-reactions", "reactions"), ("data-num-comments", "comments")):
        if kind not in out and (m := re.search(rf'{attr}="(\d+)"', page)):
            out[kind] = int(m.group(1))
    if not out:
        return None
    out.setdefault("reactions", 0)
    out.setdefault("comments", 0)
    return out


def clean_url(url):
    """The post link without tracking parts; only linkedin.com post links are read."""
    url = html.unescape((url or "").strip()).split("?")[0]
    return url if re.match(r"^https://([a-z]{2,3}\.)?(www\.)?linkedin\.com/(posts|feed/update)/", url) else None


def cmd_stats(args):
    q = queue()
    today = datetime.now(timezone.utc).date().isoformat()
    changed = blocked = 0
    for it in q["items"]:
        url = clean_url(it.get("url"))
        if it["status"] != "posted" or not url:
            continue
        hist = it.setdefault("stats", [])
        if hist and hist[-1]["at"][:10] == today and not args.force:
            continue
        try:
            got = read_public(url)
        except Exception as e:  # one broken link must not stop the others
            print(f"{it['id']}: {type(e).__name__}")
            continue
        if got is None:
            blocked += 1
            print(f"{it['id']}: no numbers on the public page (sign-in wall?)")
            continue
        hist.append({"at": now(), **got})
        it["reactions"], it["comments"] = got["reactions"], got["comments"]
        changed += 1
        print(f"{it['id']}: {got}")
        time.sleep(2)
    q["stats_run"] = {"at": now(), "read": changed, "blocked": blocked}
    save(QUEUE, q)


# ---------- write ----------
def score(it):
    return (it.get("reactions") or 0) + 3 * (it.get("comments") or 0)


def cmd_write(args):
    """Asks Claude (the local Claude Code CLI, as in the job automation) for the next posts, from the project facts,
    the posts so far and what performed best. New posts are added to the end of posts.json."""
    posts, items = bank(), queue()["items"]
    done = sorted((i for i in items if i["status"] == "posted"), key=score, reverse=True)
    perf = "\n".join(f"- {i['title']} ({i['kind']}, {i['format']}): {i.get('reactions', 0)} reactions, {i.get('comments', 0)} comments" for i in done[:15]) or "No posts published yet."
    example = json.dumps(posts[1], ensure_ascii=False)
    prompt = f"""You write LinkedIn posts for Hatem Sfar, a Full-Stack Software Engineer (Java/Spring Boot, React, TypeScript, Node.js,
AWS, React Native, 5+ years, led a team) in Cologne, Germany, on an EU Blue Card, German B1. He needs a job: the posts must make
CTOs, CEOs, tech leads and recruiters at English-speaking companies in Germany notice him. Professional, concrete, English, no hype.

Mix: build (a project series, one feature or decision per part, 3-5 parts, then the next project), tech (an idea for decision makers
told from his own work: AI costs, automation, cloud cost, build vs buy, testing, privacy), career (job search, German journey).
Roughly 40% build, 40% tech, 20% career. Continue the plan from the last posts, never repeat a topic.

Rules for "text": first line is a hook under 150 characters; short paragraphs; facts only from the project facts below, never
invent numbers or users; end with one soft line that he is open to Full-Stack roles in Germany; at most 3 hashtags at the end;
no links (links go in "comment"). formats: video (5-8 scenes), carousel (5-8 scenes, one idea per slide), image (1 scene), text.
Scene types: hook, statement (lines, label, sub), shot (img, frame "browser" or "phone", url, title, caption), phones (imgs 1-3),
points (title, items; "main | small"), stat (value, title, sub), stack (items), compare (title, left, right, before, after), end (cta).
*stars* mark accent words. Images must be paths from the media list.

What performed best so far:
{perf}

Posts already written (ids and titles, in order):
{chr(10).join(f"- {p['id']} {p['kind']} {p.get('series') or ''} {p['title']}" for p in posts)}

Example post (the exact JSON shape):
{example}

Project facts:
{PROJECTS.read_text()}

Media you can use:
{chr(10).join(str(p.relative_to(PAGE / 'media')) for p in sorted((PAGE / 'media').rglob('*.webp')))}

Write the next {args.count} posts. Ids continue after {posts[-1]['id']}."""
    schema = {"type": "object", "required": ["posts"], "properties": {"posts": {"type": "array", "items": {"type": "object"}}}}
    claude = shutil.which("claude") or str(Path.home() / ".local/bin/claude")
    r = subprocess.run([claude, "-p", "--model", args.model, "--output-format", "json", "--json-schema", json.dumps(schema),
                        "--tools", "", "--no-session-persistence"], input=prompt, capture_output=True, text=True, timeout=600)
    answer = json.loads(r.stdout or "{}")
    new = (answer.get("structured_output") or {}).get("posts") or sys.exit(f"Claude gave no posts: {str(answer.get('result') or r.stderr)[:300]}")
    known = {p["id"] for p in posts}
    good = [p for p in new if p.get("id") not in known and p.get("text") and p.get("kind") in ("build", "tech", "career")
            and p.get("format") in ("video", "carousel", "image", "text") and all(text_checks(p).values())]
    save(BANK, posts + good)
    print(f"added {len(good)} of {len(new)} posts: {[p['id'] for p in good]}")


def cmd_status(args):
    q = queue()
    used = {it["post"] for it in q["items"]}
    for st in ("pending", "approved", "posted", "rejected"):
        rows = [i for i in q["items"] if i["status"] == st]
        print(f"{st}: {len(rows)}" + "".join(f"\n  {i['id']} {i['title']} {i.get('planned', '')} {i.get('reactions', '')}" for i in rows))
    print(f"bank: {len(bank())} posts, {len([p for p in bank() if p['id'] not in used])} not made yet")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("make"); m.add_argument("--count", type=int); m.add_argument("--id", action="append"); m.add_argument("--local", action="store_true", help="do not upload")
    sub.add_parser("preview").add_argument("id")
    sub.add_parser("stats").add_argument("--force", action="store_true")
    w = sub.add_parser("write"); w.add_argument("--count", type=int, default=6); w.add_argument("--model", default="opus")
    sub.add_parser("status")
    args = ap.parse_args()
    {"make": cmd_make, "preview": cmd_preview, "stats": cmd_stats, "write": cmd_write, "status": cmd_status}[args.cmd](args)


if __name__ == "__main__":
    main()
