import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, CalendarDays, CheckCircle2, ExternalLink, Heart, Inbox, Link2, Loader2, MessageCircle, RefreshCw, Send, Sparkles, Trophy, Undo2, Wand2, XCircle, Eye } from 'lucide-react';
import { Badge, Empty, FilterTabs, INPUT, KpiCard, PageHeader, Panel, Skeleton, ago, int } from '../admin/ui';
import { cn } from '../admin/cn';
import { BTN_BAD, BTN_MAIN, BTN_SOFT, MediaPreview, PostBadges, PostCard, PostText, mainFile, useCopy } from './PostCard';
import { FORMAT_LABEL, KIND_LABEL, WEEKDAYS, dayLabel, fileUrl, score, useLi, useLiAct, type LiItem, type LiState } from './liApi';

function Loading() {
  return <div className="grid gap-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-72" /></div>;
}

const posted = (s: LiState) => s.items.filter((i) => i.status === 'posted');
const planned = (s: LiState) => s.items.filter((i) => i.status === 'approved').sort((a, b) => (a.planned ?? '9').localeCompare(b.planned ?? '9'));

/** Paste the post link after posting it by hand: the item becomes "posted" and its stats are read from then on. */
function LinkForm({ it, done }: { it: LiItem; done?: () => void }) {
  const act = useLiAct((a) => (a.type === 'posted' ? 'Marked as posted. Stats are read every day.' : 'Saved'));
  const [url, setUrl] = useState(it.url ?? '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate({ type: 'posted', id: it.id, url: url.trim() }, { onSuccess: () => done?.() });
  };
  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-2 sm:flex-row">
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste the post link: linkedin.com/posts/…" className={INPUT} inputMode="url" />
      <button type="submit" disabled={!url.trim() || act.isPending} className={cn(BTN_MAIN, 'h-10 shrink-0 justify-center')}>
        {act.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} I posted it
      </button>
    </form>
  );
}

