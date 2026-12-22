import { useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { fetchAdminUploadSettings, saveAdminUploadSettings } from '../../lib/dataService.ts';
import type { UploadSettings } from '../../shared/types.ts';
import { ALLOWED_DOCUMENT_MIME_LIST, ALLOWED_IMAGE_MIME_LIST } from '../../shared/validation.ts';
import { MIME_TYPE_LABELS } from '../../shared/mediaDefaults.ts';
import { useToast } from '../ui/ToastProvider.tsx';
import { Field, inputClass } from './AdminFormPrimitives.tsx';

export function UploadSettingsPanel({ canWrite }: { canWrite: boolean }) {
  const { notify } = useToast();
  const [form, setForm] = useState<UploadSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchAdminUploadSettings()
      .then(setForm)
      .catch(() => notify('Could not load upload settings.', 'error'));
  }, [notify]);

  const toggleMime = (listKey: 'allowedImageTypes' | 'allowedDocumentTypes', mime: string) => {
    if (!form) return;
    const current = form[listKey];
    const next = current.includes(mime) ? current.filter((m) => m !== mime) : [...current, mime];
    setForm({ ...form, [listKey]: next });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.allowedImageTypes.length === 0) {
      notify('Select at least one allowed image MIME type.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveAdminUploadSettings({
        maxImageSizeMb: Number(form.maxImageSizeMb) || 5,
        maxDocumentSizeMb: Number(form.maxDocumentSizeMb) || 10,
        allowSvg: form.allowSvg,
        allowDocuments: form.allowDocuments,
        allowedImageTypes: form.allowedImageTypes,
        allowedDocumentTypes: form.allowedDocumentTypes,
      });
      setForm(saved);
      notify('Upload policy settings saved.', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <div className="p-6 text-sm text-slate-500">Loading upload settings...</div>;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Upload Settings</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Server-enforced file size caps, MIME allowlists, and SVG/document upload policies.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Max Image Size (MB)" hint="Server allows 1–20 MB.">
            <input type="number" min={1} max={20} className={inputClass} value={form.maxImageSizeMb} onChange={(e) => setForm({ ...form, maxImageSizeMb: Number(e.target.value) })} disabled={!canWrite} />
          </Field>
          <Field label="Max Document Size (MB)" hint="Server allows 1–25 MB.">
            <input type="number" min={1} max={25} className={inputClass} value={form.maxDocumentSizeMb} onChange={(e) => setForm({ ...form, maxDocumentSizeMb: Number(e.target.value) })} disabled={!canWrite} />
          </Field>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-sm">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={form.allowSvg} onChange={(e) => setForm({ ...form, allowSvg: e.target.checked })} disabled={!canWrite} className="w-4 h-4 accent-blue-600 rounded" />
            <span>Allow SVG uploads (strictly sanitized server-side &amp; served with sandbox CSP)</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={form.allowDocuments} onChange={(e) => setForm({ ...form, allowDocuments: e.target.checked })} disabled={!canWrite} className="w-4 h-4 accent-blue-600 rounded" />
            <span>Allow document uploads (PDF, Office files, TXT)</span>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Allowed Image Formats</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {ALLOWED_IMAGE_MIME_LIST.map((mime) => (
              <label key={mime} className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={form.allowedImageTypes.includes(mime)} onChange={() => toggleMime('allowedImageTypes', mime)} disabled={!canWrite} className="w-4 h-4 accent-blue-600 rounded" />
                <span>{MIME_TYPE_LABELS[mime] || mime}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Allowed Document Formats</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {ALLOWED_DOCUMENT_MIME_LIST.map((mime) => (
              <label key={mime} className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={form.allowedDocumentTypes.includes(mime)} onChange={() => toggleMime('allowedDocumentTypes', mime)} disabled={!canWrite} className="w-4 h-4 accent-blue-600 rounded" />
                <span>{MIME_TYPE_LABELS[mime] || mime}</span>
              </label>
            ))}
          </div>
        </div>

        {canWrite && (
          <button type="submit" disabled={saving} className="px-5 py-2.5 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer">
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Upload Settings'}</span>
          </button>
        )}
      </div>
    </form>
  );
}
