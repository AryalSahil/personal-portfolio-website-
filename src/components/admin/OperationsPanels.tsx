import { useEffect, useState, useMemo, useCallback, type ChangeEvent, type FormEvent } from 'react';
import { Upload, Trash2, Copy, Check, Search, Plus, FileText, Link as LinkIcon, Eye, EyeOff, ShieldCheck, Download, Database } from 'lucide-react';
import {
  fetchAdminCollection,
  updateContactMessage,
  deleteContentDoc,
  uploadMediaFile,
  addExternalMediaLink,
  deleteMediaRecord,
  cleanupOrphanedMedia,
  markNotificationRead,
  downloadDatabaseBackup,
  restoreDatabaseBackup,
  formatDateTime,
} from '../../lib/dataService.ts';
import type {
  ContactMessage,
  MediaFile,
  MediaCategory,
  NotificationItem,
  AuditLog,
} from '../../shared/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { SafeImage } from '../ui/SafeImage.tsx';
import { AdminModal, Field, inputClass, StatusText } from './AdminFormPrimitives.tsx';

// --- 1. Contact Submissions Panel ---
export function ContactMessagesPanel({
  actor,
  canWrite,
}: {
  actor: { uid: string; email: string };
  canWrite: boolean;
}) {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ContactMessage['status']>('all');
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<ContactMessage['status']>('read');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMessages(await fetchAdminCollection<ContactMessage>('contactMessages', 'createdAt', 100));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load messages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = filter === 'all' ? messages : messages.filter((m) => m.status === filter);

  const openMsg = (m: ContactMessage) => {
    setSelected(m);
    setNote(m.adminNote || '');
    setStatus(m.status);
  };

  const handleUpdate = async () => {
    if (!selected?.id || !canWrite) return;
    try {
      await updateContactMessage(selected.id, { status, adminNote: note }, actor);
      setSelected(null);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Update failed.');
    }
  };

  const handleDelete = async (m: ContactMessage) => {
    if (!m.id || !canWrite) return;
    try {
      await deleteContentDoc('contactMessages', m.id, actor, `message from ${m.name}`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Contact Submissions</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Private inbox protected by admin-only database access rules.</p>
      </div>
      {err && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{err}</div>}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        {(['all', 'new', 'read', 'replied', 'archived'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${filter === st ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            {st}
          </button>
        ))}
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading inbox...</p>
        ) : filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">No messages in this view.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((m) => (
              <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <button type="button" onClick={() => openMsg(m)} className="text-left space-y-1 flex-1 min-w-0 cursor-pointer">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">{m.name}</span>
                    <span>·</span>
                    <span>{m.email}</span>
                    <span>·</span>
                    <StatusText status={m.status} />
                  </div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{m.subject}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.message}</p>
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-slate-400">{formatDateTime(m.createdAt)}</span>
                  {canWrite && (
                    <button type="button" onClick={() => handleDelete(m)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {selected && (
        <AdminModal title={selected.subject} onClose={() => setSelected(null)}>
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">From {selected.name} ({selected.email}) · {formatDateTime(selected.createdAt)}</p>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
              {selected.message}
            </div>
            <Field label="Status">
              <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as ContactMessage['status'])} disabled={!canWrite}>
                <option value="new">new</option>
                <option value="read">read</option>
                <option value="replied">replied</option>
                <option value="archived">archived</option>
              </select>
            </Field>
            <Field label="Internal Admin Note">
              <textarea rows={3} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} disabled={!canWrite} />
            </Field>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setSelected(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">Close</button>
              {canWrite && (
                <button type="button" onClick={handleUpdate} className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white cursor-pointer">Save Update</button>
              )}
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}

// --- 2. Media Library Panel ---
export function MediaLibraryPanel({
  actor,
  canWrite,
}: {
  actor: { uid: string; email: string };
  canWrite: boolean;
}) {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [category, setCategory] = useState<MediaCategory>('project');
  const [altText, setAltText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkMime, setLinkMime] = useState('image/jpeg');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setFiles(await fetchAdminCollection<MediaFile>('mediaFiles', 'createdAt', 100));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load media library.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canWrite) return;
    setErr(null);
    setUploading(true);
    try {
      await uploadMediaFile(file, category, altText, actor);
      setAltText('');
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setErr(null);
    try {
      await addExternalMediaLink({ originalName: linkName, url: linkUrl, mimeType: linkMime, category, altText }, actor);
      setShowLinkModal(false);
      setLinkName('');
      setLinkUrl('');
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not save link.');
    }
  };

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDelete = async (f: MediaFile) => {
    if (!canWrite) return;
    try {
      await deleteMediaRecord(f, actor);
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Delete failed.');
    }
  };

  const handleCleanup = async () => {
    if (!canWrite) return;
    setErr(null);
    try {
      const res = await cleanupOrphanedMedia();
      setErr(null);
      await load();
      alertMsg(
        res.removedFiles > 0 || res.removedRecords > 0
          ? `Removed ${res.removedFiles} unused file(s) and ${res.removedRecords} record(s).`
          : 'All stored media files are currently referenced.',
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Cleanup failed.');
    }
  };

  const [notice, setNotice] = useState<string | null>(null);
  const alertMsg = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((prev) => (prev === text ? null : prev)), 4500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Media Library</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Validated JPG, PNG, WEBP, GIF, and PDF uploads stored on the server with metadata tracking.</p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => void handleCleanup()} className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clean Unused</span>
            </button>
            <button type="button" onClick={() => setShowLinkModal(true)} className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Register URL</span>
            </button>
          </div>
        )}
      </div>

      {notice && <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {err && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{err}</div>}

      {canWrite && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <Field label="Category">
              <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as MediaCategory)}>
                <option value="profile">profile</option>
                <option value="project">project</option>
                <option value="certificate">certificate</option>
                <option value="blog">blog</option>
                <option value="general">general</option>
              </select>
            </Field>
          </div>
          <div className="md:col-span-6">
            <Field label="Alt text (accessibility)">
              <input className={inputClass} value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Concise description of the image or file" />
            </Field>
          </div>
          <div className="md:col-span-3">
            <label className="w-full px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 inline-flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.pdf" className="hidden" disabled={uploading} onChange={handleUpload} />
            </label>
          </div>
        </div>
      )}

      {files.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No media files uploaded yet. Uploaded files appear here with copyable URLs.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {files.map((f) => (
            <div key={f.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
              {f.mimeType === 'application/pdf' ? (
                <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center gap-2 text-slate-500">
                  <FileText className="w-7 h-7" />
                  <span className="text-xs">PDF Document</span>
                </div>
              ) : (
                <SafeImage src={f.url} alt={f.altText || f.originalName} containerClassName="aspect-[16/10] bg-slate-100 dark:bg-slate-800" />
              )}
              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{f.originalName}</p>
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    {f.category} · {f.sizeBytes > 0 ? `${Math.round(f.sizeBytes / 1024)} KB` : 'external'}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleCopy(f.id || '', f.url)}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === f.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === f.id ? 'Copied' : 'Copy URL'}</span>
                  </button>
                  {canWrite && (
                    <button type="button" onClick={() => handleDelete(f)} className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showLinkModal && (
        <AdminModal title="Register External Media URL" onClose={() => setShowLinkModal(false)}>
          <form onSubmit={handleAddLink} className="space-y-4">
            <Field label="Display Name"><input className={inputClass} required value={linkName} onChange={(e) => setLinkName(e.target.value)} /></Field>
            <Field label="HTTPS URL"><input className={inputClass} required value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://..." /></Field>
            <Field label="MIME Type">
              <select className={inputClass} value={linkMime} onChange={(e) => setLinkMime(e.target.value)}>
                <option value="image/jpeg">image/jpeg</option>
                <option value="image/png">image/png</option>
                <option value="image/webp">image/webp</option>
                <option value="application/pdf">application/pdf</option>
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowLinkModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white cursor-pointer">Save</button>
            </div>
          </form>
        </AdminModal>
      )}
    </div>
  );
}

// --- 3. Notification Centre Panel ---
export function NotificationsPanel({
  actor,
  canWrite,
}: {
  actor: { uid: string; email: string };
  canWrite: boolean;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [catFilter, setCatFilter] = useState('all');
  const [readFilter, setReadFilter] = useState<'all' | 'unread'>('all');

  const load = useCallback(async () => {
    setItems(await fetchAdminCollection<NotificationItem>('notifications', 'createdAt', 100));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = items.filter((n) => {
    const cOk = catFilter === 'all' || n.category === catFilter;
    const rOk = readFilter === 'all' || !n.isRead;
    return cOk && rOk;
  });

  const toggleRead = async (n: NotificationItem) => {
    if (!n.id || !canWrite) return;
    await markNotificationRead(n.id, !n.isRead);
    await load();
  };

  const markAllRead = async () => {
    if (!canWrite) return;
    const unread = items.filter((i) => !i.isRead && i.id);
    await Promise.all(unread.map((i) => markNotificationRead(i.id!, true)));
    await load();
  };

  const handleDelete = async (n: NotificationItem) => {
    if (!n.id || !canWrite) return;
    await deleteContentDoc('notifications', n.id, actor, n.title);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Notification Centre</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Alerts for contact inquiries, content changes, uploads, security, and system events.</p>
        </div>
        {canWrite && (
          <button type="button" onClick={markAllRead} className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer shrink-0">
            Mark all read
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          {['all', 'contact', 'content', 'upload', 'auth', 'security', 'system'].map((c) => (
            <option key={c} value={c}>{c === 'all' ? 'All categories' : c}</option>
          ))}
        </select>
        <div className="flex items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          {(['all', 'unread'] as const).map((r) => (
            <button key={r} type="button" onClick={() => setReadFilter(r)} className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${readFilter === r ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No matching notifications.</p>
        ) : (
          filtered.map((n) => (
            <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className={`text-sm font-semibold ${n.isRead ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>{n.title}</span>
                  <span>·</span>
                  <span>{n.category}</span>
                  <span>·</span>
                  <StatusText status={n.severity} />
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">{n.message}</p>
                <p className="text-[11px] font-mono tabular-nums text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>
              {canWrite && (
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => toggleRead(n)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                    {n.isRead ? 'Mark unread' : 'Mark read'}
                  </button>
                  <button type="button" onClick={() => handleDelete(n)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// --- 4. Immutable Audit Logs Panel ---
export function AuditLogsPanel() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    void fetchAdminCollection<AuditLog>('auditLogs', 'createdAt', 100).then(setLogs).catch(() => setLogs([]));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter(
      (l) =>
        !q ||
        l.summary.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.module.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q),
    );
  }, [logs, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Audit Logs</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Append-only immutable administrative history. Entries cannot be modified or deleted.</p>
      </div>
      <label className="relative block w-full sm:w-80">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, action, or module..."
          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        />
      </label>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-5 py-3 font-medium">Timestamp</th>
              <th className="px-5 py-3 font-medium">Actor</th>
              <th className="px-5 py-3 font-medium">Action</th>
              <th className="px-5 py-3 font-medium">Module</th>
              <th className="px-5 py-3 font-medium">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center text-slate-500">No audit logs recorded yet.</td></tr>
            ) : (
              filtered.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">{l.actorEmail}</td>
                  <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">{l.action}</td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">{l.module}</td>
                  <td className="px-5 py-3 text-slate-800 dark:text-slate-200">{l.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- 5. Admin Security & Password Panel ---
export function AdminSecurityPanel() {
  const { envConfigured, expiresAt, changePassword, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [backupBusy, setBackupBusy] = useState<'export' | 'restore' | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{ filename: string; data: unknown; summary: string } | null>(null);

  const handleExportBackup = async () => {
    setBackupMsg(null);
    setBackupBusy('export');
    try {
      const filename = await downloadDatabaseBackup();
      setBackupMsg({ type: 'ok', text: `Downloaded backup snapshot (${filename}).` });
    } catch (err) {
      setBackupMsg({ type: 'err', text: err instanceof Error ? err.message : 'Export failed.' });
    } finally {
      setBackupBusy(null);
    }
  };

  const handleSelectRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const projCount = Array.isArray(parsed.projects) ? parsed.projects.length : 0;
      const postCount = Array.isArray(parsed.blogPosts) ? parsed.blogPosts.length : 0;
      const expCount = Array.isArray(parsed.experiences) ? parsed.experiences.length : 0;
      setPendingRestore({
        filename: file.name,
        data: parsed,
        summary: `${projCount} projects, ${postCount} blog posts, ${expCount} experiences`,
      });
    } catch {
      setBackupMsg({ type: 'err', text: 'Selected file is not valid JSON.' });
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    setBackupMsg(null);
    setBackupBusy('restore');
    try {
      const res = await restoreDatabaseBackup(pendingRestore.data);
      setBackupMsg({
        type: 'ok',
        text: `Restored backup successfully (v${res.version}: ${res.counts.projects ?? 0} projects, ${res.counts.blogPosts ?? 0} blog posts). Public site updated live.`,
      });
      setPendingRestore(null);
    } catch (err) {
      setBackupMsg({ type: 'err', text: err instanceof Error ? err.message : 'Restore failed.' });
    } finally {
      setBackupBusy(null);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 8) {
      setFeedback({ type: 'err', text: 'New password must be at least 8 characters long.' });
      return;
    }
    setSaving(true);
    const result = await changePassword(currentPassword, newPassword);
    setSaving(false);
    if (!result.ok) {
      setFeedback({ type: 'err', text: result.error || 'Could not update password.' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setFeedback({ type: 'ok', text: result.message || 'Password updated successfully.' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Security &amp; Access
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your password-protected private administration session.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Active HTTP-only Session</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Credentials are verified exclusively on the server using salted password hashing, protected by CSRF
              verification and temporary lockout after repeated failed attempts.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Password source</dt>
            <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
              {envConfigured ? 'Environment secret (ADMIN_PASSWORD_HASH)' : 'Configured server hash'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Session expires</dt>
            <dd className="mt-0.5 font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
              {expiresAt ? new Date(expiresAt).toLocaleString('en-IN') : '—'}
            </dd>
          </div>
        </dl>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
          >
            End Current Session (Log Out)
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-lg">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Change Password</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {envConfigured
              ? 'Your password is controlled by the ADMIN_PASSWORD_HASH server secret. Update that secret to rotate your password.'
              : 'Update the admin password stored securely as a bcrypt hash on the server.'}
          </p>
        </div>

        {feedback && (
          <div
            className={`rounded-lg px-4 py-3 text-sm border ${
              feedback.type === 'ok'
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {!envConfigured && (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <Field label="Current Password">
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={`${inputClass} pr-10`}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((p) => !p)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>
            <Field label="New Password (min 8 characters)">
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`${inputClass} pr-10`}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>

      {/* Database Backup & Restore */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-2xl">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Database Backup &amp; Restore</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Export your entire portfolio database as a portable JSON snapshot, or restore from a previous backup with automatic live sync.
            </p>
          </div>
        </div>

        {backupMsg && (
          <div
            className={`rounded-lg px-4 py-3 text-sm border ${
              backupMsg.type === 'ok'
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
            }`}
          >
            {backupMsg.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={backupBusy !== null}
            onClick={() => void handleExportBackup()}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{backupBusy === 'export' ? 'Exporting...' : 'Download JSON Backup'}</span>
          </button>

          <label className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Restore from JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              disabled={backupBusy !== null}
              onChange={(e) => void handleSelectRestoreFile(e)}
            />
          </label>
        </div>

        {pendingRestore && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-amber-900 dark:text-amber-200">Confirm database restore</p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                Restore <span className="font-mono">{pendingRestore.filename}</span> ({pendingRestore.summary})? This replaces current content and immediately updates the live site.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={backupBusy === 'restore'}
                onClick={() => void confirmRestore()}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-60 cursor-pointer"
              >
                {backupBusy === 'restore' ? 'Restoring...' : 'Confirm Restore'}
              </button>
              <button
                type="button"
                disabled={backupBusy === 'restore'}
                onClick={() => setPendingRestore(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
