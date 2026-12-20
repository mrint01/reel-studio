"""YourTurn reels (page @yourturnbell): script -> voice-over (German, English or Arabic) -> animated frames -> MP4 + cover + preview sheet.

    python3 make_yourturn.py <script_id> [--out staging]     # renders one reel, prints its meta as JSON
    python3 make_yourturn.py --list                          # script ids in pages/yourturn/scripts.json

A script (pages/yourturn/scripts.json) is a list of scenes; each scene has a type (see render/stage.js), the German
voice-over `say` (*words* in stars are highlighted in the subtitles) and optional `data` for its visual.
The scene lasts as long as its voice-over (plus a short pause), never less than the type's minimum.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PAGE = Path(__file__).parent          # pages/yourturn
HERE = PAGE.parent.parent             # the repo
RENDER = PAGE / "render"
SCRIPTS = PAGE / "scripts.json"
# one clear male voice per reel language (script field "lang", default de): (edge-tts voice, speed)
VOICES = {"de": ("de-DE-ConradNeural", "+4%"), "en": ("en-US-AndrewNeural", "+2%"), "ar": ("ar-SA-HamedNeural", "+0%")}
FPS = 30
PAUSE = 0.35
MIN_DUR = {"hook": 2.2, "pager": 3.0, "phone_ready": 3.6, "steps": 5.4, "feature": 3.4, "fact": 3.0, "compare": 5.0, "cta": 3.6}
MAX_TOTAL = 30.0
CTA_LINE = {"de": "👉 Kostenlos in der Startphase – Link in der Bio",
            "en": "👉 Free during our launch phase – link in bio",
            "ar": "👆 مجاني خلال مرحلة الإطلاق – الرابط في البايو"}
# voice clean-up: cut rumble and hiss, a little less boom, a little more presence, gentle compression, no clicks
VOICE_FX = ("aresample=48000,highpass=f=85,lowpass=f=11500,equalizer=f=220:t=q:w=1:g=-2,"
            "equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=2.5:attack=6:release=120:makeup=2,"
            "afade=t=in:d=0.02")


def scene_duration(kind, audio):
    """Seconds a scene lasts: its voice-over plus a short pause, at least the type's minimum."""
    return round(max(MIN_DUR.get(kind, 2.5), audio + PAUSE), 2)


def scripts():
    return json.loads(SCRIPTS.read_text())


def find_script(sid):
    for s in scripts():
        if s["id"] == sid:
            return s
    sys.exit(f"no script {sid!r} in {SCRIPTS}")


def lang_of(s):
    return s.get("lang", "de")


def caption(s):
    """The reel's own language first with its call to action, then the other two languages, then up to 5 tags."""
    lang, tags = lang_of(s), " ".join(s.get("tags", [])[:5])
    others = "\n\n".join(f"{k.upper()}: {s['caption_' + k].strip()}" for k in ("de", "en", "ar") if k != lang)
    return f"{s['caption_' + lang].strip()}\n\n{CTA_LINE[lang]}\n\n—\n{others}\n\n{tags}".strip()


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def tts(text, out, lang="de"):
    clean = text.replace("*", "")
    voice, rate = VOICES[lang]
    for _ in range(3):
        r = subprocess.run(["edge-tts", "--voice", voice, f"--rate={rate}", "--text", clean, "--write-media", str(out)],
                           capture_output=True, text=True)
        if r.returncode == 0 and out.exists() and out.stat().st_size > 1000:
            return probe(out)
    sys.exit(f"voice-over failed: {r.stderr[-300:]}")


def node():
    nvm = Path.home() / ".nvm" / "versions" / "node"
    for v in sorted(nvm.glob("v2*"), reverse=True) if nvm.exists() else []:
        return str(v / "bin" / "node")
    return shutil.which("node") or "node"


def ding(out):
    """A short two-tone 'ding' (the phone ringing), made with ffmpeg."""
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    "sine=frequency=1319:duration=0.9", "-f", "lavfi", "-i", "sine=frequency=1760:duration=0.9",
                    "-filter_complex", "[0][1]amix=inputs=2,afade=t=out:st=0.05:d=0.85,volume=0.5", str(out)], check=True)