// ---------- Today ----------
export function TodayPage() {
  const { data: s } = useLi();
  const nav = useNavigate();
  const act = useLiAct('Making posts on GitHub: they show up in Review in a few minutes');
  const copy = useCopy();
  if (!s) return <Loading />;
  const plan = planned(s);
  const due = plan.filter((i) => i.planned && i.planned <= s.today);
  const today = due[0];
  const next = plan.find((i) => !i.planned || i.planned > s.today);
  const done = posted(s);
  const noLink = s.items.filter((i) => i.status === 'posted' && !i.url);
  const pending = s.items.filter((i) => i.status === 'pending').length;
  const reactions = done.reduce((n, i) => n + (i.reactions ?? 0), 0);
  const comments = done.reduce((n, i) => n + (i.comments ?? 0), 0);
  const best = [...done].sort((a, b) => score(b) - score(a))[0];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Today" text={`Posting days: ${s.config.days.map((d) => WEEKDAYS[d - 1]).join(', ')} at ${s.config.time} (Berlin)${s.config.start > s.today ? ` · first post ${dayLabel(s.config.start)}` : ''}.`}
        actions={plan.length + pending < 3 ? (
          <button type="button" onClick={() => act.mutate({ type: 'make', count: 3 })} disabled={act.isPending} className={BTN_MAIN}><Wand2 className="h-3.5 w-3.5" />Make 3 more posts</button>
        ) : undefined} />

      {today ? (
        <Panel title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent" />Post this today{today.planned! < s.today ? ` (planned ${dayLabel(today.planned)})` : ''}</span>}>
          <div className="grid gap-5 md:grid-cols-[260px_1fr]">
            <MediaPreview s={s} it={today} className="mx-auto w-full max-w-[280px]" />
            <div className="flex min-w-0 flex-col gap-4">
              <div><h3 className="text-lg font-semibold tracking-tight">{today.title}</h3><div className="mt-1.5"><PostBadges it={today} /></div></div>
              <ol className="flex flex-col gap-3 text-sm">
                {mainFile(today) && <li className="flex flex-wrap items-center gap-2"><Step n={1} /><a href={fileUrl(s, mainFile(today))} download className={BTN_SOFT}>Download the {today.format === 'carousel' ? 'PDF' : today.format}</a></li>}
                <li className="flex flex-wrap items-center gap-2"><Step n={2} /><button type="button" onClick={() => copy(today.text, 'Post text')} className={BTN_SOFT}>Copy the text</button></li>
                <li className="flex flex-wrap items-center gap-2"><Step n={3} /><a href="https://www.linkedin.com/feed/?shareActive=true" target="_blank" rel="noreferrer" className={BTN_SOFT}>Open LinkedIn <ExternalLink className="h-3 w-3" /></a>
                  <span className="text-xs text-ink-mute">paste the text{today.format === 'carousel' ? ', add the PDF as a document and give it a title' : mainFile(today) ? ', add the file' : ''}, post</span></li>
                {today.comment && <li className="flex flex-wrap items-center gap-2"><Step n={4} /><button type="button" onClick={() => copy(today.comment, 'First comment')} className={BTN_SOFT}>Copy the first comment</button><span className="text-xs text-ink-mute">post it under your post right away</span></li>}
                <li className="flex flex-col gap-2"><span className="flex items-center gap-2"><Step n={today.comment ? 5 : 4} /><span className="text-xs text-ink-mute">On the post: ⋯ → Copy link to post, then paste it here</span></span><LinkForm it={today} /></li>
              </ol>
              <details className="rounded-lg border border-paper-line p-3"><summary className="cursor-pointer text-xs font-semibold text-ink-soft">See the text</summary><div className="mt-2"><PostText it={today} /></div></details>
            </div>
          </div>
        </Panel>
      ) : (
        <Panel>
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <CalendarDays className="h-8 w-8 text-ink-mute" />
            <p className="font-medium">Nothing to post today.</p>
            <p className="text-sm text-ink-soft">{next ? `Next: “${next.title}” on ${dayLabel(next.planned)}.` : pending ? `${pending} post${pending > 1 ? 's' : ''} wait for your OK in Review.` : 'No post is planned. Make new posts or approve some in Review.'}</p>
          </div>
        </Panel>
      )}

      {noLink.length > 0 && (
        <Panel title="Posted, but the link is missing">
          {noLink.map((i) => <div key={i.id} className="flex flex-col gap-2 py-2"><p className="text-sm font-medium">{i.title}</p><LinkForm it={i} /></div>)}
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard icon={Send} label="Posts published" value={done.length} onClick={() => nav('/posted')} />
        <KpiCard icon={Heart} label="Reactions" value={reactions} tone="red" delay={0.05} onClick={() => nav('/analytics')} />
        <KpiCard icon={MessageCircle} label="Comments" value={comments} tone="blue" delay={0.1} onClick={() => nav('/analytics')} />
        <KpiCard icon={CalendarDays} label="Planned" value={plan.length} tone="violet" delay={0.15} footer={pending ? `${pending} waiting in Review` : undefined} onClick={() => nav('/plan')} />
      </div>
      {best && score(best) > 0 && (
        <Panel title={<span className="flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-500" />Best post so far</span>}>
          <p className="text-sm font-medium">{best.title}</p>
          <p className="mt-1 text-xs text-ink-soft">{best.reactions ?? 0} reactions · {best.comments ?? 0} comments · {KIND_LABEL[best.kind]} · {FORMAT_LABEL[best.format]}</p>
        </Panel>
      )}
    </div>
  );
}

const Step = ({ n }: { n: number }) => <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">{n}</span>;

// ---------- Review ----------
export function ReviewPage() {
  const { data: s } = useLi();
  const act = useLiAct((a) => (a.type === 'approve' ? 'Approved: it got the next free posting day' : a.type === 'reject' ? 'Rejected' : 'Done'));
  if (!s) return <Loading />;
  // in the order of the bank (li-001, li-002 ...): approving gives the next free day, so the order of the series stays
  const items = s.items.filter((i) => i.status === 'pending').sort((a, b) => a.post.localeCompare(b.post, 'en', { numeric: true }));
  const rejected = s.items.filter((i) => i.status === 'rejected').slice(-5).reverse();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Review" text="Read each post. Approve it and it gets the next free posting day. You can edit the text first." />
      {items.length === 0 ? <Panel><Empty icon={Inbox} text="Nothing waits for your OK." /></Panel> : items.map((it) => (
        <PostCard key={it.id} s={s} it={it} tools={false} actions={<>
          <button type="button" onClick={() => act.mutate({ type: 'approve', id: it.id })} className={BTN_MAIN}><CheckCircle2 className="h-3.5 w-3.5" />Approve</button>
          <button type="button" onClick={() => { const note = window.prompt('Why not? (helps the next posts)'); if (note !== null) act.mutate({ type: 'reject', id: it.id, note: note || 'not good enough' }); }} className={BTN_BAD}><XCircle className="h-3.5 w-3.5" />Reject</button>
        </>} />
      ))}
      {rejected.length > 0 && (
        <Panel title="Rejected lately">
          {rejected.map((it) => (
            <div key={it.id} className="flex items-center gap-3 border-t border-paper-line py-2 first:border-0">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{it.title}</p><p className="truncate text-xs text-ink-mute">{it.review}</p></div>
              <button type="button" onClick={() => act.mutate({ type: 'requeue', id: it.id })} className={BTN_SOFT}><Undo2 className="h-3.5 w-3.5" />Back to review</button>
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}

// ---------- Plan ----------
export function PlanPage() {
  const { data: s } = useLi();
  const act = useLiAct('Saved');
  if (!s) return <Loading />;
  const items = planned(s);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Plan" text="Approved posts in the order they go out. Change a day, or send a post back to Review." />
      {items.length === 0 ? <Panel><Empty icon={CalendarDays} text="No approved posts. Approve some in Review." /></Panel> : items.map((it) => (
        <PostCard key={it.id} s={s} it={it} actions={<>
          <label className="flex items-center gap-2 text-xs text-ink-soft">Day
            <input type="date" value={it.planned ?? ''} min={s.today} onChange={(e) => e.target.value && act.mutate({ type: 'plan', id: it.id, date: e.target.value })}
              className="h-9 rounded-lg border border-paper-line bg-paper px-2 text-sm text-ink" />
          </label>
          <button type="button" onClick={() => act.mutate({ type: 'requeue', id: it.id })} className={BTN_SOFT}><Undo2 className="h-3.5 w-3.5" />Back to review</button>
        </>} />
      ))}
    </div>
  );
}

// ---------- Posted ----------
function ViewsForm({ it }: { it: LiItem }) {
  const act = useLiAct('Views saved');
  const [v, setV] = useState(it.views != null ? String(it.views) : '');
  return (
    <form onSubmit={(e) => { e.preventDefault(); act.mutate({ type: 'views', id: it.id, views: Number(v) }); }} className="flex items-center gap-2">
      <input value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Views" className="h-9 w-24 rounded-lg border border-paper-line bg-paper px-2 text-sm" />
      <button type="submit" disabled={!v} className={BTN_SOFT}><Eye className="h-3.5 w-3.5" />Save views</button>
    </form>
  );
}

export function PostedPage() {
  const { data: s } = useLi();
  const act = useLiAct((a) => (a.type === 'refresh' ? 'Numbers updated' : 'Done'));
  if (!s) return <Loading />;
  const items = posted(s).sort((a, b) => (b.posted ?? '').localeCompare(a.posted ?? ''));
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Posted" text={`Reactions and comments are read every day from the public post page, without logging in.${s.stats_run ? ` Last check ${ago(s.stats_run.at)}.` : ''} Views only you can see: type them in if you like (optional).`} />
      {s.stats_run && s.stats_run.blocked > 0 && s.stats_run.read === 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">The last check could not read the numbers (LinkedIn showed a sign-in page). Use “Update numbers” on a post, or try again later.</p>
      )}
      {items.length === 0 ? <Panel><Empty icon={Send} text="Nothing posted yet." /></Panel> : items.map((it) => (
        <Panel key={it.id}>
          <div className="grid gap-4 md:grid-cols-[140px_1fr]">
            <MediaPreview s={s} it={it} className="mx-auto w-full max-w-[160px]" />
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1"><h3 className="font-semibold">{it.title}</h3><p className="text-xs text-ink-mute">Posted {it.posted ? ago(it.posted) : ''}</p></div>
                {it.url && <a href={it.url} target="_blank" rel="noreferrer" className={BTN_SOFT}>Open on LinkedIn <ExternalLink className="h-3 w-3" /></a>}
              </div>
              <PostBadges it={it} />
              <div className="flex flex-wrap gap-4 text-sm">
                <span className="flex items-center gap-1.5"><Heart className="h-4 w-4 text-red-500" /><b className="num">{int.format(it.reactions ?? 0)}</b> reactions</span>
                <span className="flex items-center gap-1.5"><MessageCircle className="h-4 w-4 text-blue-500" /><b className="num">{int.format(it.comments ?? 0)}</b> comments</span>
                {it.views != null && <span className="flex items-center gap-1.5"><Eye className="h-4 w-4 text-ink-mute" /><b className="num">{int.format(it.views)}</b> views</span>}
              </div>
              {!it.url ? <LinkForm it={it} /> : (
                <div className="flex flex-wrap items-center gap-2">
                  <ViewsForm it={it} />
                  <button type="button" onClick={() => act.mutate({ type: 'refresh', id: it.id })} disabled={act.isPending} className={BTN_SOFT}><RefreshCw className={cn('h-3.5 w-3.5', act.isPending && 'animate-spin')} />Update numbers</button>
                  <button type="button" onClick={() => window.confirm('Mark as not posted? It goes back to the plan.') && act.mutate({ type: 'unpost', id: it.id })} className={BTN_SOFT}><Undo2 className="h-3.5 w-3.5" />Not posted</button>
                </div>
              )}
            </div>
          </div>
        </Panel>
      ))}
    </div>
  );
}

// ---------- Analytics ----------
type Group = 'kind' | 'format' | 'project';
export function AnalyticsPage() {
  const { data: s } = useLi();
  const [by, setBy] = useState<Group>('kind');
  const done = useMemo(() => (s ? posted(s).filter((i) => i.url) : []), [s]);
  if (!s) return <Loading />;
  const ranked = [...done].sort((a, b) => score(b) - score(a));
  const groups = new Map<string, LiItem[]>();
  for (const i of done) {
    const k = by === 'kind' ? KIND_LABEL[i.kind] : by === 'format' ? FORMAT_LABEL[i.format] : i.series || i.project || 'No project';
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  const rows = [...groups.entries()].map(([k, list]) => ({ k, n: list.length, avg: list.reduce((n, i) => n + score(i), 0) / list.length }))
    .sort((a, b) => b.avg - a.avg);
  const top = rows[0]?.avg || 1;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Analytics" text="Score = reactions + 3 × comments (a comment says much more than a like). New posts copy what scores best." />
      {done.length === 0 ? <Panel><Empty icon={Activity} text="No numbers yet. They appear a day after your first post." /></Panel> : (<>
        <Panel title="What works best" action={<FilterTabs value={by} onChange={setBy} options={[{ value: 'kind', label: 'Type' }, { value: 'format', label: 'Format' }, { value: 'project', label: 'Project' }]} />}>
          <div className="flex flex-col gap-2.5">
            {rows.map((r) => (
              <div key={r.k} className="flex items-center gap-3 text-sm">
                <span className="w-40 shrink-0 truncate">{r.k}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-alt"><div className="h-full rounded-full bg-accent" style={{ width: `${(100 * r.avg) / top}%` }} /></div>
                <span className="num w-24 shrink-0 text-end text-xs text-ink-soft">{r.avg.toFixed(1)} avg · {r.n}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="All posts by score">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-start text-xs text-ink-mute"><th className="py-2 text-start font-medium">Post</th><th className="font-medium">Score</th><th className="font-medium">Reactions</th><th className="font-medium">Comments</th><th className="font-medium">Views</th></tr></thead>
              <tbody>{ranked.map((i, k) => (
                <tr key={i.id} className="border-t border-paper-line">
                  <td className="py-2 pe-3"><a href={i.url} target="_blank" rel="noreferrer" className="font-medium hover:text-accent">{k === 0 ? '🏆 ' : ''}{i.title}</a><p className="text-xs text-ink-mute">{KIND_LABEL[i.kind]} · {FORMAT_LABEL[i.format]} · {dayLabel(i.planned)}</p></td>
                  <td className="num text-center font-semibold">{score(i)}</td><td className="num text-center">{i.reactions ?? 0}</td><td className="num text-center">{i.comments ?? 0}</td><td className="num text-center">{i.views ?? '–'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
      </>)}
    </div>
  );
}

// ---------- Runs ----------
export function RunsPage() {
  const { data: s } = useLi();
  const act = useLiAct((a) => (a.type === 'make' ? 'Started: new posts appear in Review in a few minutes' : 'Started: numbers update in a minute'));
  const [count, setCount] = useState(3);
  if (!s) return <Loading />;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Workflow runs" text="Making posts (video, PDF) and reading stats run on GitHub." actions={<div className="flex flex-wrap gap-2">
        <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="h-9 rounded-lg border border-paper-line bg-paper px-2 text-sm">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} post{n > 1 ? 's' : ''}</option>)}</select>
        <button type="button" onClick={() => act.mutate({ type: 'make', count })} disabled={act.isPending} className={BTN_MAIN}><Wand2 className="h-3.5 w-3.5" />Make posts</button>
        <button type="button" onClick={() => act.mutate({ type: 'stats' })} disabled={act.isPending} className={BTN_SOFT}><RefreshCw className="h-3.5 w-3.5" />Read stats now</button>
      </div>} />
      <Panel>
        {s.runs.length === 0 ? <Empty icon={Activity} text="No runs yet." /> : s.runs.map((r) => (
          <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 border-t border-paper-line py-2.5 text-sm first:border-0 hover:text-accent">
            <span className="flex-1 font-medium">{r.name}</span>
            <span className="text-xs text-ink-mute">{ago(r.created)}</span>
            <Badge tone={r.status !== 'completed' ? 'amber' : r.conclusion === 'success' ? 'green' : 'red'}>{r.status !== 'completed' ? 'running' : r.conclusion}</Badge>
          </a>
        ))}
      </Panel>
    </div>
  );
}

// ---------- Settings ----------
export function SettingsPage() {
  const { data: s } = useLi();
  const act = useLiAct('Settings saved');
  const [days, setDays] = useState<number[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  if (!s) return <Loading />;
  const d = days ?? s.config.days;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" text="When posts are planned. Changes apply to posts approved from now on." />
      <Panel title="Posting days">
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((w, k) => {
            const on = d.includes(k + 1);
            return <button key={w} type="button" onClick={() => setDays(on ? d.filter((x) => x !== k + 1) : [...d, k + 1].sort())}
              className={cn('h-9 w-14 cursor-pointer rounded-lg border text-sm font-medium', on ? 'border-accent bg-accent/10 text-accent' : 'border-paper-line text-ink-soft')}>{w}</button>;
          })}
        </div>
        <p className="mt-2 text-xs text-ink-mute">Tuesday to Thursday mornings usually reach the most people at work on LinkedIn.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-ink-mute">Time (Berlin)
            <input type="time" value={time ?? s.config.time} onChange={(e) => setTime(e.target.value)} className={INPUT} /></label>
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-ink-mute">No posts before
            <input type="date" value={start ?? s.config.start} onChange={(e) => setStart(e.target.value)} className={INPUT} /></label>
        </div>
        <button type="button" disabled={!d.length} onClick={() => act.mutate({ type: 'settings', days: d, time: time ?? s.config.time, start: start ?? s.config.start })} className={cn(BTN_MAIN, 'mt-4')}>Save</button>
      </Panel>
      <Panel title="How it works">
        <ol className="list-decimal space-y-1.5 ps-5 text-sm text-ink-soft">
          <li>Claude writes the posts from your projects (pages/linkedin/posts.json). <b>Make posts</b> renders their video or PDF on GitHub.</li>
          <li>You approve them in <b>Review</b>; each gets the next free posting day.</li>
          <li>On the day, <b>Today</b> shows what to download and copy. You post it on LinkedIn and paste the link back.</li>
          <li>Every day the numbers are read from the public post page. <b>Analytics</b> shows what works, and the next posts copy it.</li>
        </ol>
      </Panel>
    </div>
  );
}

