import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AdminLayout } from '../admin/AdminLayout';
import { api } from '../admin/api';
import { AnalyticsPage, PlanPage, PostedPage, ReviewPage, RunsPage, SettingsPage, TodayPage } from './pages';
import { useLi } from './liApi';

/** The console when the LinkedIn page is picked in the sidebar: its own menu and pages. */
export default function LinkedInConsole() {
  const client = useQueryClient();
  const location = useLocation();
  const { data: s } = useLi();
  const items = s?.items ?? [];
  const latest = new Map<string, string | null>();
  for (const r of s?.runs ?? []) if (r.status === 'completed' && !latest.has(r.name)) latest.set(r.name, r.conclusion);
  const badges = {
    review: items.filter((i) => i.status === 'pending').length,
    plan: items.filter((i) => i.status === 'approved' && i.planned && s && i.planned <= s.today).length,
    link: items.filter((i) => i.status === 'posted' && !i.url).length,
    failed: [...latest.values()].filter((c) => c === 'failure').length,
  };
  const signOut = async () => {
    await api.logout().catch(() => {});
    client.setQueryData(['session'], false);
  };
  return (
    <AdminLayout name={s?.panel.name || 'Admin'} onSignOut={signOut} badges={badges}>
      <Routes location={location}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/plan" element={<PlanPage />} />
        <Route path="/posted" element={<PostedPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/runs" element={<RunsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminLayout>
  );
}