def ready_times(tl):
    """Seconds where a phone rings (phone_ready / step 3 of steps), for the ding sound."""
    out = []
    for sc in tl["scenes"]:
        if sc["type"] == "phone_ready":
            out.append(sc["start"] + sc["data"].get("readyAt", 0.35) * sc["dur"])
        elif sc["type"] == "steps":
            out.append(sc["start"] + sc["dur"] * 2 / 3 + sc["dur"] / 3 * 0.3)
    return out


def build(s, out_dir):
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="yt-"))
    scenes, t = [], 0.0
    for i, sc in enumerate(s["scenes"]):
        audio = tmp / f"v{i}.mp3"
        a = tts(sc.get("speak") or sc["say"], audio, lang_of(s)) if sc.get("say") else 0.0  # speak: how the voice says it
        dur = scene_duration(sc["type"], a)
        scenes.append({"type": sc["type"], "start": round(t, 2), "dur": dur, "audio": round(a, 2), "say": sc.get("say", ""),
                       "data": sc.get("data", {}), "file": str(audio) if a else None})
        t += dur
    total = round(t, 2)
    if total > MAX_TOTAL:
        sys.exit(f"{s['id']}: {total:.1f}s is longer than {MAX_TOTAL:.0f}s, shorten the voice-over")
    tl = {"fps": FPS, "total": total, "lang": lang_of(s), "scenes": scenes}
    tl_path = tmp / "timeline.json"
    tl_path.write_text(json.dumps(tl, ensure_ascii=False))

    silent = tmp / "silent.mp4"
    subprocess.run([node(), str(RENDER / "render.mjs"), str(tl_path), str(silent)], check=True)

    # voice-over at each scene's start + a ding when a phone rings
    ding_f = tmp / "ding.wav"
    ding(ding_f)
    inputs, parts = [], []
    for sc in scenes:
        if sc["file"]:
            inputs += ["-i", sc["file"]]
            parts.append((len(inputs) // 2 - 1, sc["start"] + 0.1, 1.0, True))
    for r in ready_times(tl):
        inputs += ["-i", str(ding_f)]
        parts.append((len(inputs) // 2 - 1, r, 0.32, False))
    chains = [f"[{k + 1}:a]{VOICE_FX + ',' if fx else 'aresample=48000,'}adelay={int(d * 1000)}|{int(d * 1000)},volume={v}[a{k}]"
              for k, d, v, fx in parts]
    mix = "".join(f"[a{k}]" for k, *_ in parts) + f"amix=inputs={len(parts)}:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:{total}[aout]"
    video = out_dir / f"{s['id']}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(silent), *inputs, "-filter_complex", ";".join(chains + [mix]),
                    "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
                    "-movflags", "+faststart", "-t", str(total), str(video)], check=True)

    # cover (the hook, fully shown) and a 6-frame preview sheet for review
    first = scenes[0]
    stills = [first["start"] + min(first["dur"] - 0.2, 1.6)] + [total * f for f in (0.22, 0.4, 0.58, 0.76, 0.95)]
    subprocess.run([node(), str(RENDER / "render.mjs"), str(tl_path), "-", "--frames", ",".join(f"{x:.2f}" for x in stills), str(tmp / "st")], check=True)
    from PIL import Image
    Image.open(tmp / "st" / "f0.png").convert("RGB").save(out_dir / f"{s['id']}-cover.jpg", quality=92)
    sheet = Image.new("RGB", (6 * 360 + 7 * 12, 640 + 24), (20, 20, 24))
    for i in range(6):
        im = Image.open(tmp / "st" / f"f{i}.png").convert("RGB").resize((360, 640))
        sheet.paste(im, (12 + i * 372, 12))
    sheet.save(out_dir / f"{s['id']}.png")
    shutil.rmtree(tmp, ignore_errors=True)
    return {"id": s["id"], "kind": "yourturn", "page": "yourturn", "title": s["title"], "series": s.get("series"), "lang": lang_of(s),
            "caption": caption(s), "duration": total, "video": str(video), "cover": str(out_dir / f"{s['id']}-cover.jpg"),
            "preview": str(out_dir / f"{s['id']}.png")}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("script", nargs="?")
    ap.add_argument("--out", default=str(HERE / "staging" / "yourturn"))
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.list:
        for s in scripts():
            print(s["id"], "·", s["title"])
        sys.exit(0)
    print(json.dumps(build(find_script(a.script), Path(a.out)), ensure_ascii=False))
