import { useEffect, useState, type FormEvent } from 'react';
import { Save, Monitor, Smartphone } from 'lucide-react';
import { fetchAdminBranding, saveAdminBranding } from '../../lib/dataService.ts';
import { brandingSettingsSchema } from '../../shared/validation.ts';
import type { BrandingSettings } from '../../shared/types.ts';
import { useToast } from '../ui/ToastProvider.tsx';
import { Field, inputClass } from './AdminFormPrimitives.tsx';
import { SmartMediaField } from './SmartMediaField.tsx';

export function BrandingPanel({
  canWrite,
  onSaved,
}: {
  canWrite: boolean;
  onSaved: () => void;
}) {
  const { notify } = useToast();
  const [form, setForm] = useState<BrandingSettings | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void fetchAdminBranding()
      .then(setForm)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load branding settings.'));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setErr(null);

    const parsed = brandingSettingsSchema.safeParse({
      ...form,
      logoWidth: Number(form.logoWidth) || 32,
      logoHeight: Number(form.logoHeight) || 32,
    });
    if (!parsed.success) {
      setErr(parsed.error.issues[0]?.message || 'Validation failed.');
      return;
    }

    setSaving(true);
    try {
      const updated = await saveAdminBranding(parsed.data);
      setForm(updated);
      notify('Branding & appearance saved live.', 'success');
      onSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <div className="p-6 text-sm text-slate-500">Loading branding settings...</div>;

  const previewLogo =
    previewMode === 'mobile'
      ? form.mobileLogoUrl || form.logoUrl || form.lightLogoUrl
      : form.logoUrl || form.lightLogoUrl;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Branding &amp; Appearance
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage logos, favicons, brand metadata, and global hero/about imagery with live preview.
          </p>
        </div>
        {canWrite && (
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Publish Branding'}</span>
          </button>
        )}
      </div>

      {err && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{err}</div>}

      {/* Live Preview Header Mock */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Live Header Preview</p>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPreviewMode('desktop')}
              className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${previewMode === 'desktop' ? 'bg-slate-100 dark:bg-slate-800 font-medium' : 'text-slate-500'}`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('mobile')}
              className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${previewMode === 'mobile' ? 'bg-slate-100 dark:bg-slate-800 font-medium' : 'text-slate-500'}`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>
        <div className={`mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-5 h-16 flex items-center justify-between ${previewMode === 'mobile' ? 'max-w-[360px]' : 'w-full'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {previewLogo && (
              <img
                src={previewLogo}
                alt={form.brandName}
                style={{ maxWidth: form.logoWidth, maxHeight: form.logoHeight }}
                className="object-contain shrink-0"
              />
            )}
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {form.brandName}
            </span>
          </div>
          {previewMode === 'desktop' ? (
            <div className="flex items-center gap-5 text-xs text-slate-500">
              <span>About</span>
              <span>Work</span>
              <span>Speaking</span>
              <span>Blog</span>
              <span className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-medium">Contact</span>
            </div>
          ) : (
            <span className="text-xs text-slate-500">Menu</span>
          )}
        </div>
      </div>

      {/* Core Identity */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Brand Identity</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Brand Display Name">
            <input className={inputClass} value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} disabled={!canWrite} />
          </Field>
          <Field label="Default Browser Title">
            <input className={inputClass} value={form.siteTitle} onChange={(e) => setForm({ ...form, siteTitle: e.target.value })} disabled={!canWrite} />
          </Field>
        </div>
        <Field label="Brand Description">
          <textarea rows={2} className={inputClass} value={form.brandDescription} onChange={(e) => setForm({ ...form, brandDescription: e.target.value })} disabled={!canWrite} />
        </Field>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Field label="Logo Max Width (px)">
            <input type="number" min={16} max={320} className={inputClass} value={form.logoWidth} onChange={(e) => setForm({ ...form, logoWidth: Number(e.target.value) })} disabled={!canWrite} />
          </Field>
          <Field label="Logo Max Height (px)">
            <input type="number" min={16} max={160} className={inputClass} value={form.logoHeight} onChange={(e) => setForm({ ...form, logoHeight: Number(e.target.value) })} disabled={!canWrite} />
          </Field>
        </div>
      </div>

      {/* Logos & Icons */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Logos &amp; Browser Icons</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SmartMediaField label="Primary Website Logo" value={form.logoUrl} onChange={(v) => setForm({ ...form, logoUrl: v })} category="logo" aspectClass="aspect-[3/1]" disabled={!canWrite} />
          <SmartMediaField label="Alternative Logo" value={form.altLogoUrl} onChange={(v) => setForm({ ...form, altLogoUrl: v })} category="logo" aspectClass="aspect-[3/1]" disabled={!canWrite} />
          <SmartMediaField label="Light-Mode Logo (dark ink)" value={form.lightLogoUrl} onChange={(v) => setForm({ ...form, lightLogoUrl: v })} category="logo" aspectClass="aspect-[3/1]" disabled={!canWrite} />
          <SmartMediaField label="Dark-Mode Logo (light ink)" value={form.darkLogoUrl} onChange={(v) => setForm({ ...form, darkLogoUrl: v })} category="logo" aspectClass="aspect-[3/1]" disabled={!canWrite} />
          <SmartMediaField label="Mobile Compact Logo" value={form.mobileLogoUrl} onChange={(v) => setForm({ ...form, mobileLogoUrl: v })} category="logo" aspectClass="aspect-[3/1]" disabled={!canWrite} />
          <SmartMediaField label="Favicon (PNG/SVG/WEBP)" value={form.faviconUrl} onChange={(v) => setForm({ ...form, faviconUrl: v })} category="icon" aspectClass="aspect-square max-w-[140px]" disabled={!canWrite} />
          <SmartMediaField label="App / Touch Icon (180×180)" value={form.appIconUrl} onChange={(v) => setForm({ ...form, appIconUrl: v })} category="icon" aspectClass="aspect-square max-w-[140px]" disabled={!canWrite} />
        </div>
      </div>

      {/* Global Section Imagery */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Hero, About &amp; Background Imagery</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SmartMediaField
            label="Hero Featured Image"
            value={form.heroImageUrl}
            onChange={(v) => setForm({ ...form, heroImageUrl: v })}
            category="banner"
            objectPosition={form.heroImagePosition}
            onObjectPositionChange={(pos) => setForm({ ...form, heroImagePosition: pos })}
            disabled={!canWrite}
          />
          <SmartMediaField
            label="About Page Portrait"
            value={form.aboutImageUrl}
            onChange={(v) => setForm({ ...form, aboutImageUrl: v })}
            category="profile"
            aspectClass="aspect-[4/5] max-w-[260px]"
            objectPosition={form.aboutImagePosition}
            onObjectPositionChange={(pos) => setForm({ ...form, aboutImagePosition: pos })}
            disabled={!canWrite}
          />
          <SmartMediaField
            label="Default Banner Image"
            value={form.bannerImageUrl}
            onChange={(v) => setForm({ ...form, bannerImageUrl: v })}
            category="banner"
            disabled={!canWrite}
          />
          <SmartMediaField
            label="Subtle Background Texture (optional)"
            value={form.backgroundImageUrl}
            onChange={(v) => setForm({ ...form, backgroundImageUrl: v })}
            category="banner"
            disabled={!canWrite}
          />
          <SmartMediaField
            label="Signature Image (optional)"
            value={form.signatureImageUrl}
            onChange={(v) => setForm({ ...form, signatureImageUrl: v })}
            category="logo"
            aspectClass="aspect-[3/1]"
            disabled={!canWrite}
          />
        </div>
      </div>
    </form>
  );
}
