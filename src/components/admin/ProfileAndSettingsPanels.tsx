import { useEffect, useState, type FormEvent, type ChangeEvent } from 'react';
import { Save, ExternalLink, Upload } from 'lucide-react';
import {
  fetchAdminProfile,
  saveAdminProfile,
  fetchAdminSettings,
  saveAdminSettings,
  uploadMediaFile,
} from '../../lib/dataService.ts';
import { profileSchema, websiteSettingsSchema } from '../../shared/validation.ts';
import type { Profile, WebsiteSettings } from '../../shared/types.ts';
import { Field, inputClass } from './AdminFormPrimitives.tsx';

export function ProfileManagerPanel({
  mode,
  actor,
  canWrite,
  onSaved,
}: {
  mode: 'profile' | 'about';
  actor: { uid: string; email: string };
  canWrite: boolean;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Profile | null>(null);
  const [rolesText, setRolesText] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleProfileUpload = async (field: 'avatarUrl' | 'heroImageUrl' | 'resumeUrl', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !form) return;
    setErr(null);
    setMsg(null);
    setUploadingField(field);
    try {
      const saved = await uploadMediaFile(
        file,
        'profile',
        field === 'resumeUrl' ? `${form.fullName || 'Resume'} CV` : form.fullName || file.name,
        actor,
      );
      setForm((prev) => (prev ? { ...prev, [field]: saved.url } : prev));
      setMsg(
        field === 'resumeUrl'
          ? 'Resume PDF uploaded. Click Save Changes to publish it live.'
          : 'Image uploaded. Click Save Changes to publish it live.',
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  useEffect(() => {
    void fetchAdminProfile()
      .then((p) => {
        setForm(p);
        setRolesText((p.currentRoles || []).join('\n'));
        setInterestsText((p.technicalInterests || []).join('\n'));
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load profile.'));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setMsg(null);
    setErr(null);

    const candidate = {
      fullName: form.fullName,
      tagline: form.tagline,
      shortBio: form.shortBio,
      aboutIntro: form.aboutIntro || '',
      educationInstitution: form.educationInstitution,
      educationDegree: form.educationDegree,
      expectedGraduation: form.expectedGraduation || '',
      location: form.location,
      avatarUrl: form.avatarUrl || '',
      heroImageUrl: form.heroImageUrl || '',
      resumeUrl: form.resumeUrl || '',
      careerObjectives: form.careerObjectives || '',
      technicalInterests: interestsText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 12),
      currentRoles: rolesText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 8),
      socialLinks: {
        github: form.socialLinks?.github || '',
        linkedin: form.socialLinks?.linkedin || '',
        x: form.socialLinks?.x || '',
        email: form.socialLinks?.email || '',
        website: form.socialLinks?.website || '',
      },
    };

    const parsed = profileSchema.safeParse(candidate);
    if (!parsed.success) {
      setErr(parsed.error.issues[0]?.message || 'Validation failed.');
      return;
    }

    setSaving(true);
    try {
      await saveAdminProfile(parsed.data, actor);
      setMsg('Profile changes published live.');
      onSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return <div className="p-6 text-sm text-slate-500">Loading profile...</div>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {mode === 'profile' ? 'Profile Management' : 'About Section Management'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Updates appear immediately on the public website without redeployment.
        </p>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{err}</div>}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        {mode === 'profile' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name">
                <input className={inputClass} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} disabled={!canWrite} />
              </Field>
              <Field label="Location">
                <input className={inputClass} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} disabled={!canWrite} />
              </Field>
            </div>
            <Field label="Hero Tagline">
              <input className={inputClass} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Short Hero Introduction">
              <textarea rows={3} className={inputClass} value={form.shortBio} onChange={(e) => setForm({ ...form, shortBio: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Current Roles (one per line, max 8)">
              <textarea rows={3} className={inputClass} value={rolesText} onChange={(e) => setRolesText(e.target.value)} disabled={!canWrite} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Profile Avatar URL">
                <div className="flex items-center gap-2">
                  <input className={inputClass} value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} disabled={!canWrite} />
                  {canWrite && (
                    <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingField === 'avatarUrl' ? '...' : 'Upload'}</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" disabled={uploadingField === 'avatarUrl'} onChange={(e) => void handleProfileUpload('avatarUrl', e)} />
                    </label>
                  )}
                </div>
              </Field>
              <Field label="Hero Image URL">
                <div className="flex items-center gap-2">
                  <input className={inputClass} value={form.heroImageUrl} onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })} disabled={!canWrite} />
                  {canWrite && (
                    <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingField === 'heroImageUrl' ? '...' : 'Upload'}</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" disabled={uploadingField === 'heroImageUrl'} onChange={(e) => void handleProfileUpload('heroImageUrl', e)} />
                    </label>
                  )}
                </div>
              </Field>
            </div>
            <Field label="Resume / CV URL (PDF)" hint="Upload a PDF or paste an external link to show the Resume button on Home and About.">
              <div className="flex items-center gap-2">
                <input className={inputClass} value={form.resumeUrl} onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })} placeholder="https:// or /api/media/file/..." disabled={!canWrite} />
                {canWrite && (
                  <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'resumeUrl' ? 'Uploading...' : 'Upload PDF'}</span>
                    <input type="file" accept=".pdf,application/pdf" className="hidden" disabled={uploadingField === 'resumeUrl'} onChange={(e) => void handleProfileUpload('resumeUrl', e)} />
                  </label>
                )}
              </div>
            </Field>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Social Links</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Public Email">
                  <input className={inputClass} value={form.socialLinks?.email || ''} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, email: e.target.value } })} disabled={!canWrite} />
                </Field>
                <Field label="GitHub URL">
                  <input className={inputClass} value={form.socialLinks?.github || ''} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, github: e.target.value } })} disabled={!canWrite} />
                </Field>
                <Field label="LinkedIn URL">
                  <input className={inputClass} value={form.socialLinks?.linkedin || ''} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, linkedin: e.target.value } })} disabled={!canWrite} />
                </Field>
                <Field label="X / Website URL">
                  <input className={inputClass} value={form.socialLinks?.x || ''} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, x: e.target.value } })} disabled={!canWrite} />
                </Field>
              </div>
            </div>
          </>
        ) : (
          <>
            <Field label="Personal Introduction (blank lines separate paragraphs)">
              <textarea rows={6} className={inputClass} value={form.aboutIntro} onChange={(e) => setForm({ ...form, aboutIntro: e.target.value })} disabled={!canWrite} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Degree">
                <input className={inputClass} value={form.educationDegree} onChange={(e) => setForm({ ...form, educationDegree: e.target.value })} disabled={!canWrite} />
              </Field>
              <Field label="Institution">
                <input className={inputClass} value={form.educationInstitution} onChange={(e) => setForm({ ...form, educationInstitution: e.target.value })} disabled={!canWrite} />
              </Field>
              <Field label="Expected Graduation">
                <input className={inputClass} value={form.expectedGraduation} onChange={(e) => setForm({ ...form, expectedGraduation: e.target.value })} disabled={!canWrite} />
              </Field>
            </div>
            <Field label="Career Objectives">
              <textarea rows={4} className={inputClass} value={form.careerObjectives} onChange={(e) => setForm({ ...form, careerObjectives: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Technical Interests (one per line, max 12)">
              <textarea rows={4} className={inputClass} value={interestsText} onChange={(e) => setInterestsText(e.target.value)} disabled={!canWrite} />
            </Field>
          </>
        )}

        {canWrite && (
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        )}
      </div>
    </form>
  );
}

