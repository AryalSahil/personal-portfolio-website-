import { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  Database,
  HardDrive,
  Radio,
  Globe,
  Wrench,
  RefreshCw,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  fetchSystemHealth,
  clearSystemErrorLog,
  formatDateTime,
} from '../../lib/dataService.ts';
import type { SystemHealthSnapshot } from '../../shared/types.ts';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusIcon({ ok, warn }: { ok: boolean; warn?: boolean }) {
  if (warn) return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />;
  return ok ? (
    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
  ) : (
    <XCircle className="w-4 h-4 text-red-500 shrink-0" />
  );
}

export function SystemHealthPanel() {
  const [health, setHealth] = useState<SystemHealthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCheck = useCallback(async (isManual = false) => {
    if (isManual) setChecking(true);
    setError(null);
    try {
      const snapshot = await fetchSystemHealth();
      setHealth(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Health check failed.');
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void runCheck(false);
  }, [runCheck]);

  const handleClearErrors = async () => {
    setClearing(true);
    try {
      await clearSystemErrorLog();
      await runCheck(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear errors.');
    } finally {
      setClearing(false);
    }
  };

  if (loading && !health) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            System Health &amp; Diagnostics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {health
              ? `Last checked: ${formatDateTime(health.checkedAt)} · Runtime: ${health.runtimeMode}`
              : 'Run a live check of API, database, storage, and real-time sync.'}
          </p>
        </div>
        <button
          type="button"
          disabled={checking}
          onClick={() => void runCheck(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-xs font-medium disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Checking...' : 'Run Health Check'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {health?.storageWarning && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>{health.storageWarning}</span>
        </div>
      )}

      {health && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Backend API */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Backend API</span>
                </div>
                <StatusIcon ok={health.api.ok} />
              </div>
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                <p>Status: <span className="font-medium text-emerald-600 dark:text-emerald-400">Healthy</span></p>
                <p>Uptime: {Math.floor(health.api.uptimeSeconds / 60)}m {health.api.uptimeSeconds % 60}s</p>
                <p>Node: {health.api.nodeVersion}</p>
              </div>
            </div>

            {/* Database Store */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Database Store</span>
                </div>
                <StatusIcon ok={health.database.ok} />
              </div>
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                <p className="truncate" title={health.database.engine}>{health.database.engine}</p>
                <p>Records: {health.database.recordCount} · {formatBytes(health.database.sizeBytes)}</p>
                <p>Version: v{health.database.version} · Writable: {health.database.writable ? 'Yes' : 'No'}</p>
              </div>
            </div>

            {/* Media Storage */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <HardDrive className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Media Storage</span>
                </div>
                <StatusIcon ok={health.storage.ok} warn={Boolean(health.storage.warning)} />
              </div>
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                <p>Writable: {health.storage.writable ? 'Yes' : 'No'}</p>
                <p>Files on disk: {health.storage.diskFiles} (tracked: {health.storage.trackedFiles})</p>
                <p>Disk usage: {formatBytes(health.storage.totalBytes)}</p>
              </div>
            </div>

            {/* Real-Time Sync */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Real-Time Sync</span>
                </div>
                <StatusIcon ok={health.realtime.ok} />
              </div>
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                <p className="truncate" title={health.realtime.transport}>{health.realtime.transport}</p>
                <p>Active SSE listeners: {health.realtime.connectedSseClients}</p>
                <p>Catch-up log: {health.realtime.persistedEventCount} event(s)</p>
              </div>
            </div>

            {/* Public Content API */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Public Content API</span>
                </div>
                <StatusIcon ok={health.publicApi.ok} />
              </div>
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                <p>Version: v{health.publicApi.version}</p>
                <p>Payload size: {formatBytes(health.publicApi.payloadBytes)}</p>
                <p className="truncate font-mono text-[11px]" title={health.publicApi.etag}>
                  ETag: {health.publicApi.etag}
                </p>
              </div>
            </div>

            {/* Maintenance Status */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <Wrench className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Maintenance Mode</span>
                </div>
                <StatusIcon ok={!health.maintenance.active} warn={health.maintenance.active} />
              </div>
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400">
                <p>
                  State:{' '}
                  <span className="font-medium capitalize text-slate-800 dark:text-slate-200">
                    {health.maintenance.active ? `Active (${health.maintenance.mode})` : 'Off (Public Live)'}
                  </span>
                </p>
                <p>Schedule: {health.maintenance.scheduleEnabled ? 'Configured' : 'Disabled'}</p>
                <p>Allowlisted IPs: {health.maintenance.allowedIpCount}</p>
              </div>
            </div>
          </div>

          {/* Latest Sync Event */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Latest Synchronization Event
            </h3>
            {health.realtime.lastSyncEvent ? (
              <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                Version <span className="font-mono font-medium">v{health.realtime.lastSyncEvent.version}</span> ·{' '}
                Module <span className="font-medium text-slate-800 dark:text-slate-200">{health.realtime.lastSyncEvent.module}</span> ·{' '}
                Action <span className="font-medium">{health.realtime.lastSyncEvent.action}</span> ·{' '}
                Visibility <span className="font-mono">{health.realtime.lastSyncEvent.visibility}</span> ·{' '}
                {formatDateTime(health.realtime.lastSyncEvent.updatedAt)}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No sync events recorded since initialization.
              </p>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Last database update: {formatDateTime(health.database.lastUpdatedAt)}
            </p>
          </section>

          {/* Recent Error Log */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent API &amp; Sync Errors ({health.recentErrors.length})
              </h3>
              {health.recentErrors.length > 0 && (
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => void handleClearErrors()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{clearing ? 'Clearing...' : 'Clear Log'}</span>
                </button>
              )}
            </div>

            {health.recentErrors.length === 0 ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                No server, API, or storage errors recorded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-4 font-medium">Time</th>
                      <th className="py-2 pr-4 font-medium">Source</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium">Path</th>
                      <th className="py-2 font-medium">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {health.recentErrors.map((err) => (
                      <tr key={err.id}>
                        <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500 tabular-nums">
                          {formatDateTime(err.createdAt)}
                        </td>
                        <td className="py-2.5 pr-4 uppercase font-medium text-slate-700 dark:text-slate-300">
                          {err.source}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-red-600 dark:text-red-400">
                          {err.statusCode}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-slate-600 dark:text-slate-400">
                          {err.path}
                        </td>
                        <td className="py-2.5 text-slate-700 dark:text-slate-300">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
