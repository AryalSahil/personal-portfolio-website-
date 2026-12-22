import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, ExternalLink } from 'lucide-react';
import {
  fetchAdminCollection,
  createContentDoc,
  updateContentDoc,
  deleteContentDoc,
  reorderContentDocs,
} from '../../lib/dataService.ts';
import type { SocialLinkItem, SocialPlatformKey } from '../../shared/types.ts';
import { SOCIAL_PLATFORM_CATALOG } from '../../shared/mediaDefaults.ts';
import { socialLinkItemSchema } from '../../shared/validation.ts';
import { SocialPlatformIcon } from '../ui/SocialIcons.tsx';
import { useToast } from '../ui/ToastProvider.tsx';
import { AdminModal, Field, inputClass } from './AdminFormPrimitives.tsx';

const EMPTY_FORM: Omit<SocialLinkItem, 'id' | 'createdAt' | 'updatedAt'> = {
  platform: 'github',
  customPlatformName: '',
  label: 'GitHub',
  url: '',
  icon: 'github',
  ariaLabel: '',
  openInNewTab: true,
  enabled: true,
  sortOrder: 10,
  showInHeader: false,
  showInHero: true,
  showInAbout: true,
  showInContact: true,
  showInFooter: true,
};

export function SocialLinksPanel({
  actor,
  canWrite,
  onPortfolioChanged,
}: {
  actor: { uid: string; email: string };
  canWrite: boolean;
  onPortfolioChanged: () => void;
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<SocialLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminCollection<SocialLinkItem>('socialLinks', 'sortOrder', 100);
      setItems([...list].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load social links.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setErr(null);
    setForm({ ...EMPTY_FORM, sortOrder: (items.length + 1) * 10 });
    setModalOpen(true);
  };

  const openEdit = (item: SocialLinkItem) => {
    setEditingId(item.id || null);
    setErr(null);
    setForm({
      platform: item.platform,
      customPlatformName: item.customPlatformName || '',
      label: item.label,
      url: item.url,
      icon: item.icon || item.platform,
      ariaLabel: item.ariaLabel || '',
      openInNewTab: item.openInNewTab !== false,
      enabled: item.enabled !== false,
      sortOrder: item.sortOrder ?? 10,
      showInHeader: Boolean(item.showInHeader),
      showInHero: item.showInHero !== false,
      showInAbout: item.showInAbout !== false,
      showInContact: item.showInContact !== false,
      showInFooter: item.showInFooter !== false,
    });
    setModalOpen(true);
  };

  const handlePlatformChange = (platform: SocialPlatformKey) => {
    const meta = SOCIAL_PLATFORM_CATALOG.find((p) => p.key === platform);
    setForm((prev) => ({
      ...prev,
      platform,
      icon: platform === 'email' ? 'mail' : platform,
      label: meta && platform !== 'custom' ? meta.label : prev.label,
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const parsed = socialLinkItemSchema.safeParse(form);
    if (!parsed.success) {
      setErr(parsed.error.issues[0]?.message || 'Validation failed.');
      return;
    }
    try {
      if (editingId) {
        await updateContentDoc('socialLinks', editingId, parsed.data, actor, parsed.data.label);
        notify(`Updated ${parsed.data.label}`, 'success');
      } else {
        await createContentDoc('socialLinks', parsed.data, actor, parsed.data.label);
        notify(`Added ${parsed.data.label}`, 'success');
      }
      setModalOpen(false);
      await load();
      onPortfolioChanged();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Save failed.');
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    const orderedIds = reordered.map((x) => x.id).filter((x): x is string => Boolean(x));
    setItems(reordered);
    try {
      await reorderContentDocs('socialLinks', orderedIds);
      onPortfolioChanged();
    } catch {
      await load();
    }
  };

  const handleToggleEnabled = async (item: SocialLinkItem) => {
    if (!item.id) return;
    const nextEnabled = !item.enabled;
    try {
      await updateContentDoc('socialLinks', item.id, { ...item, enabled: nextEnabled }, actor, item.label);
      await load();
      onPortfolioChanged();
      notify(`${item.label} ${nextEnabled ? 'enabled' : 'disabled'}`, 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Update failed.', 'error');
    }
  };

  const handleDelete = async (item: SocialLinkItem) => {
    if (!item.id) return;
    try {
      await deleteContentDoc('socialLinks', item.id, actor, item.label);
      notify(`Removed ${item.label}`, 'success');
      await load();
      onPortfolioChanged();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Delete failed.', 'error');
    }
  };

  const activePlatformMeta = SOCIAL_PLATFORM_CATALOG.find((p) => p.key === form.platform);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Social Links Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add only real, active profiles. Control visibility independently across Header, Hero, About, Contact, and Footer.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90 inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Social Link</span>
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading social links...</p>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No social links configured yet. Add verified profiles like GitHub, LinkedIn, or Email.
          </div>
        ) : (
          items.map((item, idx) => (
            <div key={item.id || idx} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${item.enabled ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100' : 'border-dashed border-slate-200 dark:border-slate-800 text-slate-400 opacity-60'}`}>
                  <SocialPlatformIcon icon={item.icon || item.platform} className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-semibold ${item.enabled ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                      {item.label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {[
                        item.showInHeader && 'Header',
                        item.showInHero && 'Hero',
                        item.showInAbout && 'About',
                        item.showInContact && 'Contact',
                        item.showInFooter && 'Footer',
                      ].filter(Boolean).join(' · ') || 'Hidden'}
                    </span>
                  </div>
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline truncate max-w-md">
                    <span className="truncate">{item.url}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>

              {canWrite && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleEnabled(item)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer ${item.enabled ? 'border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                  >
                    {item.enabled ? 'Active' : 'Disabled'}
                  </button>
                  <button type="button" disabled={idx === 0} onClick={() => void handleMove(idx, -1)} aria-label="Move up" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button type="button" disabled={idx === items.length - 1} onClick={() => void handleMove(idx, 1)} aria-label="Move down" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => openEdit(item)} aria-label="Edit social link" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => void handleDelete(item)} aria-label="Delete social link" className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <AdminModal title={editingId ? 'Edit Social Link' : 'Add Social Link'} onClose={() => setModalOpen(false)}>
          <form onSubmit={handleSave} className="space-y-4">
            {err && <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Platform">
                <select className={inputClass} value={form.platform} onChange={(e) => handlePlatformChange(e.target.value as SocialPlatformKey)}>
                  {SOCIAL_PLATFORM_CATALOG.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Display Label">
                <input className={inputClass} required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              </Field>
            </div>
            {form.platform === 'custom' && (
              <Field label="Custom Platform Name">
                <input className={inputClass} value={form.customPlatformName} onChange={(e) => setForm({ ...form, customPlatformName: e.target.value })} placeholder="e.g., Mastodon, Bluesky, Behance" />
              </Field>
            )}
            <Field label="Profile URL or mailto:">
              <input className={inputClass} required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder={activePlatformMeta?.placeholder || 'https://...'} />
            </Field>
            <Field label="Accessibility Label (aria-label)">
              <input className={inputClass} value={form.ariaLabel} onChange={(e) => setForm({ ...form, ariaLabel: e.target.value })} placeholder={`Visit ${form.label} profile`} />
            </Field>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              {[
                { key: 'enabled' as const, label: 'Enabled publicly' },
                { key: 'openInNewTab' as const, label: 'Open in new tab' },
                { key: 'showInHeader' as const, label: 'Show in Header' },
                { key: 'showInHero' as const, label: 'Show in Hero' },
                { key: 'showInAbout' as const, label: 'Show in About' },
                { key: 'showInContact' as const, label: 'Show in Contact' },
                { key: 'showInFooter' as const, label: 'Show in Footer' },
              ].map((t) => (
                <label key={t.key} className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={form[t.key]}
                    onChange={(e) => setForm({ ...form, [t.key]: e.target.checked })}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white cursor-pointer">Save Link</button>
            </div>
          </form>
        </AdminModal>
      )}
    </div>
  );
}
