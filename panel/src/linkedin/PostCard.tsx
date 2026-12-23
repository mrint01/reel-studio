import { useState, type ReactNode } from 'react';
import { Check, Clipboard, Download, FileText, Film, Image as ImageIcon, MessageSquare, Pencil, Type, X } from 'lucide-react';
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
  return (
    <div className={cn('relative', className)}>
      <img src={cover} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover" />
      {it.format === 'carousel' && (
        <span className="absolute bottom-2 end-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">{it.slides ?? '?'} slides</span>
      )}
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
        {editable && <button type="button" onClick={() => setEdit(true)} className="flex cursor-pointer items-center gap-1 font-medium text-ink-soft hover:text-accent"><Pencil className="h-3 w-3" />Edit text</button>}
      </div>
      {it.comment && (
        <p className="rounded-lg bg-paper-alt p-2.5 text-xs text-ink-soft"><span className="font-semibold">First comment: </span><span className="whitespace-pre-line">{it.comment}</span></p>
      )}
    </div>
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
