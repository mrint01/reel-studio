import { REPO, assetsOf, fail, gh, guard, pageOf, readJson, send } from './_lib.js';

/** Everything the panel shows: queue, settings, latest workflow runs. */
export default async function handler(req, res) {
  if (!guard(req, res)) return;
  const P = pageOf(req);
  const ASSETS = assetsOf(P);
  const tilawah = P.id === 'tilawah';
  try {
    const [queue, config, panel, runs, progress, weekly, posting] = await Promise.all([
      readJson(P.queue),
      readJson(P.config),
      readJson('state/panel.json'),
      gh(`/repos/${REPO}/actions/runs?per_page=20`),
      // live render progress, written by pipeline.py into the release while it works
      fetch(`${ASSETS}progress.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      tilawah ? readJson('state/weekly.json') : { data: null },
      // live progress of a post ("Publish now" / the scheduled slots), written by pipeline.py into the release
      fetch(`${ASSETS}posting.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    // runs of this page only: YourTurn has its own reel making; posting runs say their page in their title
    const mine = (r) => (r.name === 'Generate reels (YourTurn)') === !tilawah
      && (r.name !== 'Post next reel' || /yourturn/i.test(r.display_title || '') === !tilawah);
    send(res, 200, {
      page: P.id,
      repo: REPO,
      assets: ASSETS,
      items: queue.data?.items ?? [],
      slots: queue.data?.slots ?? {},
      config: tilawah ? { enabled: true, buffer_days: 3, reciters: { 'Mishary Alafasy': 'Alafasy_128kbps', 'Maher Al-Muaiqly': 'quranicaudio/maher_256', 'Yasser Al-Dosari': 'Yasser_Ad-Dussary_128kbps' }, ...(config.data ?? {}) } : { enabled: true, buffer_days: 5, reciters: {}, ...(config.data ?? {}) },
      panel: { name: '', ...(panel.data ?? {}) },
      instagram: Boolean(process.env[P.token]),
      progress,
      posting,
      // reels posted again every week (Friday Al-Kahf); their files are in the 'weekly' release
      weekly: { assets: `https://github.com/${REPO}/releases/download/weekly/`, items: weekly.data?.items ?? [], posted: weekly.data?.posted ?? [] },
      runs: (runs.workflow_runs ?? []).filter(mine).slice(0, 12).map((r) => ({
        id: r.id, name: r.name, event: r.event, status: r.status, conclusion: r.conclusion,
        created: r.created_at, url: r.html_url, title: r.display_title,
      })),
    });
  } catch (e) {
    fail(res, e);
  }
}
