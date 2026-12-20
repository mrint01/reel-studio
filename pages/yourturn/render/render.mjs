// Renders a YourTurn reel timeline to a silent MP4: opens stage.html in headless Chromium, seeks every frame
// and pipes the PNG screenshots into ffmpeg.   node render.mjs <timeline.json> <out.mp4> [--frames t1,t2,...  out_dir]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const [tlPath, out, flag, list, dir] = process.argv.slice(2);
const tl = JSON.parse(readFileSync(tlPath, 'utf8'));
const fps = tl.fps || 30;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(here, 'stage.html')).href);
await page.evaluate((t) => window.loadTimeline(t), tl);

if (flag === '--frames') { // stills only (cover, contact sheet)
  mkdirSync(dir, { recursive: true });
  for (const [i, t] of list.split(',').map(Number).entries()) {
    await page.evaluate((x) => window.seek(x), t);
    await page.screenshot({ path: path.join(dir, `f${i}.png`), type: 'png' });
  }
  await browser.close();
  process.exit(0);
}

const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
const n = Math.round(tl.total * fps);
for (let f = 0; f < n; f++) {
  await page.evaluate((x) => window.seek(x), f / fps);
  const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % 150 === 0) process.stderr.write(`frame ${f}/${n}\n`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await browser.close();
