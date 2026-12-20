import { useEffect, useState, useCallback } from 'react';
import { Database, RefreshCw } from 'lucide-react';
import { fetchDashboardOverview, seedStarterContent, formatDateTime } from '../../lib/dataService.ts';
import type { AuditLog, NotificationItem, ContactMessage } from '../../shared/types.ts';
import { StatusText } from './AdminFormPrimitives.tsx';

interface AdminOverviewProps {
  actor: { uid: string; email: string };
  canWrite: boolean;
  onNavigateTab: (tab: string) => void;
  onPortfolioChanged: () => void;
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
  });
  const [recentLogs, setRecentLogs] = useState<AuditLog[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<NotificationItem[]>([]);
  const [recentMessages, setRecentMessages] = useState<ContactMessage[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDashboardOverview();
      setCounts(res.counts);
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
  }, [load]);

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    setStatusMessage(null);
    try {
      const count = await seedStarterContent(actor);
      setStatusMessage(`Initialized ${count} starter records in Firestore.`);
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Dashboard Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live portfolio metrics, recent administrative changes, and incoming messages.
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
