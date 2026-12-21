import { useEffect, useState, useCallback } from 'react';
import { Database, RefreshCw, Eye } from 'lucide-react';
import { fetchDashboardOverview, seedStarterContent, formatDateTime } from '../../lib/dataService.ts';
import { subscribePortfolioSync } from '../../lib/liveSync.ts';
import type { AuditLog, NotificationItem, ContactMessage } from '../../shared/types.ts';
import { StatusText } from './AdminFormPrimitives.tsx';

interface AdminOverviewProps {
  actor: { uid: string; email: string };
  canWrite: boolean;
  onNavigateTab: (tab: string) => void;
  onPortfolioChanged: () => void;
}

type StatusBreakdown = { published: number; draft: number; unpublished: number; archived: number };
type InquiryPoint = { date: string; count: number };
type TopViewedItem = { id: string; title: string; slug: string; status: string; views: number };

function formatShortDay(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export function AdminOverview({
  actor,
  canWrite,
  onNavigateTab,
  onPortfolioChanged,
}: AdminOverviewProps) {
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    totalProjects: 0,
    publishedProjects: 0,
    totalCertifications: 0,
    publishedPosts: 0,
    totalMessages: 0,
    unreadMessages: 0,
    unreadNotifications: 0,
    totalMedia: 0,
    totalViews: 0,
  });
  const [statusBreakdown, setStatusBreakdown] = useState<StatusBreakdown>({
    published: 0,
    draft: 0,
    unpublished: 0,
    archived: 0,
  });
  const [inquiryTrend, setInquiryTrend] = useState<InquiryPoint[]>([]);
  const [topViewedProjects, setTopViewedProjects] = useState<TopViewedItem[]>([]);
  const [topViewedPosts, setTopViewedPosts] = useState<TopViewedItem[]>([]);
  const [recentLogs, setRecentLogs] = useState<AuditLog[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<NotificationItem[]>([]);
  const [recentMessages, setRecentMessages] = useState<ContactMessage[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDashboardOverview();
      setCounts({
        ...res.counts,
        totalViews: Number(res.counts.totalViews ?? 0),
      });
      setStatusBreakdown(
        res.statusBreakdown ?? { published: 0, draft: 0, unpublished: 0, archived: 0 },
      );
      setInquiryTrend(res.inquiryTrend ?? []);
      setTopViewedProjects(res.topViewedProjects ?? []);
      setTopViewedPosts(res.topViewedPosts ?? []);
      setRecentLogs(res.recentAuditLogs);
      setRecentNotifications(res.recentNotifications);
      setRecentMessages(res.recentMessages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsub = subscribePortfolioSync({
      includeAdminOnly: true,
      onSync: () => {
        void load();
      },
    });
    return () => unsub();
  }, [load]);

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    setStatusMessage(null);
    try {
      const count = await seedStarterContent(actor);
      setStatusMessage(`Initialized ${count} starter portfolio records.`);
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Starter content initialization failed.');
    } finally {
      setSeeding(false);
    }
  };

  const kpis = [
    { label: 'Total Projects', value: counts.totalProjects, sub: `${counts.publishedProjects} published`, tab: 'projects' },
    { label: 'Certifications', value: counts.totalCertifications, sub: 'verified records', tab: 'certifications' },
    { label: 'Published Posts', value: counts.publishedPosts, sub: 'technical writing', tab: 'blog' },
    { label: 'Contact Messages', value: counts.totalMessages, sub: `${counts.unreadMessages} unread`, tab: 'messages' },
    { label: 'Media Assets', value: counts.totalMedia, sub: 'stored references', tab: 'media' },
    { label: 'Unread Alerts', value: counts.unreadNotifications, sub: 'notification centre', tab: 'notifications' },
  ];

  const totalStatuses =
    statusBreakdown.published +
    statusBreakdown.draft +
    statusBreakdown.unpublished +
    statusBreakdown.archived;

  const statusRows = [
    { key: 'published', label: 'Published', count: statusBreakdown.published, color: 'bg-emerald-500' },
    { key: 'draft', label: 'Draft', count: statusBreakdown.draft, color: 'bg-blue-500' },
    { key: 'unpublished', label: 'Unpublished', count: statusBreakdown.unpublished, color: 'bg-amber-500' },
    { key: 'archived', label: 'Archived', count: statusBreakdown.archived, color: 'bg-slate-400' },
  ];

  const maxInquiry = Math.max(1, ...inquiryTrend.map((p) => p.count));
  const totalInquiries14d = inquiryTrend.reduce((acc, p) => acc + p.count, 0);
  const maxProjectViews = Math.max(1, ...topViewedProjects.map((i) => i.views));
  const maxPostViews = Math.max(1, ...topViewedPosts.map((i) => i.views));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Dashboard Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live portfolio metrics, content distribution, anonymous view counts, and recent activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          {canWrite && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Initializing...' : 'Initialize Starter Data'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigateTab(item.tab)}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {loading ? '—' : item.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.sub}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Content Status Distribution</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Across all manageable portfolio records</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {totalStatuses} total
            </span>
          </div>

          <div className="space-y-3.5">
            {statusRows.map((row) => {
              const pct = totalStatuses > 0 ? Math.round((row.count / totalStatuses) * 100) : 0;
              return (
                <div key={row.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{row.label}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {loading ? '—' : `${row.count} (${pct}%)`}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.color}`}
                      style={{ width: `${totalStatuses > 0 ? (row.count / totalStatuses) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Contact Inquiries (Last 14 Days)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Daily incoming submissions from visitors</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {loading ? '—' : `${totalInquiries14d} received`}
            </span>
          </div>

          {inquiryTrend.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-400">
              {loading ? 'Loading trend...' : 'No inquiry data yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="h-36 flex items-end gap-1.5 pt-4 border-b border-slate-200 dark:border-slate-800">
                {inquiryTrend.map((point) => {
                  const pct = point.count > 0 ? Math.max(10, Math.round((point.count / maxInquiry) * 100)) : 4;
                  return (
                    <div
                      key={point.date}
                      className="flex-1 flex flex-col items-center justify-end h-full group"
                      title={`${formatShortDay(point.date)}: ${point.count} ${point.count === 1 ? 'inquiry' : 'inquiries'}`}
                    >
                      <span className="mb-1 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                        {point.count}
                      </span>
                      <div
                        className={`w-full rounded-t transition-all duration-300 ${
                          point.count > 0
                            ? 'bg-blue-600 dark:bg-blue-500 group-hover:bg-blue-500 dark:group-hover:bg-blue-400'
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                <span>{formatShortDay(inquiryTrend[0].date)}</span>
                <span>{formatShortDay(inquiryTrend[Math.floor(inquiryTrend.length / 2)].date)}</span>
                <span>{formatShortDay(inquiryTrend[inquiryTrend.length - 1].date)}</span>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Top Viewed Projects & Articles</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Privacy-friendly anonymous page views (no cookies or IPs)</p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <Eye className="w-3.5 h-3.5 text-slate-400" />
            <span>{loading ? '—' : counts.totalViews.toLocaleString()} total views</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Projects</p>
              <button type="button" onClick={() => onNavigateTab('projects')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                Manage
              </button>
            </div>
            {topViewedProjects.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No project views recorded yet.</p>
            ) : (
              <ul className="space-y-3">
                {topViewedProjects.map((item, idx) => (
                  <li key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-slate-800 dark:text-slate-200">
                        <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">{idx + 1}.</span>
                        {item.title}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {item.views} {item.views === 1 ? 'view' : 'views'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500/80 transition-all duration-500"
                        style={{ width: `${item.views > 0 ? Math.max(4, (item.views / maxProjectViews) * 100) : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Articles</p>
              <button type="button" onClick={() => onNavigateTab('blog')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                Manage
              </button>
            </div>
            {topViewedPosts.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No article views recorded yet.</p>
            ) : (
              <ul className="space-y-3">
                {topViewedPosts.map((item, idx) => (
                  <li key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-slate-800 dark:text-slate-200">
                        <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">{idx + 1}.</span>
                        {item.title}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {item.views} {item.views === 1 ? 'view' : 'views'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-500/80 transition-all duration-500"
                        style={{ width: `${item.views > 0 ? Math.max(4, (item.views / maxPostViews) * 100) : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Notifications</h3>
            <button type="button" onClick={() => onNavigateTab('notifications')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
              View all
            </button>
          </div>
          {recentNotifications.length === 0 ? (
            <p className="p-5 text-sm text-slate-500 dark:text-slate-400">No notifications recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentNotifications.map((n) => (
                <div key={n.id} className="px-5 py-3.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-sm font-medium ${n.isRead ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                      {n.title}
                    </p>
                    <StatusText status={n.severity} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{n.message}</p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-400">{n.category} · {formatDateTime(n.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Audit Activity</h3>
            <button type="button" onClick={() => onNavigateTab('audit')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
              Full log
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <p className="p-5 text-sm text-slate-500 dark:text-slate-400">No audit entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentLogs.map((log) => (
                <div key={log.id} className="px-5 py-3.5 space-y-0.5">
                  <p className="text-sm text-slate-900 dark:text-slate-100">{log.summary}</p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-400">
                    {log.action} · {log.module} · {formatDateTime(log.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Latest Contact Submissions</h3>
          <button type="button" onClick={() => onNavigateTab('messages')} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
            Manage inbox
          </button>
        </div>
        {recentMessages.length === 0 ? (
          <p className="p-5 text-sm text-slate-500 dark:text-slate-400">No visitor messages yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Sender</th>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentMessages.map((msg) => (
                  <tr key={msg.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{msg.name}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400 truncate max-w-xs">{msg.subject}</td>
                    <td className="px-5 py-3"><StatusText status={msg.status} /></td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTime(msg.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
