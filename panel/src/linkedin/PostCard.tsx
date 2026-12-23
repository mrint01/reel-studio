import { useRef, useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Clipboard, Download, FileText, Film, Image as ImageIcon, Loader2, MessageSquare, Pencil, Send, Sparkles, Type, X } from 'lucide-react';
import { Badge } from '../admin/ui';
import { cn } from '../admin/cn';
import { useToast } from '../admin/toast';
import { FORMAT_LABEL, KIND_LABEL, dayLabel, fileUrl, useLiAct, type LiItem, type LiState } from './liApi';

const FORMAT_ICON = { video: Film, carousel: FileText, image: ImageIcon, text: Type };
const KIND_TONE = { build: 'violet', tech: 'blue', career: 'green' } as const;

export function useCopy() {
  const toast = useToast();
  return async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.show(`${what} copied`, { tone: 'success' });
    } catch {
      toast.show('Could not copy. Select the text and copy it by hand.', { tone: 'error' });
    }
  };
}

/** The file to post: the video, the carousel PDF or the image. */
export function mainFile(it: LiItem) {
  return it.files.video ?? it.files.pdf ?? it.files.image;
}

export function MediaPreview({ s, it, className }: { s: LiState; it: LiItem; className?: string }) {
  const cover = fileUrl(s, it.files.cover);
  if (it.format === 'text' || !cover) {
    return <div className={cn('flex aspect-[4/5] items-center justify-center rounded-xl bg-paper-alt text-ink-mute', className)}><Type className="h-8 w-8" /></div>;
  }
  if (it.format === 'video' && it.files.video) {
    // through /api/video: GitHub sends release files as downloads, which iPhone Safari won't play
    return <video src={`/api/video?li=${encodeURIComponent(it.files.video)}`} poster={cover} controls playsInline preload="metadata" className={cn('aspect-[4/5] w-full rounded-xl bg-black object-cover', className)} />;
  }
  if (it.format === 'carousel' && it.files.slides?.length) return <Slides s={s} names={it.files.slides} className={className} />;
  return (
    <div className={cn('relative', className)}>
      <img src={cover} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover" />
      {it.format === 'carousel' && (
        <span className="absolute bottom-2 end-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">{it.slides ?? '?'} slides</span>
      )}
    </div>
  );
}

/** Every carousel slide, swipeable, with arrows and a counter. */
function Slides({ s, names, className }: { s: LiState; names: string[]; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  // arrows step from where the strip really is (swiping moves it too) and jump; a finger swipe stays smooth
  const step = (dir: number) => {
    const el = box.current;
    if (!el) return;
    const n = Math.max(0, Math.min(names.length - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) + dir));
    el.scrollTo({ left: n * el.clientWidth });
    setAt(n);
  };
  const arrow = 'absolute top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 disabled:hidden';
  return (
    <div className={cn('relative', className)} role="group" aria-roledescription="carousel" aria-label={`${names.length} slides`}>
      <div ref={box} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex aspect-[4/5] w-full snap-x snap-mandatory overflow-x-auto rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {names.map((n, k) => (
          <img key={n} src={fileUrl(s, n)} alt={`Slide ${k + 1} of ${names.length}`} loading={k < 2 ? 'eager' : 'lazy'}
            className="h-full w-full shrink-0 snap-center object-cover" />
        ))}
      </div>
      <button type="button" onClick={() => step(-1)} disabled={at === 0} aria-label="Previous slide" className={cn(arrow, 'start-2')}><ChevronLeft className="h-4 w-4" /></button>
      <button type="button" onClick={() => step(1)} disabled={at >= names.length - 1} aria-label="Next slide" className={cn(arrow, 'end-2')}><ChevronRight className="h-4 w-4" /></button>
      <span className="num absolute bottom-2 end-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">{at + 1} / {names.length}</span>
    </div>
  );
}

