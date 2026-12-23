import { REPO, fail, gh, guard, readBody, readJson, send, updateJson } from './_lib.js';

// The LinkedIn page (Hatem's own profile). Posts are made by pages/linkedin/make_linkedin.py and posted by hand:
// GET  /api/linkedin            -> queue items, settings, latest runs
// POST /api/linkedin {type,...} -> approve, reject, requeue, edit, plan, posted, unpost, views, refresh, chat, make, stats, settings
// chat: saves his message on the post and starts linkedin-chat.yml, where Claude (his Pro plan) changes the post
const QUEUE = 'pages/linkedin/state/queue.json';
const CONFIG = 'pages/linkedin/state/config.json';
const RELEASE = 'linkedin-media';
const ID = /^\d{8}-\d{6}-linkedin$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const POST_URL = /^https:\/\/([a-z]{2,3}\.)?(www\.)?linkedin\.com\/(posts|feed\/update)\/[^\s]+$/;
const DEFAULTS = { enabled: true, days: [2, 3, 4], time: '08:30', start: '2027-01-05' };
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

/** Berlin date (YYYY-MM-DD), ISO weekday (1 = Monday) and HH:MM of a moment. */
function berlin(at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1, hm: `${p.hour}:${p.minute}` };
}

/** The next posting day (Tue/Wed/Thu by default, not before cfg.start) that no approved or posted item uses yet. */
export function nextFree(items, cfg, from = new Date()) {
  const taken = new Set(items.filter((i) => ['approved', 'posted'].includes(i.status) && i.planned).map((i) => i.planned));
  for (let k = 0; k < 120; k++) {
    const b = berlin(new Date(from.getTime() + k * 86400_000));
    if (k === 0 && b.hm >= cfg.time) continue;
    if (cfg.start && b.date < cfg.start) continue;
    if (cfg.days.includes(b.wd) && !taken.has(b.date)) return b.date;
  }
  return null;
}

/** Reaction and comment counts from the public post page (schema.org interactionStatistic). null when hidden. */
export function readCounts(page) {
  const out = {};
  for (const m of page.matchAll(/"interactionType":"https?:\/\/schema\.org\/(\w+)","userInteractionCount":(\d+)/g)) {
    const k = { LikeAction: 'reactions', CommentAction: 'comments' }[m[1]];
    if (k && out[k] === undefined) out[k] = Number(m[2]);
  }
  for (const [attr, k] of [['data-num-reactions', 'reactions'], ['data-num-comments', 'comments']]) {
    const m = page.match(new RegExp(`${attr}="(\\d+)"`));
    if (out[k] === undefined && m) out[k] = Number(m[1]);
  }
  if (out.reactions === undefined && out.comments === undefined) return null;
  return { reactions: out.reactions ?? 0, comments: out.comments ?? 0 };
}

async function fetchCounts(url) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.8' }, signal: AbortSignal.timeout(8000) });
    return r.ok ? readCounts(await r.text()) : null;
  } catch {
    return null;
  }
}

/** Thrown inside the update to stop it without saving (a 400 for the panel). */
class Stop extends Error {}

