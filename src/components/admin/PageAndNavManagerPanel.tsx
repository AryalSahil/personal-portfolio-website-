import { useEffect, useState, useCallback, type FormEvent, type ChangeEvent } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Lock,
  Upload,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  fetchAdminCollection,
  createContentDoc,
  updateContentDoc,
  deleteContentDoc,
  reorderContentDocs,
  uploadMediaFile,
} from '../../lib/dataService.ts';
import { subscribePortfolioSync } from '../../lib/liveSync.ts';
import { pageSettingSchema, navigationSettingSchema } from '../../shared/validation.ts';
import type { NavGroupKey, NavigationSetting, PageSetting } from '../../shared/types.ts';
import { AdminModal, Field, inputClass } from './AdminFormPrimitives.tsx';

type PageRow = PageSetting & { id: string };
type NavRow = NavigationSetting & { id: string };

const GROUP_LABELS: Record<NavGroupKey, string> = {
  primary: 'Top Bar (Primary)',
  dropdown_work: 'Work Dropdown',
  dropdown_credentials: 'Profile Dropdown',
  footer: 'Footer Only',
};

function isProtectedPath(slug: string, flag?: boolean): boolean {
  return Boolean(flag) || slug === '/' || slug === '/contact' || slug === '/admin';
}

export function PageAndNavManagerPanel({
  actor,
  canWrite,
  onPortfolioChanged,
}: {
  actor: { uid: string; email: string };
  canWrite: boolean;
  onPortfolioChanged: () => void;
}) {
  const [subTab, setSubTab] = useState<'pages' | 'navigation'>('pages');
  const [pages, setPages] = useState<PageRow[]>([]);
  const [navItems, setNavItems] = useState<NavRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [uploadingField, setUploadingField] = useState<'bannerUrl' | 'ogImageUrl' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [editingPage, setEditingPage] = useState<Partial<PageRow> | null>(null);
  const [editingNav, setEditingNav] = useState<Partial<NavRow> | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'page' | 'nav'; id: string; label: string } | null>(null);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const notify = useCallback((text: string) => {
    setMsg(text);
    window.setTimeout(() => setMsg((cur) => (cur === text ? null : cur)), 4000);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [p, n] = await Promise.all([
        fetchAdminCollection<PageRow>('pageSettings', undefined, 100),
        fetchAdminCollection<NavRow>('navigationSettings', undefined, 100),
      ]);
      setPages(p);
      setNavItems(n);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load page and navigation settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsub = subscribePortfolioSync({
      includeAdminOnly: true,
      onSync: (evt) => {
        if (
          evt.module === 'all' ||
          evt.module === 'pageSettings' ||
          evt.module === 'navigationSettings' ||
          evt.module === 'system'
        ) {
          void load();
        }
      },
    });
    return () => unsub();
  }, [load]);

  const togglePageEnabled = async (row: PageRow) => {
    if (!canWrite) return;
    if (isProtectedPath(row.slug, row.isSystemProtected)) {
      setErr(`"${row.slug}" is a protected system route and cannot be disabled.`);
      return;
    }
    setErr(null);
    try {
      await updateContentDoc(
        'pageSettings',
        row.id,
        { enabled: !row.enabled },
        actor,
        `${row.title} enabled=${!row.enabled}`,
      );
      notify(`${row.title} is now ${!row.enabled ? 'visible' : 'hidden'} on the public site.`);
      onPortfolioChanged();
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to toggle page.');
    }
  };

  const toggleNavEnabled = async (row: NavRow) => {
    if (!canWrite) return;
    setErr(null);
    try {
      await updateContentDoc(
        'navigationSettings',
        row.id,
        { enabled: !row.enabled },
        actor,
        `${row.label} enabled=${!row.enabled}`,
      );
      notify(`Navigation item "${row.label}" ${!row.enabled ? 'shown' : 'hidden'}.`);
      onPortfolioChanged();
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to update navigation item.');
    }
  };

  const moveItem = async (kind: 'pageSettings' | 'navigationSettings', id: string, dir: -1 | 1) => {
    if (!canWrite || reordering) return;
    const list = kind === 'pageSettings' ? pages : navItems;
    const idx = list.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    const next = [...list];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    if (kind === 'pageSettings') setPages(next as PageRow[]);
    else setNavItems(next as NavRow[]);
    setReordering(true);
    setErr(null);
    try {
      await reorderContentDocs(
        kind,
        next.map((r) => r.id),
      );
      notify('Order updated and synchronized.');
      onPortfolioChanged();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Reorder failed.');
      await load();
    } finally {
      setReordering(false);
    }
  };

  const handlePageImageUpload = async (
    field: 'bannerUrl' | 'ogImageUrl',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingPage) return;
    setModalErr(null);
    setUploadingField(field);
    try {
      const saved = await uploadMediaFile(file, 'general', editingPage.title || file.name, actor);
      setEditingPage((prev) => (prev ? { ...prev, [field]: saved.url } : prev));
    } catch (error) {
      setModalErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const savePage = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPage || !canWrite) return;
    setModalErr(null);

    const isProtected = isProtectedPath(editingPage.slug || '', editingPage.isSystemProtected);
    const featuredRaw = editingPage.featuredSections;
    const featuredSections = Array.isArray(featuredRaw)
      ? featuredRaw
      : String(featuredRaw || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const parsed = pageSettingSchema.safeParse({
      slug: editingPage.slug || '',
      title: editingPage.title || '',
      description: editingPage.description || '',
      bannerUrl: editingPage.bannerUrl || '',
      seoTitle: editingPage.seoTitle || '',
      seoDescription: editingPage.seoDescription || '',
      ogImageUrl: editingPage.ogImageUrl || '',
      featuredSections,
      enabled: isProtected ? true : editingPage.enabled !== false,
      isSystemProtected: isProtected,
      sortOrder: Number(editingPage.sortOrder ?? 10),
    });

    if (!parsed.success) {
      setModalErr(parsed.error.issues[0]?.message || 'Invalid page settings.');
      return;
    }

    setSaving(true);
    try {
      if (editingPage.id) {
        await updateContentDoc('pageSettings', editingPage.id, parsed.data, actor, parsed.data.title);
        notify(`Page "${parsed.data.title}" updated.`);
      } else {
        await createContentDoc('pageSettings', parsed.data, actor, parsed.data.title);
        notify(`Page "${parsed.data.title}" created.`);
      }
      setEditingPage(null);
      onPortfolioChanged();
      await load();
    } catch (error) {
      setModalErr(error instanceof Error ? error.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const saveNav = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingNav || !canWrite) return;
    setModalErr(null);

    const parsed = navigationSettingSchema.safeParse({
      label: editingNav.label || '',
      href: editingNav.href || '',
      group: editingNav.group || 'primary',
      enabled: editingNav.enabled !== false,
      sortOrder: Number(editingNav.sortOrder ?? 10),
    });

    if (!parsed.success) {
      setModalErr(parsed.error.issues[0]?.message || 'Invalid navigation item.');
      return;
    }

    setSaving(true);
    try {
      if (editingNav.id) {
        await updateContentDoc('navigationSettings', editingNav.id, parsed.data, actor, parsed.data.label);
        notify(`Navigation link "${parsed.data.label}" updated.`);
      } else {
        await createContentDoc('navigationSettings', parsed.data, actor, parsed.data.label);
        notify(`Navigation link "${parsed.data.label}" added.`);
      }
      setEditingNav(null);
      onPortfolioChanged();
      await load();
    } catch (error) {
      setModalErr(error instanceof Error ? error.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete || !canWrite) return;
    setErr(null);
    try {
      const col = confirmDelete.kind === 'page' ? 'pageSettings' : 'navigationSettings';
      await deleteContentDoc(col, confirmDelete.id, actor, confirmDelete.label);
      notify(`"${confirmDelete.label}" removed.`);
      setConfirmDelete(null);
      onPortfolioChanged();
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Delete failed.');
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Pages &amp; Navigation
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Enable/disable public pages, edit page titles, banners, SEO metadata, and customize header navigation groups.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setModalErr(null);
              if (subTab === 'pages') {
                setEditingPage({
                  slug: '/',
                  title: '',
                  description: '',
                  bannerUrl: '',
                  seoTitle: '',
                  seoDescription: '',
                  ogImageUrl: '',
                  featuredSections: [],
                  enabled: true,
                  isSystemProtected: false,
                  sortOrder: (pages.length + 1) * 10,
                });
              } else {
                setEditingNav({
                  label: '',
                  href: '/',
                  group: 'dropdown_work',
                  enabled: true,
                  sortOrder: (navItems.length + 1) * 10,
                });
              }
            }}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{subTab === 'pages' ? 'New Page Meta' : 'New Nav Link'}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        <button
          type="button"
          onClick={() => setSubTab('pages')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'pages'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Page Settings ({pages.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('navigation')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'navigation'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Navigation Menu ({navItems.length})
        </button>
      </div>

      {msg && (
        <div role="status" className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {confirmDelete && (
        <div role="alert" className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <p className="text-red-800 dark:text-red-200">
            Delete <strong>{confirmDelete.label}</strong>? This immediately updates the public navigation.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void executeDelete()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading configuration...</div>
        ) : subTab === 'pages' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Page</th>
                  <th className="px-5 py-3 font-medium">Route</th>
                  <th className="px-5 py-3 font-medium">Visibility</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pages.map((row, idx) => {
                  const locked = isProtectedPath(row.slug, row.isSystemProtected);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        <span className="inline-flex items-center gap-2">
                          <span>{row.title}</span>
                          {locked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {row.slug}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <span
                          className={
                            row.enabled
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {row.enabled ? 'Visible' : 'Hidden'}
                          {locked ? ' · Protected' : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                disabled={reordering || idx === 0}
                                onClick={() => void moveItem('pageSettings', row.id, -1)}
                                title="Move up"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={reordering || idx === pages.length - 1}
                                onClick={() => void moveItem('pageSettings', row.id, 1)}
                                title="Move down"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => void togglePageEnabled(row)}
                                title={locked ? 'Protected system route' : row.enabled ? 'Hide page' : 'Show page'}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                {row.enabled ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setModalErr(null);
                              setEditingPage({ ...row });
                            }}
                            title="Edit page metadata"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {canWrite && !locked && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ kind: 'page', id: row.id, label: row.title })
                              }
                              title="Delete page settings"
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Label</th>
                  <th className="px-5 py-3 font-medium">Route</th>
                  <th className="px-5 py-3 font-medium">Group</th>
                  <th className="px-5 py-3 font-medium">State</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {navItems.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {row.label}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {row.href}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {GROUP_LABELS[row.group] || row.group}
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <span
                        className={
                          row.enabled
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {row.enabled ? 'Shown' : 'Hidden'}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              disabled={reordering || idx === 0}
                              onClick={() => void moveItem('navigationSettings', row.id, -1)}
                              title="Move up"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={reordering || idx === navItems.length - 1}
                              onClick={() => void moveItem('navigationSettings', row.id, 1)}
                              title="Move down"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleNavEnabled(row)}
                              title={row.enabled ? 'Hide link' : 'Show link'}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {row.enabled ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setModalErr(null);
                            setEditingNav({ ...row });
                          }}
                          title="Edit link"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ kind: 'nav', id: row.id, label: row.label })
                            }
                            title="Delete link"
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingPage && (
        <AdminModal
          title={editingPage.id ? `Edit Page: ${editingPage.title}` : 'New Page Metadata'}
          onClose={() => setEditingPage(null)}
        >
          <form onSubmit={savePage} className="space-y-4">
            {modalErr && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                {modalErr}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Page Title">
                <input
                  className={inputClass}
                  value={editingPage.title || ''}
                  onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
                />
              </Field>
              <Field label="Route Slug (e.g., /services)">
                <input
                  className={inputClass}
                  value={editingPage.slug || ''}
                  disabled={isProtectedPath(editingPage.slug || '', editingPage.isSystemProtected)}
                  onChange={(e) => setEditingPage({ ...editingPage, slug: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro Description">
              <textarea
                rows={3}
                className={inputClass}
                value={editingPage.description || ''}
                onChange={(e) => setEditingPage({ ...editingPage, description: e.target.value })}
              />
            </Field>
            <Field label="Banner Image URL">
              <div className="flex items-center gap-2">
                <input
                  className={inputClass}
                  value={editingPage.bannerUrl || ''}
                  onChange={(e) => setEditingPage({ ...editingPage, bannerUrl: e.target.value })}
                />
                {canWrite && (
                  <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'bannerUrl' ? '...' : 'Upload'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" onChange={(e) => void handlePageImageUpload('bannerUrl', e)} />
                  </label>
                )}
              </div>
            </Field>
            <Field label="SEO Title (optional)">
              <input
                className={inputClass}
                value={editingPage.seoTitle || ''}
                onChange={(e) => setEditingPage({ ...editingPage, seoTitle: e.target.value })}
              />
            </Field>
            <Field label="SEO Meta Description (optional)">
              <textarea
                rows={2}
                className={inputClass}
                value={editingPage.seoDescription || ''}
                onChange={(e) => setEditingPage({ ...editingPage, seoDescription: e.target.value })}
              />
            </Field>
            <Field label="Open Graph Image URL (optional)">
              <div className="flex items-center gap-2">
                <input
                  className={inputClass}
                  value={editingPage.ogImageUrl || ''}
                  onChange={(e) => setEditingPage({ ...editingPage, ogImageUrl: e.target.value })}
                />
                {canWrite && (
                  <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'ogImageUrl' ? '...' : 'Upload'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" onChange={(e) => void handlePageImageUpload('ogImageUrl', e)} />
                  </label>
                )}
              </div>
            </Field>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={
                  isProtectedPath(editingPage.slug || '', editingPage.isSystemProtected)
                    ? true
                    : editingPage.enabled !== false
                }
                disabled={isProtectedPath(editingPage.slug || '', editingPage.isSystemProtected)}
                onChange={(e) => setEditingPage({ ...editingPage, enabled: e.target.checked })}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>
                Enabled on public website
                {isProtectedPath(editingPage.slug || '', editingPage.isSystemProtected)
                  ? ' (protected system route)'
                  : ''}
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setEditingPage(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer">
                {saving ? 'Saving...' : 'Save Page'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {editingNav && (
        <AdminModal
          title={editingNav.id ? `Edit Nav Link: ${editingNav.label}` : 'New Navigation Link'}
          onClose={() => setEditingNav(null)}
        >
          <form onSubmit={saveNav} className="space-y-4">
            {modalErr && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                {modalErr}
              </div>
            )}
            <Field label="Menu Label">
              <input
                className={inputClass}
                value={editingNav.label || ''}
                onChange={(e) => setEditingNav({ ...editingNav, label: e.target.value })}
              />
            </Field>
            <Field label="Destination Route (starts with /)">
              <input
                className={inputClass}
                value={editingNav.href || ''}
                onChange={(e) => setEditingNav({ ...editingNav, href: e.target.value })}
              />
            </Field>
            <Field label="Navigation Group">
              <select
                className={inputClass}
                value={editingNav.group || 'primary'}
                onChange={(e) => setEditingNav({ ...editingNav, group: e.target.value as NavGroupKey })}
              >
                <option value="primary">Top Bar (Primary)</option>
                <option value="dropdown_work">Work Dropdown</option>
                <option value="dropdown_credentials">Profile Dropdown</option>
                <option value="footer">Footer Only</option>
              </select>
            </Field>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={editingNav.enabled !== false}
                onChange={(e) => setEditingNav({ ...editingNav, enabled: e.target.checked })}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>Visible in navigation menu</span>
            </label>
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setEditingNav(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer">
                {saving ? 'Saving...' : 'Save Link'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </div>
  );
}