export function PostBadges({ it }: { it: LiItem }) {
  const Icon = FORMAT_ICON[it.format];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone={KIND_TONE[it.kind]}>{KIND_LABEL[it.kind]}</Badge>
      <Badge><Icon className="h-3 w-3" aria-hidden="true" />{FORMAT_LABEL[it.format]}{it.duration ? ` · ${Math.round(it.duration)} s` : ''}</Badge>
      {it.series && <Badge tone="amber">{it.series} · part {it.part}</Badge>}
      {it.status !== 'pending' && it.planned && <Badge tone="slate">{dayLabel(it.planned)}</Badge>}
    </div>
  );
}

/** Copy / download buttons: everything needed to post it by hand. */
export function PostTools({ s, it }: { s: LiState; it: LiItem }) {
  const copy = useCopy();
  const file = mainFile(it);
  const btn = 'flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-paper-line px-3 text-xs font-medium text-ink-soft hover:border-accent hover:text-accent';
  return (
    <div className="flex flex-wrap gap-2">
      {file && <a href={fileUrl(s, file)} download className={btn}><Download className="h-3.5 w-3.5" aria-hidden="true" />Download {it.format === 'carousel' ? 'PDF' : it.format}</a>}
      <button type="button" onClick={() => copy(it.text, 'Post text')} className={btn}><Clipboard className="h-3.5 w-3.5" aria-hidden="true" />Copy text</button>
      {it.comment && <button type="button" onClick={() => copy(it.comment, 'First comment')} className={btn}><MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />Copy first comment</button>}
    </div>
  );
}

/** The post text, editable in place (saved to the queue; LinkedIn allows 3000 characters). */
export function PostText({ it, editable = true }: { it: LiItem; editable?: boolean }) {
  const act = useLiAct('Saved');
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(it.text);
  const [comment, setComment] = useState(it.comment);
  const [open, setOpen] = useState(false);
  if (edit) {
    return (
      <div className="flex flex-col gap-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={14} maxLength={3000}
          className="w-full rounded-lg border border-paper-line bg-paper p-3 text-sm leading-relaxed focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30" />
        <p className="text-xs text-ink-mute"><span className="num">{text.length}</span> / 3000 · first line: <span className="num">{text.split('\n')[0].length}</span> characters (keep it under 150)</p>
        <label className="text-xs font-semibold uppercase tracking-wide text-ink-mute">First comment (links)</label>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3}
          className="w-full rounded-lg border border-paper-line bg-paper p-3 text-sm focus:border-accent focus:outline-none" />
        <div className="flex gap-2">
          <button type="button" onClick={() => { act.mutate({ type: 'edit', id: it.id, text, comment }); setEdit(false); }}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-dark"><Check className="h-3.5 w-3.5" />Save</button>
          <button type="button" onClick={() => { setText(it.text); setComment(it.comment); setEdit(false); }}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-paper-line px-3 text-xs font-medium"><X className="h-3.5 w-3.5" />Cancel</button>
        </div>
      </div>
    );
  }
  const [first, ...rest] = it.text.split('\n');
  return (
    <div className="flex flex-col gap-2">
      <div className="whitespace-pre-line text-sm leading-relaxed">
        <p className="font-semibold">{first}</p>
        <div className={cn(!open && 'line-clamp-6')}>{rest.join('\n')}</div>
      </div>
      <div className="flex gap-3 text-xs">
        <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer font-medium text-accent hover:underline">{open ? 'Show less' : 'Show all'}</button>
        {editable && <button type="button" onClick={() => { setText(it.text); setComment(it.comment); setEdit(true); }} className="flex cursor-pointer items-center gap-1 font-medium text-ink-soft hover:text-accent"><Pencil className="h-3 w-3" />Edit text</button>}
      </div>
      {it.comment && (
        <p className="rounded-lg bg-paper-alt p-2.5 text-xs text-ink-soft"><span className="font-semibold">First comment: </span><span className="whitespace-pre-line">{it.comment}</span></p>
      )}
    </div>
  );
}

const IDEAS = ['Make it a video instead', 'Shorter, punchier hook', 'Make it a carousel', 'Fix the wording of the text'];

/** A chat with Claude about this one post. Claude runs in a GitHub workflow on the Pro plan and changes the post,
 *  renders the media again when needed, and answers here (about 2-4 minutes). */