export function SettingsAndSeoPanel({
  mode,
  actor,
  canWrite,
  onSaved,
}: {
  mode: 'seo' | 'settings';
  actor: { uid: string; email: string };
  canWrite: boolean;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<WebsiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'ogImageUrl' | 'speakerPhotoUrl' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSettingsUpload = async (
    field: 'ogImageUrl' | 'speakerPhotoUrl',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !form) return;
    setErr(null);
    setMsg(null);
    setUploadingField(field);
    try {
      const saved = await uploadMediaFile(
        file,
        field === 'speakerPhotoUrl' ? 'speaker' : 'general',
        form.siteTitle || file.name,
        actor,
      );
      setForm((prev) => (prev ? { ...prev, [field]: saved.url } : prev));
      setMsg(
        field === 'speakerPhotoUrl'
          ? 'Speaker photo uploaded. Click Save Settings to publish it live.'
          : 'Share image uploaded. Click Save Settings to publish it live.',
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  useEffect(() => {
    void fetchAdminSettings()
      .then((s) => setForm(s))
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load settings.'));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setMsg(null);
    setErr(null);

    const parsed = websiteSettingsSchema.safeParse({
      siteTitle: form.siteTitle,
      siteSubtitle: form.siteSubtitle || '',
      metaDescription: form.metaDescription,
      ogImageUrl: form.ogImageUrl || '',
      canonicalUrl: form.canonicalUrl || '',
      contactEmail: form.contactEmail || '',
      speakerIntro: form.speakerIntro || '',
      speakerPhotoUrl: form.speakerPhotoUrl || '',
      showBlog: form.showBlog,
      showCertifications: form.showCertifications,
      showCommunity: form.showCommunity,
      footerNote: form.footerNote || '',
    });

    if (!parsed.success) {
      setErr(parsed.error.issues[0]?.message || 'Validation failed.');
      return;
    }

    setSaving(true);
    try {
      await saveAdminSettings(parsed.data, actor);
      setMsg('Website settings saved.');
      onSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <div className="p-6 text-sm text-slate-500">Loading settings...</div>;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {mode === 'seo' ? 'SEO Management' : 'Website Settings'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {mode === 'seo'
            ? 'Configure dynamic page titles, Open Graph metadata, canonical URL, and crawl files.'
            : 'Control public section visibility, contact email, and footer note.'}
        </p>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">{err}</div>}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        {mode === 'seo' ? (
          <>
            <Field label="Default Page Title">
              <input className={inputClass} value={form.siteTitle} onChange={(e) => setForm({ ...form, siteTitle: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Meta Description (recommended 120–160 characters)">
              <textarea rows={3} className={inputClass} value={form.metaDescription} onChange={(e) => setForm({ ...form, metaDescription: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Open Graph Share Image URL">
              <div className="flex items-center gap-2">
                <input className={inputClass} value={form.ogImageUrl} onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })} disabled={!canWrite} />
                {canWrite && (
                  <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'ogImageUrl' ? '...' : 'Upload'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" disabled={uploadingField === 'ogImageUrl'} onChange={(e) => void handleSettingsUpload('ogImageUrl', e)} />
                  </label>
                )}
              </div>
            </Field>
            <Field label="Canonical Site URL">
              <input className={inputClass} value={form.canonicalUrl} onChange={(e) => setForm({ ...form, canonicalUrl: e.target.value })} placeholder="https://aryalsahil.dev" disabled={!canWrite} />
            </Field>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-4 text-xs font-medium">
              <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                <span>Inspect /sitemap.xml</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                <span>Inspect /robots.txt</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a href="/rss.xml" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                <span>Inspect /rss.xml</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </>
        ) : (
          <>
            <Field label="Site Subtitle">
              <input className={inputClass} value={form.siteSubtitle} onChange={(e) => setForm({ ...form, siteSubtitle: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Public Contact Email">
              <input className={inputClass} type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} disabled={!canWrite} />
            </Field>
            <Field label="Footer Note">
              <input className={inputClass} value={form.footerNote} onChange={(e) => setForm({ ...form, footerNote: e.target.value })} disabled={!canWrite} />
            </Field>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Speaking Page Profile</p>
              <Field label="Speaker Bio / Introduction" hint="Displayed in the hero section of /speaking.">
                <textarea
                  rows={3}
                  className={inputClass}
                  value={form.speakerIntro || ''}
                  onChange={(e) => setForm({ ...form, speakerIntro: e.target.value })}
                  disabled={!canWrite}
                />
              </Field>
              <Field label="Speaker Portrait URL" hint="Falls back to your main profile avatar if left blank.">
                <div className="flex items-center gap-2">
                  <input
                    className={inputClass}
                    value={form.speakerPhotoUrl || ''}
                    onChange={(e) => setForm({ ...form, speakerPhotoUrl: e.target.value })}
                    disabled={!canWrite}
                  />
                  {canWrite && (
                    <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingField === 'speakerPhotoUrl' ? '...' : 'Upload'}</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.gif" className="hidden" disabled={uploadingField === 'speakerPhotoUrl'} onChange={(e) => void handleSettingsUpload('speakerPhotoUrl', e)} />
                    </label>
                  )}
                </div>
              </Field>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Public Navigation Visibility</p>
              {[
                { key: 'showBlog' as const, label: 'Show Blog & Technical Writing' },
                { key: 'showCertifications' as const, label: 'Show Certificates Gallery' },
                { key: 'showCommunity' as const, label: 'Show Community Activities' },
              ].map((toggle) => (
                <label key={toggle.key} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form[toggle.key]}
                    onChange={(e) => setForm({ ...form, [toggle.key]: e.target.checked })}
                    disabled={!canWrite}
                    className="w-4 h-4 rounded accent-blue-600"
                  />
                  <span>{toggle.label}</span>
                </label>
              ))}
            </div>
          </>
        )}

        {canWrite && (
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        )}
      </div>
    </form>
  );
}
