import { useEffect, useMemo, useState } from 'react';
import { Search, FileText, X, Check } from 'lucide-react';
import { fetchAdminCollection } from '../../lib/dataService.ts';
import type { MediaFile } from '../../shared/types.ts';
import { formatFileSize, isDocumentMimeType } from '../../shared/mediaDefaults.ts';
import { SafeImage } from '../ui/SafeImage.tsx';

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  accept = 'all',
  selectedUrl = '',
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (media: MediaFile) => void;
  accept?: 'all' | 'image' | 'document';
  selectedUrl?: string;
}) {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    void fetchAdminCollection<MediaFile>('mediaFiles', 'createdAt', 200)
      .then((items) => setFiles(items))
      .catch(() => setFiles([]))
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      const isDoc = isDocumentMimeType(f.mimeType || '');
      if (accept === 'image' && isDoc) return false;
      if (accept === 'document' && !isDoc) return false;
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        f.originalName.toLowerCase().includes(q) ||
        (f.altText || '').toLowerCase().includes(q) ||
        (f.title || '').toLowerCase().includes(q) ||
        (f.category || '').toLowerCase().includes(q)
      );
    });
  }, [files, search, categoryFilter, accept]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose from Media Library"
    >
      <div className="w-full max-w-4xl max-h-[85vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Select from Media Library
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reuse an existing uploaded asset or registered URL.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media picker"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
          <label className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filename, title, or alt text..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
            />
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          >
            <option value="all">All categories</option>
            {['profile', 'logo', 'icon', 'banner', 'project', 'certificate', 'blog', 'service', 'speaker', 'client', 'startup', 'team', 'document', 'general'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-[4/3] rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching files found in your Media Library.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((f) => {
                const isDoc = isDocumentMimeType(f.mimeType || '');
                const isSelected = Boolean(selectedUrl && f.url === selectedUrl);
                return (
                  <button
                    key={f.id || f.url}
                    type="button"
                    onClick={() => {
                      onSelect(f);
                      onClose();
                    }}
                    className={`group text-left rounded-xl border overflow-hidden transition-all cursor-pointer flex flex-col ${
                      isSelected
                        ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/40 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-600'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      {isDoc ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-500">
                          <FileText className="w-7 h-7" />
                          <span className="text-[11px] font-mono uppercase">{f.originalName.split('.').pop() || 'FILE'}</span>
                        </div>
                      ) : (
                        <SafeImage
                          src={f.url}
                          alt={f.altText || f.originalName}
                          containerClassName="w-full h-full"
                        />
                      )}
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {f.title || f.originalName}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                        {f.category} · {formatFileSize(f.sizeBytes)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