export function PostChat({ it }: { it: LiItem }) {
  const act = useLiAct();
  const chat = it.chat ?? [];
  const working = it.chat_state === 'working';
  const [open, setOpen] = useState(chat.length > 0);
  const [text, setText] = useState('');
  const send = (msg: string) => {
    const t = msg.trim();
    if (!t || working) return;
    act.mutate({ type: 'chat', id: it.id, text: t }, { onSuccess: () => setText('') });
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-fit cursor-pointer items-center gap-1.5 text-xs font-medium text-accent hover:underline">
        <Sparkles className="h-3.5 w-3.5" />Ask Claude to change this post
      </button>
    );
  }
  return (
    <section aria-label="Chat with Claude about this post" className="flex flex-col gap-2 rounded-lg border border-paper-line bg-paper-alt/50 p-3">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-semibold"><Sparkles className="h-3.5 w-3.5 text-accent" />Claude</p>
        {!chat.length && <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="cursor-pointer text-ink-mute hover:text-ink"><X className="h-3.5 w-3.5" /></button>}
      </div>
      {chat.length > 0 && (
        <ol className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
          {chat.map((m, k) => (
            <li key={k} className={cn('max-w-[85%] whitespace-pre-line rounded-lg px-2.5 py-1.5 text-xs leading-relaxed',
              m.role === 'you' ? 'self-end bg-accent text-white' : 'self-start border border-paper-line bg-paper')}>{m.text}</li>
          ))}
        </ol>
      )}
      {working && <p role="status" className="flex items-center gap-1.5 text-xs text-ink-soft"><Loader2 className="h-3.5 w-3.5 animate-spin" />Claude is working on it. A new video or carousel takes 2-4 minutes.</p>}
      {!chat.length && (
        <div className="flex flex-wrap gap-1.5">
          {IDEAS.map((x) => <button key={x} type="button" onClick={() => setText(x)} className="cursor-pointer rounded-full border border-paper-line bg-paper px-2.5 py-1 text-[11px] text-ink-soft hover:border-accent hover:text-accent">{x}</button>)}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-end gap-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} disabled={working}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(text); } }}
          placeholder="e.g. make this a video, change slide 3, shorter text" aria-label="Message to Claude"
          className="min-h-[2.5rem] flex-1 resize-y rounded-lg border border-paper-line bg-paper p-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-60" />
        <button type="submit" disabled={working || act.isPending || !text.trim()} aria-label="Send to Claude"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-dark disabled:cursor-default disabled:opacity-50">
          {act.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </section>
  );
}

/** A post with its media on the left and text on the right; `actions` go at the bottom. */
export function PostCard({ s, it, actions, tools = true, editable = true }: { s: LiState; it: LiItem; actions?: ReactNode; tools?: boolean; editable?: boolean }) {
  return (
    <article className="grid gap-4 rounded-xl border border-paper-line bg-paper p-4 shadow-sm md:grid-cols-[220px_1fr]">
      <MediaPreview s={s} it={it} className="mx-auto w-full max-w-[260px]" />
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight">{it.title}</h3>
          <div className="mt-1.5"><PostBadges it={it} /></div>
        </div>
        {it.review && it.status === 'rejected' && <p className="rounded-lg bg-danger-light p-2 text-xs text-danger">{it.review}</p>}
        <PostText it={it} editable={editable} />
        {editable && <PostChat it={it} />}
        {tools && <PostTools s={s} it={it} />}
        {actions && <div className="mt-auto flex flex-wrap gap-2 border-t border-paper-line pt-3">{actions}</div>}
      </div>
    </article>
  );
}

export const BTN = 'flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:cursor-default disabled:opacity-50';
export const BTN_MAIN = `${BTN} bg-accent text-white hover:bg-accent-dark`;
export const BTN_SOFT = `${BTN} border border-paper-line text-ink-soft hover:bg-paper-alt`;
export const BTN_BAD = `${BTN} border border-paper-line text-danger hover:bg-danger-light`;
