import { useEffect, useState, useCallback, type ChangeEvent } from 'react';
import {
  Power,
  Eye,
  Save,
  Upload,
  Plus,
  Trash2,
  Clock,
  ShieldCheck,
  History,
  X,
} from 'lucide-react';
import {
  fetchAdminMaintenance,
  saveAdminMaintenance,
  uploadMediaFile,
  formatDateTime,
} from '../../lib/dataService.ts';
import { DEFAULT_MAINTENANCE_CONFIG, toPublicMaintenanceInfo } from '../../shared/maintenance.ts';
import { isValidIpOrCidr } from '../../shared/validation.ts';
import type {
  MaintenanceConfig,
  MaintenanceHistoryEntry,
  EvaluatedMaintenanceState,
  MaintenanceIllustrationStyle,
} from '../../shared/types.ts';
import { Field, inputClass } from './AdminFormPrimitives.tsx';
import { MaintenancePage } from '../public/MaintenancePage.tsx';

function isoToLocalInput(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(val: string): string {
  if (!val || !val.trim()) return '';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export function MaintenancePanel({
  onPortfolioChanged,
}: {
  onPortfolioChanged: () => void;
}) {
  const [config, setConfig] = useState<MaintenanceConfig>(DEFAULT_MAINTENANCE_CONFIG);
  const [evalState, setEvalState] = useState<EvaluatedMaintenanceState | null>(null);
  const [history, setHistory] = useState<MaintenanceHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [newIp, setNewIp] = useState('');
  const [ipError, setIpError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetchAdminMaintenance();
      setConfig(res.config);
      setEvalState(res.state);
      setHistory(res.history);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not load maintenance settings.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const persistConfig = async (
    nextConfig: MaintenanceConfig,
    isQuickToggle = false,
  ): Promise<boolean> => {
    if (isQuickToggle) setToggling(true);
    else setSaving(true);
    setNotice(null);
    try {
      const { updatedBy: _u, updatedAt: _t, ...payload } = nextConfig;
      const saved = await saveAdminMaintenance(payload);
      setConfig(saved.config);
      setEvalState(saved.state);
      setHistory(saved.history);
      onPortfolioChanged();
      setNotice({
        type: 'ok',
        text: isQuickToggle
          ? saved.state.active
            ? 'Maintenance mode activated immediately. Public visitors now receive HTTP 503.'
            : 'Maintenance mode disabled. Public website is live again.'
          : 'Maintenance settings saved and synchronized across connected visitors.',
      });
      return true;
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save maintenance settings.',
      });
      return false;
    } finally {
      setSaving(false);
      setToggling(false);
    }
  };

  const handleToggle = () => {
    const nextEnabled = !config.enabled;
    void persistConfig({ ...config, enabled: nextEnabled }, true);
  };

  const handleUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'backgroundImageUrl' | 'illustrationUrl',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingField(field);
    setNotice(null);
    try {
      const uploaded = await uploadMediaFile(file, 'general', `Maintenance ${field}`);
      setConfig((prev) => ({ ...prev, [field]: uploaded.url }));
      setNotice({ type: 'ok', text: `Uploaded ${uploaded.originalName}. Click Save Changes to apply.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploadingField(null);
    }
  };

  const handleAddIp = () => {
    const trimmed = newIp.trim();
    if (!trimmed) return;
    if (!isValidIpOrCidr(trimmed)) {
      setIpError('Enter a valid IPv4, IPv6, or CIDR address (e.g., 203.0.113.10 or 10.0.0.0/24).');
      return;
    }
    if (config.allowedIps.includes(trimmed)) {
      setIpError('That IP address is already in the allowlist.');
      return;
    }
    setIpError(null);
    setConfig((prev) => ({ ...prev, allowedIps: [...prev.allowedIps, trimmed] }));
    setNewIp('');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
        <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
      </div>
    );
  }

  const isActive = Boolean(evalState?.active);

  return (
    <div className="space-y-6">
      {/* Header & Live Status Control */}
      <div
        className={`rounded-2xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
          isActive
            ? 'border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${
                isActive ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
              }`}
            />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isActive
                ? evalState?.mode === 'scheduled'
                  ? 'Maintenance Mode Active (Scheduled Window)'
                  : 'Maintenance Mode Active (Manual)'
                : 'Website Online — Public Access Open'}
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isActive
              ? 'Public visitors receive HTTP 503 with Retry-After and noindex headers. Admin dashboard remains accessible.'
              : 'All public pages and APIs are serving normally. Toggle maintenance mode anytime without redeploying.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            disabled={toggling}
            onClick={handleToggle}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white shadow-sm transition-colors disabled:opacity-60 cursor-pointer ${
              config.enabled
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-amber-600 hover:bg-amber-500'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>
              {toggling
                ? 'Updating...'
                : config.enabled
                  ? 'Disable & Restore Site'
                  : 'Enable Immediately'}
            </span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
              : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Copy & Branding */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Page Content &amp; Messaging
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Browser Page Title">
            <input
              type="text"
              value={config.pageTitle}
              onChange={(e) => setConfig({ ...config, pageTitle: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Main Heading">
            <input
              type="text"
              value={config.heading}
              onChange={(e) => setConfig({ ...config, heading: e.target.value })}
              placeholder="We'll Be Back Soon"
              className={inputClass}
            />
          </Field>
          <Field label="Announcement Badge (Optional)" hint="Displayed as a subtle label above the heading.">
            <input
              type="text"
              value={config.announcement}
              onChange={(e) => setConfig({ ...config, announcement: e.target.value })}
              placeholder="e.g., Infrastructure Upgrade"
              className={inputClass}
            />
          </Field>
          <Field label="Internal Reason">
            <input
              type="text"
              value={config.reason}
              onChange={(e) => setConfig({ ...config, reason: e.target.value })}
              placeholder="Scheduled platform maintenance"
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Primary Maintenance Message">
          <textarea
            rows={2}
            value={config.message}
            onChange={(e) => setConfig({ ...config, message: e.target.value })}
            className={inputClass}
          />
        </Field>

        <Field label="Additional Description (Optional)">
          <textarea
            rows={3}
            value={config.description}
            onChange={(e) => setConfig({ ...config, description: e.target.value })}
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Contact Email">
            <input
              type="email"
              value={config.contactEmail}
              onChange={(e) => setConfig({ ...config, contactEmail: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Contact Note">
            <input
              type="text"
              value={config.contactNote}
              onChange={(e) => setConfig({ ...config, contactNote: e.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      {/* Branding Images & Illustration */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Branding &amp; Illustration
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Custom Logo URL">
            <div className="flex gap-2">
              <input
                type="text"
                value={config.logoUrl}
                onChange={(e) => setConfig({ ...config, logoUrl: e.target.value })}
                placeholder="/api/media/file/... or https://..."
                className={inputClass}
              />
              <label className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingField === 'logoUrl' ? '...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleUpload(e, 'logoUrl')}
                />
              </label>
            </div>
          </Field>

          <Field label="Background Image URL (Optional)">
            <div className="flex gap-2">
              <input
                type="text"
                value={config.backgroundImageUrl}
                onChange={(e) => setConfig({ ...config, backgroundImageUrl: e.target.value })}
                placeholder="/api/media/file/... or https://..."
                className={inputClass}
              />
              <label className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingField === 'backgroundImageUrl' ? '...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleUpload(e, 'backgroundImageUrl')}
                />
              </label>
            </div>
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Illustration Style">
            <select
              value={config.illustrationStyle}
              onChange={(e) =>
                setConfig({
                  ...config,
                  illustrationStyle: e.target.value as MaintenanceIllustrationStyle,
                })
              }
              className={inputClass}
            >
              <option value="gear">Wrench / Upgrade Emblem</option>
              <option value="clock">Scheduled Clock Pulse</option>
              <option value="rocket">Launch / Upgrade Rocket</option>
              <option value="minimal">Minimal Spark</option>
              <option value="custom">Custom Uploaded Illustration</option>
            </select>
          </Field>

          {config.illustrationStyle === 'custom' && (
            <Field label="Custom Illustration URL">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={config.illustrationUrl}
                  onChange={(e) => setConfig({ ...config, illustrationUrl: e.target.value })}
                  placeholder="/api/media/file/... or https://..."
                  className={inputClass}
                />
                <label className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingField === 'illustrationUrl' ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUpload(e, 'illustrationUrl')}
                  />
                </label>
              </div>
            </Field>
          )}
        </div>
      </section>

      {/* Scheduling & Countdown */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Schedule &amp; Countdown Timer
          </h3>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Scheduled windows are evaluated directly from saved timestamps on every server request — reliable across restarts and serverless cold starts.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          {[
            { key: 'scheduleEnabled' as const, label: 'Enable Schedule' },
            { key: 'autoActivate' as const, label: 'Auto-Activate at Start' },
            { key: 'autoDeactivate' as const, label: 'Auto-Restore at End' },
            { key: 'showCountdown' as const, label: 'Show Live Countdown' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(config[item.key])}
                onChange={(e) => setConfig({ ...config, [item.key]: e.target.checked })}
                className="accent-blue-600"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Scheduled Start Date & Time">
            <input
              type="datetime-local"
              value={isoToLocalInput(config.scheduledStartAt)}
              onChange={(e) =>
                setConfig({ ...config, scheduledStartAt: localInputToIso(e.target.value) })
              }
              className={inputClass}
            />
          </Field>
          <Field label="Expected Reopening Date & Time" hint="Also powers the HTTP Retry-After header and countdown timer.">
            <input
              type="datetime-local"
              value={isoToLocalInput(config.scheduledEndAt)}
              onChange={(e) =>
                setConfig({ ...config, scheduledEndAt: localInputToIso(e.target.value) })
              }
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      {/* Access Bypass */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Authorized Bypass Rules
          </h3>
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={config.allowAdminAccess}
            onChange={(e) => setConfig({ ...config, allowAdminAccess: e.target.checked })}
            className="mt-0.5 accent-blue-600"
          />
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Allow authenticated administrators to browse the public site
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified strictly on the server using your HTTP-only admin session cookie. /admin always remains reachable.
            </p>
          </div>
        </label>

        <div className="space-y-2.5">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Allowed IP / CIDR Addresses
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newIp}
              onChange={(e) => {
                setNewIp(e.target.value);
                if (ipError) setIpError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddIp();
                }
              }}
              placeholder="e.g., 203.0.113.10 or 192.168.1.0/24"
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleAddIp}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-blue-600 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
          {ipError && <p className="text-xs text-red-600 dark:text-red-400">{ipError}</p>}
          {config.allowedIps.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No bypass IPs configured.</p>
          ) : (
            <div className="flex flex-wrap gap-2 pt-1">
              {config.allowedIps.map((ip) => (
                <span
                  key={ip}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                >
                  <span>{ip}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${ip}`}
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        allowedIps: prev.allowedIps.filter((x) => x !== ip),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Save Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {config.updatedAt ? `Last updated: ${formatDateTime(config.updatedAt)}` : 'Not yet saved'}
        </p>
        <button
          type="button"
          disabled={saving}
          onClick={() => void persistConfig(config, false)}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-sm font-medium disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Maintenance Settings'}</span>
        </button>
      </div>

      {/* Activity History */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-slate-500" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Maintenance Activity History
          </h3>
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No maintenance changes recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">When</th>
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Actor</th>
                  <th className="py-2 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500 tabular-nums">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap font-medium capitalize text-slate-800 dark:text-slate-200">
                      {entry.action.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {entry.actor}
                    </td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300">{entry.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* In-App Fullscreen Live Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 overflow-y-auto">
          <button
            type="button"
            onClick={() => setPreviewOpen(false)}
            aria-label="Close preview"
            className="fixed top-4 right-4 z-[60] w-10 h-10 rounded-full bg-slate-900/90 border border-slate-700 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <MaintenancePage
            info={toPublicMaintenanceInfo(config)}
            isPreview
            onExitPreview={() => setPreviewOpen(false)}
            onNavigate={() => setPreviewOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
