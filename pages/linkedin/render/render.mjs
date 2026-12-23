// Renders a LinkedIn post's timeline (stage.html, 1080x1350) with headless Chromium.
//   node render.mjs video  <timeline.json> <out.mp4>     silent H.264 MP4, every frame seeked and piped into ffmpeg
//   node render.mjs slides <timeline.json> <out_dir>     one PNG per scene: s1.png, s2.png ... (carousel, image, covers)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const [mode, tlPath, out] = process.argv.slice(2);
const tl = { ...JSON.parse(readFileSync(tlPath, 'utf8')), mode: mode === 'slides' ? 'slides' : 'video' };
const fps = tl.fps || 30;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(here, 'stage.html')).href);
await page.evaluate((t) => window.loadTimeline(t), tl);

if (tl.mode === 'slides') {
  mkdirSync(out, { recursive: true });
  for (let i = 0; i < tl.scenes.length; i++) {
    await page.evaluate((x) => window.seek(x), i);
    await page.screenshot({ path: path.join(out, `s${i + 1}.png`), type: 'png' });
  }
} else {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-r', String(fps), out],
  { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(tl.total * fps);
  for (let f = 0; f < n; f++) {
    await page.evaluate((x) => window.seek(x), f / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 150 === 0) process.stderr.write(`frame ${f}/${n}\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
}
await browser.close();
