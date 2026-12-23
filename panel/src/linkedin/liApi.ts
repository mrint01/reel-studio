import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SignedOut } from '../admin/api';
import { useToast } from '../admin/toast';

// The LinkedIn page: posts made by pages/linkedin/make_linkedin.py, reviewed here, posted by hand, stats read daily.
export type LiStatus = 'pending' | 'approved' | 'posted' | 'rejected';
export type LiKind = 'build' | 'tech' | 'career';
export type LiFormat = 'video' | 'carousel' | 'image' | 'text';

export interface LiItem {
  id: string; post: string; kind: LiKind; format: LiFormat; project?: string | null; series?: string | null; part?: number | null;
  title: string; text: string; comment: string;
  /** file names in the linkedin-media release, by role */
  files: { cover?: string; video?: string; pdf?: string; image?: string; slides?: string[] };
  duration?: number; slides?: number; checks: Record<string, boolean>;
  status: LiStatus; review: string | null; created: string; reviewed?: string; edited?: string;
  /** the Berlin day it is meant to go out (YYYY-MM-DD) */
  planned?: string | null;
  posted?: string; url?: string;
  reactions?: number; comments?: number; views?: number;
  stats?: { at: string; reactions: number; comments: number }[];
  /** the post's chat with Claude; working while the GitHub workflow runs */
  chat?: { role: 'you' | 'claude'; text: string; at: string }[];
  chat_state?: 'working' | 'done' | 'failed';
}
export interface LiRun { id: number; name: string; status: string; conclusion: string | null; created: string; url: string }
export interface LiConfig { enabled: boolean; days: number[]; time: string; start: string }
export interface LiState {
  items: LiItem[]; config: LiConfig; panel: { name: string }; assets: string; today: string; runs: LiRun[];
  stats_run: { at: string; read: number; blocked: number } | null;
}

export type LiAction =
  | { type: 'approve' | 'requeue' | 'unpost' | 'refresh'; id: string }
  | { type: 'reject'; id: string; note: string }
  | { type: 'edit'; id: string; text?: string; comment?: string }
  | { type: 'plan'; id: string; date: string }
  | { type: 'posted'; id: string; url: string }
  | { type: 'views'; id: string; views: number }
  | { type: 'chat'; id: string; text: string }
  | { type: 'make'; count: number }
  | { type: 'stats' }
  | { type: 'settings'; days?: number[]; time?: string; start?: string; enabled?: boolean };

async function call<T>(init?: RequestInit): Promise<T> {
  const r = await fetch('/api/linkedin', { credentials: 'same-origin', ...init, headers: { 'content-type': 'application/json', ...init?.headers } });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && data.error === 'signed_out') throw new SignedOut('signed out');
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data as T;
}

export const liApi = {
  state: () => call<LiState>(),
  act: (a: LiAction) => call<{ ok: true; counts?: { reactions: number; comments: number } | null }>({ method: 'POST', body: JSON.stringify(a) }),
};

// every 10 s while Claude works on a chat message, else every 30 s
export const useLi = () => useQuery({ queryKey: ['li'], queryFn: liApi.state,
  refetchInterval: (q) => (q.state.data?.items.some((i) => i.chat_state === 'working') ? 10_000 : 30_000) });

export function useLiAct(success?: string | ((a: LiAction) => string)) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (a: LiAction) => liApi.act(a),
    onMutate: async (a) => {
      const prev = qc.getQueryData<LiState>(['li']);
      if (!prev || !('id' in a)) return { prev };
      const next = structuredClone(prev);
      const it = next.items.find((i) => i.id === a.id);
      if (it) {
        if (a.type === 'approve') it.status = 'approved';
        if (a.type === 'reject') { it.status = 'rejected'; it.review = a.note; }
        if (a.type === 'requeue') { it.status = 'pending'; it.planned = null; }
        if (a.type === 'edit') { if (a.text !== undefined) it.text = a.text; if (a.comment !== undefined) it.comment = a.comment; }
        if (a.type === 'plan') it.planned = a.date;
        if (a.type === 'posted') { it.status = 'posted'; it.url = a.url; it.posted = new Date().toISOString(); }
        if (a.type === 'unpost') { it.status = 'approved'; delete it.url; delete it.posted; }
        if (a.type === 'views') it.views = a.views;
        if (a.type === 'chat') { (it.chat ??= []).push({ role: 'you', text: a.text, at: new Date().toISOString() }); it.chat_state = 'working'; }
      }
      qc.setQueryData(['li'], next);
      return { prev };
    },
    onError: (e: Error, _a, ctx) => {
      if (ctx?.prev) qc.setQueryData(['li'], ctx.prev);
      toast.show(e.message, { tone: 'error' });
    },
    onSuccess: (_d, a) => {
      if (success) toast.show(typeof success === 'function' ? success(a) : success, { tone: 'success' });
      setTimeout(() => void qc.invalidateQueries({ queryKey: ['li'] }), 2500);
    },
  });
}

export const fileUrl = (s: LiState, name?: string) => (name ? s.assets + name : '');
/** Engagement score used to rank posts: a comment counts three reactions. */
export const score = (i: LiItem) => (i.reactions ?? 0) + 3 * (i.comments ?? 0);
export const KIND_LABEL: Record<LiKind, string> = { build: 'Build story', tech: 'Tech idea', career: 'Career' };
export const FORMAT_LABEL: Record<LiFormat, string> = { video: 'Video', carousel: 'Carousel (PDF)', image: 'Image', text: 'Text' };
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dayLabel = (d?: string | null) => (d ? dayFmt.format(new Date(`${d}T12:00:00Z`)) : 'No day yet');
