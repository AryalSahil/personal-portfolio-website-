import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import {
  Upload,
  Link2,
  FolderOpen,
  Trash2,
  Copy,
  Check,
  X,
  FileText,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { uploadMediaFileWithProgress } from '../../lib/dataService.ts';
import type { MediaCategory, MediaFile } from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';
import { useToast } from '../ui/ToastProvider.tsx';
import { MediaPickerModal } from './MediaPickerModal.tsx';

export interface SmartMediaFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string, picked?: MediaFile) => void;
  category?: MediaCategory;
  accept?: 'image' | 'document' | 'all';
  hint?: string;
  disabled?: boolean;
  aspectClass?: string;
  objectPosition?: string;
  onObjectPositionChange?: (pos: string) => void;
  altTextDefault?: string;
}

const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.avif,.svg,image/*';
const DOC_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt';
const ALL_ACCEPT = `${IMAGE_ACCEPT},${DOC_ACCEPT}`;

const POSITIONS = [
  { label: 'Center', value: 'center center' },
  { label: 'Top', value: 'center top' },
  { label: 'Bottom', value: 'center bottom' },
  { label: 'Left', value: 'left center' },
  { label: 'Right', value: 'right center' },
];

export function SmartMediaField({
  label,
  value,
  onChange,
  category = 'general',
  accept = 'image',
  hint,
  disabled = false,
  aspectClass = 'aspect-[16/9]',
  objectPosition = 'center center',
  onObjectPositionChange,
  altTextDefault = '',
}: SmartMediaFieldProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [urlDraft, setUrlDraft] = useState(value || '');
  const [copied, setCopied] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeValue = sanitizeHref(value);
  const isDocUrl =
    Boolean(safeValue) && /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt)(\?|$)/i.test(safeValue || '');
  const acceptAttr = accept === 'image' ? IMAGE_ACCEPT : accept === 'document' ? DOC_ACCEPT : ALL_ACCEPT;

  const runUpload = async (file: File) => {
    setError(null);
    setLastFile(file);
    setUploading(true);
    setProgress(5);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const saved = await uploadMediaFileWithProgress(file, {
        category,
        altText: altTextDefault || file.name.replace(/\.[^.]+$/, ''),
        onProgress: setProgress,
        signal: controller.signal,
      });
      setImgBroken(false);
      onChange(saved.url, saved);
      setUrlDraft(saved.url);
      notify(`Uploaded ${saved.originalName}`, 'success');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Upload cancelled.');
      } else {
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        setError(msg);
        notify(msg, 'error');
      }
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void runUpload(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void runUpload(file);
  };

  const handleApplyUrl = () => {
    setError(null);
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      onChange('');
      return;
    }
    const sanitized = sanitizeHref(trimmed);
    if (!sanitized) {
      setError('Enter a valid https://, http://, or relative / URL.');
      return;
    }
    setImgBroken(false);
    onChange(sanitized);
    notify('External URL applied. Save changes to publish.', 'info');
  };

  const handleCopy = async () => {
    if (!safeValue) return;
    try {
      await navigator.clipboard.writeText(safeValue);
      setCopied(true);
      notify('URL copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      notify('Could not copy URL.', 'error');
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
        {!disabled && (
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-0.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                mode === 'upload'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Upload className="w-3 h-3" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUrlDraft(value || '');
                setMode('url');
              }}
              className={`px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                mode === 'url'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Link2 className="w-3 h-3" />
              <span>Paste URL</span>
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="px-2 py-1 rounded-md inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <FolderOpen className="w-3 h-3" />
              <span>Library</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Preview */}
      {safeValue && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
          {isDocUrl ? (
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                    {safeValue.split('/').pop()}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 truncate">{safeValue}</p>
                </div>
              </div>
              <a
                href={safeValue}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open</span>
              </a>
            </div>
          ) : imgBroken ? (
            <div className="p-6 text-center text-xs text-red-600 dark:text-red-400">
              Preview failed to load. Check that this URL is reachable and points to a valid image.
            </div>
          ) : (
            <div className={`${aspectClass} w-full bg-slate-100 dark:bg-slate-900 relative overflow-hidden`}>
              <img
                src={safeValue}
                alt={altTextDefault || label}
                onError={() => setImgBroken(true)}
                className="w-full h-full object-cover"
                style={{ objectPosition }}
              />
            </div>
          )}

          <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy URL'}</span>
              </button>
              {!disabled && onObjectPositionChange && !isDocUrl && (
                <select
                  value={objectPosition}
                  onChange={(e) => onObjectPositionChange(e.target.value)}
                  aria-label="Image focus position"
                  className="px-2 py-1 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {POSITIONS.map((pos) => (
                    <option key={pos.value} value={pos.value}>
                      Focus: {pos.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {!disabled && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2 py-1 text-[11px] font-medium rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setUrlDraft('');
                    setImgBroken(false);
                  }}
                  className="px-2 py-1 text-[11px] font-medium rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload / Dropzone or URL input */}
      {!disabled && mode === 'upload' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed px-4 py-4 transition-colors text-center ${
            dragging
              ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptAttr}
            onChange={handleFileChange}
            className="hidden"
            disabled={uploading}
          />
          {uploading ? (
            <div className="space-y-2.5 max-w-xs mx-auto">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span>Uploading...</span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Cancel upload</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Drag &amp; drop {accept === 'document' ? 'a document' : accept === 'image' ? 'an image' : 'a file'} here, or
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-blue-600 font-medium hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{safeValue ? 'Upload Replacement' : 'Choose File'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {!disabled && mode === 'url' && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/asset.webp or /api/media/file/..."
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:opacity-90 cursor-pointer shrink-0"
          >
            Apply URL
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400">
          <span>{error}</span>
          {lastFile && !uploading && (
            <button
              type="button"
              onClick={() => void runUpload(lastFile)}
              className="inline-flex items-center gap-1 font-medium underline cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        accept={accept}
        selectedUrl={value}
        onSelect={(media) => {
          setImgBroken(false);
          onChange(media.url, media);
          setUrlDraft(media.url);
          notify(`Selected ${media.originalName}`, 'success');
        }}
      />
    </div>
  );
}
