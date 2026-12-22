import { useEffect, useState, useMemo, useCallback, useRef, type DragEvent, type ChangeEvent, type FormEvent } from 'react';
import {
  Upload,
  Trash2,
  Copy,
  Check,
  Search,
  FileText,
  Link2,
  LayoutGrid,
  List,
  Pencil,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
  X,
} from 'lucide-react';
import {
  fetchAdminCollection,
  uploadMediaFileWithProgress,
  addExternalMediaLink,
  updateMediaMetadata,
  deleteMediaRecord,
  cleanupOrphanedMedia,
  formatDateTime,
} from '../../lib/dataService.ts';
import type { MediaFile, MediaCategory, MediaUsageReference } from '../../shared/types.ts';
import { formatFileSize, isDocumentMimeType, MIME_TYPE_LABELS } from '../../shared/mediaDefaults.ts';
import { SafeImage } from '../ui/SafeImage.tsx';
import { useToast } from '../ui/ToastProvider.tsx';
import { AdminModal, Field, inputClass, PaginationBar } from './AdminFormPrimitives.tsx';

const CATEGORIES: MediaCategory[] = [
  'profile', 'logo', 'icon', 'banner', 'project', 'certificate', 'blog', 'service', 'speaker', 'client', 'startup', 'team', 'document', 'general',
];

const PAGE_SIZE = 12;