const dispatch = (workflow, inputs) => gh(`/repos/${REPO}/actions/workflows/${workflow}/dispatches`, { method: 'POST', body: { ref: 'main', inputs } });

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  try {
    if (req.method === 'GET') {
      const [queue, config, panel, runs] = await Promise.all([
        readJson(QUEUE), readJson(CONFIG), readJson('panel/profile.json'), gh(`/repos/${REPO}/actions/runs?per_page=30`),
      ]);
      return send(res, 200, {
        items: queue.data?.items ?? [],
        stats_run: queue.data?.stats_run ?? null,
        config: { ...DEFAULTS, ...(config.data ?? {}) },
        panel: { name: '', ...(panel.data ?? {}) },
        assets: `https://github.com/${REPO}/releases/download/${RELEASE}/`,
        today: berlin().date,
        runs: (runs.workflow_runs ?? []).filter((r) => /linkedin/i.test(r.name)).slice(0, 10).map((r) => ({
          id: r.id, name: r.name, status: r.status, conclusion: r.conclusion, created: r.created_at, url: r.html_url })),
      });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
    const b = await readBody(req);

    if (b.type === 'make') {
      const count = Math.min(6, Math.max(1, Number(b.count) || 3));
      await dispatch('linkedin-make.yml', { count: String(count) });
      return send(res, 200, { ok: true });
    }
    if (b.type === 'stats') {
      await dispatch('linkedin-stats.yml', {});
      return send(res, 200, { ok: true });
    }
    if (b.type === 'settings') {
      const days = Array.isArray(b.days) ? [...new Set(b.days.map(Number).filter((d) => d >= 1 && d <= 7))].sort() : null;
      const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time || '') ? b.time : null;
      const start = b.start === '' ? '' : DAY.test(b.start || '') ? b.start : null;
      await updateJson(CONFIG, (c) => ({ ...DEFAULTS, ...c, ...(days?.length ? { days } : {}), ...(time ? { time } : {}), ...(start !== null ? { start } : {}),
        ...(typeof b.enabled === 'boolean' ? { enabled: b.enabled } : {}) }), 'LinkedIn: settings', DEFAULTS);
      return send(res, 200, { ok: true });
    }

    if (!ID.test(b.id || '')) return send(res, 400, { error: 'unknown post' });
    let counts;
    if (b.type === 'posted' || b.type === 'refresh') {
      const url = b.type === 'posted' ? String(b.url || '').trim().split('?')[0] : null;
      if (b.type === 'posted' && !POST_URL.test(url)) return send(res, 400, { error: 'Paste the link of the LinkedIn post (linkedin.com/posts/... or /feed/update/...).' });
      if (url) counts = await fetchCounts(url);
    }
    const { data: cfgData } = await readJson(CONFIG);
    const cfg = { ...DEFAULTS, ...(cfgData ?? {}) };
    const stop = (msg) => { throw new Stop(msg); };
    try {
    await updateJson(QUEUE, (q) => {
      const it = q.items.find((i) => i.id === b.id);
      if (!it) stop('This post is gone. Reload the page.');
      const stamp = new Date().toISOString().replace(/\.\d+Z$/, '+00:00');
      switch (b.type) {
        case 'approve':
          it.status = 'approved'; it.reviewed = stamp; it.review = null;
          it.planned = nextFree(q.items.filter((i) => i.id !== it.id), cfg);
          break;
        case 'reject':
          it.status = 'rejected'; it.reviewed = stamp; it.review = String(b.note || 'rejected').slice(0, 300); delete it.planned;
          break;
        case 'requeue':
          it.status = 'pending'; it.review = null; delete it.planned;
          break;
        case 'edit':
          if (typeof b.text === 'string') {
            if (b.text.length > 3000) stop('LinkedIn allows 3000 characters.');
            it.text = b.text;
          }
          if (typeof b.comment === 'string') it.comment = b.comment.slice(0, 1250);
          it.edited = stamp;
          break;
        case 'plan':
          if (!DAY.test(b.date || '')) stop('Pick a day.');
          it.planned = b.date;
          break;
        case 'posted':
          it.status = 'posted'; it.posted = stamp; it.url = String(b.url).trim().split('?')[0];
          it.planned = it.planned || berlin().date;
          if (counts) { it.reactions = counts.reactions; it.comments = counts.comments; (it.stats ??= []).push({ at: stamp, ...counts }); }
          break;
        case 'unpost':
          it.status = 'approved'; delete it.posted; delete it.url;
          break;
        case 'views': {
          const v = Number(b.views);
          if (!Number.isFinite(v) || v < 0 || v > 1e8) stop('Type the number of views (impressions).');
          it.views = Math.round(v); it.views_at = stamp;
          break;
        }
        case 'chat': {
          const text = String(b.text || '').trim();
          if (!text) stop('Write what Claude should do.');
          if (text.length > 1000) stop('Keep the message under 1000 characters.');
          const last = it.chat?.at(-1);
          const busy = it.chat_state === 'working' && last && Date.now() - Date.parse(last.at) < 25 * 60_000; // after 25 min it counts as stuck
          if (busy) stop('Claude is still working on your last message.');
          (it.chat ??= []).push({ role: 'you', text, at: stamp });
          it.chat_state = 'working';
          break;
        }
        case 'refresh':
          if (counts) { it.reactions = counts.reactions; it.comments = counts.comments; (it.stats ??= []).push({ at: stamp, ...counts }); }
          else stop('LinkedIn did not show the numbers right now. The daily check tries again.');
          break;
        default:
          stop('unknown action');
      }
      return q;
    }, `LinkedIn: ${b.type} ${b.id}`, { items: [] });
    } catch (e) {
      if (e instanceof Stop) return send(res, 400, { error: e.message });
      throw e;
    }
    if (b.type === 'chat') {
      try {
        await dispatch('linkedin-chat.yml', { id: b.id });
      } catch (e) {
        await updateJson(QUEUE, (q) => {
          const it = q.items.find((i) => i.id === b.id);
          if (it) { it.chat_state = 'failed'; (it.chat ??= []).push({ role: 'claude', text: 'The workflow could not be started. Try again in a minute.', at: new Date().toISOString() }); }
          return q;
        }, `LinkedIn: chat failed ${b.id}`, { items: [] });
        throw e;
      }
    }
    return send(res, 200, { ok: true, counts: counts ?? null });
  } catch (e) {
    fail(res, e);
  }
}