export function MediaLibraryPanel({
  actor,
  canWrite,
}: {
  actor: { uid: string; email: string };
  canWrite: boolean;
}) {
  const { notify } = useToast();
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'document' | 'logo' | 'icon'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'size'>('newest');
  const [page, setPage] = useState(1);

  const [category, setCategory] = useState<MediaCategory>('project');
  const [altText, setAltText] = useState('');
  const [dragging, setDragging] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<Array<{ id: string; name: string; progress: number; status: 'uploading' | 'done' | 'error'; error?: string }>>([]);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkMime, setLinkMime] = useState('image/webp');
  const [linkAlt, setLinkAlt] = useState('');

  const [editing, setEditing] = useState<MediaFile | null>(null);
  const [editForm, setEditForm] = useState({ originalName: '', title: '', altText: '', description: '', category: 'general' as MediaCategory });

  const [deleteWarning, setDeleteWarning] = useState<{ file: MediaFile; usage: MediaUsageReference[] } | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setFiles(await fetchAdminCollection<MediaFile>('mediaFiles', 'createdAt', 300));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load media library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = files.filter((f) => {
      const isDoc = isDocumentMimeType(f.mimeType || '');
      if (typeFilter === 'image' && isDoc) return false;
      if (typeFilter === 'document' && !isDoc) return false;
      if (typeFilter === 'logo' && f.category !== 'logo') return false;
      if (typeFilter === 'icon' && f.category !== 'icon') return false;
      if (!q) return true;
      return (
        f.originalName.toLowerCase().includes(q) ||
        (f.altText || '').toLowerCase().includes(q) ||
        (f.title || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.originalName.localeCompare(b.originalName);
      if (sortBy === 'size') return (b.sizeBytes || 0) - (a.sizeBytes || 0);
      if (sortBy === 'oldest') return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [files, search, typeFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const processBatchUpload = async (fileList: FileList | File[]) => {
    if (!canWrite) return;
    const items = Array.from(fileList);
    if (items.length === 0) return;
    setErr(null);

    for (const file of items) {
      const qid = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setUploadQueue((prev) => [...prev, { id: qid, name: file.name, progress: 5, status: 'uploading' }]);
      try {
        await uploadMediaFileWithProgress(file, {
          category,
          altText: altText || file.name.replace(/\.[^.]+$/, ''),
          onProgress: (percent) => {
            setUploadQueue((prev) => prev.map((q) => (q.id === qid ? { ...q, progress: percent } : q)));
          },
        });
        setUploadQueue((prev) => prev.map((q) => (q.id === qid ? { ...q, progress: 100, status: 'done' } : q)));
        notify(`Uploaded ${file.name}`, 'success');
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Upload failed.';
        setUploadQueue((prev) => prev.map((q) => (q.id === qid ? { ...q, status: 'error', error: msg } : q)));
        notify(msg, 'error');
      }
    }
    setAltText('');
    await load();
    window.setTimeout(() => {
      setUploadQueue((prev) => prev.filter((q) => q.status === 'uploading' || q.status === 'error'));
    }, 3500);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      void processBatchUpload(e.dataTransfer.files);
    }
  };

  const handleAddLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setErr(null);
    try {
      await addExternalMediaLink({
        originalName: linkName,
        url: linkUrl,
        mimeType: linkMime,
        category,
        altText: linkAlt,
      }, actor);
      setShowLinkModal(false);
      setLinkName('');
      setLinkUrl('');
      setLinkAlt('');
      notify('External media URL registered.', 'success');
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not save link.');
    }
  };

  const openEdit = (f: MediaFile) => {
    setEditing(f);
    setEditForm({
      originalName: f.originalName,
      title: f.title || '',
      altText: f.altText || '',
      description: f.description || '',
      category: f.category,
    });
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing?.id) return;
    try {
      await updateMediaMetadata(editing.id, editForm);
      setEditing(null);
      notify('Media metadata updated.', 'success');
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Metadata update failed.', 'error');
    }
  };

  const handleReplaceFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replacingId) return;
    try {
      await uploadMediaFileWithProgress(file, {
        category: 'general',
        replaceId: replacingId,
      });
      notify('File replaced and live references updated.', 'success');
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Replacement failed.', 'error');
    } finally {
      setReplacingId(null);
    }
  };

  const handleDelete = async (f: MediaFile, force = false) => {
    if (!canWrite) return;
    try {
      const res = await deleteMediaRecord(f, actor, force);
      if ('inUse' in res) {
        setDeleteWarning({ file: f, usage: res.usage });
        return;
      }
      setDeleteWarning(null);
      notify(`Deleted ${f.originalName}`, 'success');
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Delete failed.', 'error');
    }
  };

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      notify('Media URL copied.', 'success');
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      notify('Clipboard unavailable.', 'error');
    }
  };

  const handleCleanup = async () => {
    if (!canWrite) return;
    try {
      const res = await cleanupOrphanedMedia();
      await load();
      notify(
        res.removedFiles > 0 || res.removedRecords > 0
          ? `Removed ${res.removedFiles} unused file(s) and ${res.removedRecords} record(s).`
          : 'All stored media files are currently referenced.',
        'info',
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Cleanup failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={replaceInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.gif,.avif,.svg,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
        className="hidden"
        onChange={(e) => void handleReplaceFile(e)}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Media Library</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Centralized upload &amp; asset library supporting images, sanitized SVGs, and documents with reference checking.
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onClick={() => void handleCleanup()} className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clean Unused</span>
            </button>
            <button type="button" onClick={() => setShowLinkModal(true)} className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
              <Link2 className="w-3.5 h-3.5" />
              <span>Paste External URL</span>
            </button>
          </div>
        )}
      </div>

      {err && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{err}</div>}

      {/* Drag & drop multi-file upload bar */}
      {canWrite && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border border-dashed p-5 transition-colors ${
            dragging
              ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <Field label="Default Category">
                <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as MediaCategory)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            <div className="md:col-span-6">
              <Field label="Alt text (accessibility, optional)">
                <input className={inputClass} value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Describe the uploaded image or document" />
              </Field>
            </div>
            <div className="md:col-span-3">
              <label className="w-full px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90 inline-flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Upload Files</span>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.gif,.avif,.svg,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void processBatchUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
          {uploadQueue.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              {uploadQueue.map((item) => (
                <div key={item.id} className="flex items-center gap-3 text-xs">
                  <span className="truncate flex-1 font-medium text-slate-700 dark:text-slate-300">{item.name}</span>
                  {item.status === 'error' ? (
                    <span className="text-red-600 dark:text-red-400">{item.error}</span>
                  ) : (
                    <div className="w-36 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-blue-600 transition-all" style={{ width: `${item.progress}%` }} />
                      </div>
                      <span className="font-mono tabular-nums text-slate-500 w-9 text-right">{item.progress}%</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search, filter, sort, view mode */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <label className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name, alt text, title..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            />
          </label>
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value as typeof typeFilter); setPage(1); }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <option value="all">All types</option>
            <option value="image">Images</option>
            <option value="document">Documents</option>
            <option value="logo">Logos</option>
            <option value="icon">Icons</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name (A–Z)</option>
            <option value="size">Largest first</option>
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
          <button
            type="button"
            aria-label="Grid view"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'grid' ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="List view"
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'list' ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : paged.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No media files match your current filter.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {paged.map((f) => {
            const isDoc = isDocumentMimeType(f.mimeType || '');
            return (
              <div key={f.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                {isDoc ? (
                  <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800/80 flex flex-col items-center justify-center gap-2 text-slate-500 p-4 text-center">
                    <FileText className="w-7 h-7" />
                    <span className="text-xs font-medium">{MIME_TYPE_LABELS[f.mimeType] || f.mimeType}</span>
                  </div>
                ) : (
                  <SafeImage src={f.url} alt={f.altText || f.originalName} containerClassName="aspect-[16/10] bg-slate-100 dark:bg-slate-800" />
                )}
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{f.title || f.originalName}</p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      {f.category} · {formatFileSize(f.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => void handleCopy(f.id || '', f.url)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === f.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === f.id ? 'Copied' : 'Copy URL'}</span>
                    </button>
                    {canWrite && (
                      <div className="flex items-center gap-1">
                        <a href={f.url} target="_blank" rel="noopener noreferrer" aria-label="Open file" className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button type="button" aria-label="Edit metadata" onClick={() => openEdit(f)} className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {f.id && (
                          <button
                            type="button"
                            aria-label="Replace file"
                            onClick={() => {
                              setReplacingId(f.id || null);
                              replaceInputRef.current?.click();
                            }}
                            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button type="button" aria-label="Delete file" onClick={() => void handleDelete(f)} className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Asset</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 font-medium">Uploaded</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paged.map((f) => {
                const isDoc = isDocumentMimeType(f.mimeType || '');
                return (
                  <tr key={f.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-8 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                          {isDoc ? <FileText className="w-4 h-4 text-slate-500" /> : <img src={f.url} alt="" className="w-full h-full object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[240px]">{f.title || f.originalName}</p>
                          <p className="text-[11px] font-mono text-slate-500 truncate max-w-[240px]">{f.altText || f.mimeType}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{f.category}</td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-500">{formatFileSize(f.sizeBytes)}</td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">{formatDateTime(f.createdAt)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" onClick={() => void handleCopy(f.id || '', f.url)} className="px-2 py-1 text-xs text-blue-600 dark:text-blue-400 cursor-pointer">Copy</button>
                      {canWrite && (
                        <>
                          <button type="button" onClick={() => openEdit(f)} className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">Edit</button>
                          <button type="button" onClick={() => void handleDelete(f)} className="px-2 py-1 text-xs text-red-500 cursor-pointer">Delete</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && <PaginationBar page={page} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} />}

      {/* Register External URL Modal */}
      {showLinkModal && (
        <AdminModal title="Register External Media URL" onClose={() => setShowLinkModal(false)}>
          <form onSubmit={handleAddLink} className="space-y-4">
            <Field label="Display Name"><input className={inputClass} required value={linkName} onChange={(e) => setLinkName(e.target.value)} /></Field>
            <Field label="HTTPS URL"><input className={inputClass} required value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://..." /></Field>
            <Field label="Alt Text"><input className={inputClass} value={linkAlt} onChange={(e) => setLinkAlt(e.target.value)} placeholder="Description of asset" /></Field>
            <Field label="MIME Type">
              <select className={inputClass} value={linkMime} onChange={(e) => setLinkMime(e.target.value)}>
                {Object.entries(MIME_TYPE_LABELS).map(([mime, label]) => (
                  <option key={mime} value={mime}>{label}</option>
                ))}
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowLinkModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white cursor-pointer">Save</button>
            </div>
          </form>
        </AdminModal>
      )}

      {/* Edit Metadata Modal */}
      {editing && (
        <AdminModal title="Edit Media Metadata" onClose={() => setEditing(null)}>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <Field label="Display Name"><input className={inputClass} required value={editForm.originalName} onChange={(e) => setEditForm({ ...editForm, originalName: e.target.value })} /></Field>
            <Field label="Title"><input className={inputClass} value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} /></Field>
            <Field label="Alt Text (SEO & Accessibility)"><input className={inputClass} value={editForm.altText} onChange={(e) => setEditForm({ ...editForm, altText: e.target.value })} /></Field>
            <Field label="Description"><textarea rows={3} className={inputClass} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} /></Field>
            <Field label="Category">
              <select className={inputClass} value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value as MediaCategory })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white cursor-pointer">Save Metadata</button>
            </div>
          </form>
        </AdminModal>
      )}

      {/* Delete Reference Warning Modal */}
      {deleteWarning && (
        <AdminModal title="Asset Currently In Use" onClose={() => setDeleteWarning(null)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3 text-amber-700 dark:text-amber-300 text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>
                <strong>{deleteWarning.file.originalName}</strong> is actively referenced in{' '}
                {deleteWarning.usage.length} place(s). Deleting it may leave broken images or links.
              </p>
            </div>
            <ul className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {deleteWarning.usage.map((u, idx) => (
                <li key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{u.label}</span>
                  <span className="font-mono text-slate-500">{u.module}.{u.field}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteWarning(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 inline-flex items-center gap-1 cursor-pointer">
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(deleteWarning.file, true)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
              >
                Delete Anyway
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
