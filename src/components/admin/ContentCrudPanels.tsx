import { useEffect, useState, useMemo, useCallback, type FormEvent, type ChangeEvent } from 'react';
import { Plus, Search, Pencil, Trash2, Star, Eye, EyeOff, Archive, Upload } from 'lucide-react';
import {
  fetchAdminCollection,
  createContentDoc,
  updateContentDoc,
  updateContentStatus,
  deleteContentDoc,
  uploadMediaFile,
} from '../../lib/dataService.ts';
import { subscribePortfolioSync } from '../../lib/liveSync.ts';
import {
  experienceSchema,
  projectSchema,
  certificationSchema,
  skillSchema,
  communityActivitySchema,
  blogPostSchema,
  blogCategorySchema,
  toSlug,
} from '../../shared/validation.ts';
import type { ContentStatus, MediaCategory } from '../../shared/types.ts';
import { AdminModal, Field, inputClass, PaginationBar, StatusText } from './AdminFormPrimitives.tsx';

export type CrudModuleKey =
  | 'experiences'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'communityActivities'
  | 'blogPosts'
  | 'blogCategories';

interface FieldSpec {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'number' | 'lines' | 'csv';
  options?: string[];
  required?: boolean;
  hint?: string;
}

interface ModuleConfig {
  collection: CrudModuleKey;
  title: string;
  singular: string;
  subtitle: string;
  hasStatus: boolean;
  hasFeatured: boolean;
  primaryField: string;
  secondaryField: string;
  defaults: Record<string, unknown>;
  fields: FieldSpec[];
  validate: (raw: Record<string, unknown>) => { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
}

function splitLines(v: unknown, max: number): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean).slice(0, max);
  return String(v || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, max);
}

function splitCsv(v: unknown, max: number): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean).slice(0, max);
  return String(v || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, max);
}

export const CRUD_MODULES: Record<CrudModuleKey, ModuleConfig> = {
  experiences: {
    collection: 'experiences',
    title: 'Experience Management',
    singular: 'Experience',
    subtitle: 'Manage verified roles, ambassador positions, and community involvement.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'organization',
    defaults: { title: '', organization: '', roleType: 'ambassador', location: '', startDate: 'Current', endDate: 'Present', isCurrent: true, description: '', highlights: '', verificationUrl: '', isFeatured: true, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Role Title', type: 'text', required: true },
      { name: 'organization', label: 'Organization', type: 'text', required: true },
      { name: 'roleType', label: 'Role Type', type: 'select', options: ['ambassador', 'community', 'volunteer', 'education', 'engineering'] },
      { name: 'location', label: 'Location', type: 'text' },
      { name: 'startDate', label: 'Start Date', type: 'text' },
      { name: 'endDate', label: 'End Date', type: 'text' },
      { name: 'isCurrent', label: 'Currently active role', type: 'checkbox' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'highlights', label: 'Highlights (one per line, max 8)', type: 'lines' },
      { name: 'verificationUrl', label: 'Verification URL', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Feature on homepage', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = experienceSchema.safeParse({
        ...raw,
        highlights: splitLines(raw.highlights, 8),
        sortOrder: Number(raw.sortOrder ?? 10),
        isCurrent: Boolean(raw.isCurrent),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  projects: {
    collection: 'projects',
    title: 'Project Management',
    singular: 'Project',
    subtitle: 'Create, edit, publish, feature, and manage software projects and screenshots.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'category',
    defaults: { title: '', slug: '', summary: '', description: '', category: 'Full-Stack Web', techStack: '', coverImageUrl: '', galleryUrls: '', githubUrl: '', liveUrl: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Project Title', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text', hint: 'Auto-generated from title if left blank.' },
      { name: 'category', label: 'Category', type: 'text', required: true },
      { name: 'summary', label: 'Short Summary', type: 'textarea', required: true },
      { name: 'description', label: 'Full Description (supports ## headings, lists, `code`)', type: 'textarea', required: true },
      { name: 'techStack', label: 'Tech Stack (comma separated, max 12)', type: 'csv' },
      { name: 'coverImageUrl', label: 'Cover Image URL', type: 'text' },
      { name: 'galleryUrls', label: 'Gallery Screenshot URLs (one per line, max 6)', type: 'lines' },
      { name: 'githubUrl', label: 'GitHub Repository URL', type: 'text' },
      { name: 'liveUrl', label: 'Live Demo URL', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Feature on homepage', type: 'checkbox' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.title || ''));
      const p = projectSchema.safeParse({
        ...raw,
        slug,
        techStack: splitCsv(raw.techStack, 12),
        galleryUrls: splitLines(raw.galleryUrls, 6),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  certifications: {
    collection: 'certifications',
    title: 'Certification Management',
    singular: 'Certification',
    subtitle: 'Manage verified credentials, issuing organizations, and image/PDF certificates.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'issuer',
    defaults: { title: '', issuer: '', issueDate: '', credentialId: '', credentialUrl: '', mediaUrl: '', mediaType: 'image', isFeatured: false, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Certificate Title', type: 'text', required: true },
      { name: 'issuer', label: 'Issuing Organization', type: 'text', required: true },
      { name: 'issueDate', label: 'Issue Date (e.g., May 2026)', type: 'text', required: true },
      { name: 'credentialId', label: 'Credential ID', type: 'text' },
      { name: 'credentialUrl', label: 'Verification URL', type: 'text' },
      { name: 'mediaUrl', label: 'Certificate Image or PDF URL', type: 'text' },
      { name: 'mediaType', label: 'Media Type', type: 'select', options: ['image', 'pdf'] },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = certificationSchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  skills: {
    collection: 'skills',
    title: 'Skills Management',
    singular: 'Skill',
    subtitle: 'Organize technical skills across languages, frontend, backend, databases, cloud, and tools.',
    hasStatus: true,
    hasFeatured: false,
    primaryField: 'name',
    secondaryField: 'category',
    defaults: { name: '', category: 'languages', proficiency: 'proficient', description: '', status: 'published', sortOrder: 10 },
    fields: [
      { name: 'name', label: 'Skill Name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['languages', 'frontend', 'backend', 'databases', 'cloud', 'tools'] },
      { name: 'proficiency', label: 'Level', type: 'select', options: ['core', 'proficient', 'familiar'] },
      { name: 'description', label: 'Short Note', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
    ],
    validate: (raw) => {
      const p = skillSchema.safeParse({ ...raw, sortOrder: Number(raw.sortOrder ?? 10) });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  communityActivities: {
    collection: 'communityActivities',
    title: 'Community Activities',
    singular: 'Activity',
    subtitle: 'Manage ambassador activities, workshops, events, and volunteering records.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'program',
    defaults: { title: '', program: '', role: '', activityDate: '', location: '', summary: '', impactNote: '', coverImageUrl: '', externalUrl: '', isFeatured: false, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Activity Title', type: 'text', required: true },
      { name: 'program', label: 'Programme / Organization', type: 'text', required: true },
      { name: 'role', label: 'Your Role', type: 'text' },
      { name: 'activityDate', label: 'Date / Period', type: 'text' },
      { name: 'location', label: 'Location', type: 'text' },
      { name: 'summary', label: 'Summary', type: 'textarea', required: true },
      { name: 'impactNote', label: 'Impact Note', type: 'text' },
      { name: 'coverImageUrl', label: 'Cover Image URL', type: 'text' },
      { name: 'externalUrl', label: 'External Link', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = communityActivitySchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  blogPosts: {
    collection: 'blogPosts',
    title: 'Blog Management',
    singular: 'Article',
    subtitle: 'Draft, publish, tag, and optimize technical articles with SEO metadata.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'categoryName',
    defaults: { title: '', slug: '', excerpt: '', content: '', categoryId: '', categoryName: 'Engineering', tags: '', coverImageUrl: '', readTimeMinutes: 4, seoTitle: '', seoDescription: '', isFeatured: false, status: 'draft', publishedAt: new Date().toISOString().slice(0, 10) },
    fields: [
      { name: 'title', label: 'Article Title', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text' },
      { name: 'categoryName', label: 'Category Name', type: 'text', required: true },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', required: true },
      { name: 'content', label: 'Article Content (Markdown headings, lists, `code`)', type: 'textarea', required: true },
      { name: 'tags', label: 'Tags (comma separated, max 8)', type: 'csv' },
      { name: 'coverImageUrl', label: 'Cover Image URL', type: 'text' },
      { name: 'readTimeMinutes', label: 'Read Time (minutes)', type: 'number' },
      { name: 'publishedAt', label: 'Publication Date (YYYY-MM-DD)', type: 'text' },
      { name: 'seoTitle', label: 'SEO Title (optional)', type: 'text' },
      { name: 'seoDescription', label: 'SEO Description (optional)', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'isFeatured', label: 'Featured article', type: 'checkbox' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.title || ''));
      const p = blogPostSchema.safeParse({
        ...raw,
        slug,
        tags: splitCsv(raw.tags, 8),
        readTimeMinutes: Number(raw.readTimeMinutes ?? 4),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  blogCategories: {
    collection: 'blogCategories',
    title: 'Blog Categories',
    singular: 'Category',
    subtitle: 'Manage topic categories used across the technical blog.',
    hasStatus: false,
    hasFeatured: false,
    primaryField: 'name',
    secondaryField: 'slug',
    defaults: { name: '', slug: '', description: '' },
    fields: [
      { name: 'name', label: 'Category Name', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text' },
      { name: 'description', label: 'Description', type: 'text' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.name || ''));
      const p = blogCategorySchema.safeParse({ ...raw, slug });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
};

export function ContentCrudPanel({
  moduleKey,
  actor,
  canWrite,
  onPortfolioChanged,
}: {
  moduleKey: CrudModuleKey;
  actor: { uid: string; email: string };
  canWrite: boolean;
  onPortfolioChanged: () => void;
}) {
  const cfg = CRUD_MODULES[moduleKey];
  const [rows, setRows] = useState<Array<Record<string, unknown> & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ id: string | null; values: Record<string, unknown> } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const pageSize = 8;

  const notifySuccess = useCallback((text: string) => {
    setSuccessMsg(text);
    window.setTimeout(() => {
      setSuccessMsg((prev) => (prev === text ? null : prev));
    }, 4500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCollection<Record<string, unknown> & { id: string }>(cfg.collection, undefined, 100);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load records.');
    } finally {
      setLoading(false);
    }
  }, [cfg.collection]);

  useEffect(() => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
    setSuccessMsg(null);
    void load();
    const unsub = subscribePortfolioSync({
      includeAdminOnly: true,
      onSync: (evt) => {
        if (evt.module === 'all' || evt.module === cfg.collection || evt.module === 'system') {
          void load();
        }
      },
    });
    return () => unsub();
  }, [load, cfg.collection]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const stOk = !cfg.hasStatus || statusFilter === 'all' || row.status === statusFilter;
      const primary = String(row[cfg.primaryField] || '').toLowerCase();
      const secondary = String(row[cfg.secondaryField] || '').toLowerCase();
      const qOk = !q || primary.includes(q) || secondary.includes(q);
      return stOk && qOk;
    });
  }, [rows, search, statusFilter, cfg]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setModalError(null);
    setEditing({ id: null, values: { ...cfg.defaults } });
  };

  const openEdit = (row: Record<string, unknown> & { id: string }) => {
    setModalError(null);
    const values: Record<string, unknown> = { ...cfg.defaults };
    for (const field of cfg.fields) {
      const raw = row[field.name];
      if (field.type === 'lines' && Array.isArray(raw)) values[field.name] = raw.join('\n');
      else if (field.type === 'csv' && Array.isArray(raw)) values[field.name] = raw.join(', ');
      else if (raw !== undefined) values[field.name] = raw;
    }
    setEditing({ id: row.id, values });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setModalError(null);

    const validated = cfg.validate(editing.values);
    if (!validated.ok) {
      setModalError(validated.error);
      return;
    }

    setSaving(true);
    try {
      const label = String(validated.data[cfg.primaryField] || cfg.singular);
      if (editing.id) {
        await updateContentDoc(cfg.collection, editing.id, validated.data, actor, label);
      } else {
        await createContentDoc(cfg.collection, validated.data, actor, label);
      }
      setEditing(null);
      notifySuccess(
        editing.id
          ? `${cfg.singular} updated and synchronized.`
          : `${cfg.singular} created and synchronized.`,
      );
      onPortfolioChanged();
      await load();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const setRowStatus = async (row: Record<string, unknown> & { id: string }, next: ContentStatus) => {
    if (!canWrite) return;
    setError(null);
    try {
      await updateContentStatus(cfg.collection, row.id, next, `${String(row[cfg.primaryField])} → ${next}`);
      notifySuccess(`"${String(row[cfg.primaryField])}" marked as ${next}.`);
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const toggleFeatured = async (row: Record<string, unknown> & { id: string }) => {
    if (!canWrite) return;
    const next = !row.isFeatured;
    setError(null);
    try {
      await updateContentDoc(cfg.collection, row.id, { isFeatured: next }, actor, `${String(row[cfg.primaryField])} featured=${next}`);
      notifySuccess(next ? 'Marked as featured.' : 'Removed from featured.');
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (row: Record<string, unknown> & { id: string }) => {
    if (!canWrite) return;
    setError(null);
    try {
      await deleteContentDoc(cfg.collection, row.id, actor, String(row[cfg.primaryField] || row.id));
      notifySuccess(`${cfg.singular} deleted and removed from the public site.`);
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleInlineUpload = async (fieldName: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing) return;
    setModalError(null);
    setUploadingField(fieldName);
    const catMap: Record<string, MediaCategory> = {
      projects: 'project',
      certifications: 'certificate',
      blogPosts: 'blog',
      communityActivities: 'general',
    };
    try {
      const saved = await uploadMediaFile(
        file,
        catMap[cfg.collection] || 'general',
        String(editing.values[cfg.primaryField] || file.name),
        actor,
      );
      setEditing((prev) =>
        prev ? { ...prev, values: { ...prev.values, [fieldName]: saved.url } } : prev,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">{cfg.title}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{cfg.subtitle}</p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New {cfg.singular}</span>
          </button>
        )}
      </div>

      {successMsg && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {successMsg}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <label className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={`Search ${cfg.title.toLowerCase()}...`}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </label>

        {cfg.hasStatus && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
            {(['all', 'published', 'draft', 'unpublished', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading {cfg.collection}...</div>
        ) : paged.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">No records found yet.</p>
            {canWrite && (
              <button type="button" onClick={openCreate} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer">
                Add first {cfg.singular.toLowerCase()}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Title</th>
                  <th className="px-5 py-3 font-medium">Detail</th>
                  {cfg.hasStatus && <th className="px-5 py-3 font-medium">Status</th>}
                  {cfg.hasFeatured && <th className="px-5 py-3 font-medium">Featured</th>}
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">
                      {String(row[cfg.primaryField] || '')}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {String(row[cfg.secondaryField] || '')}
                    </td>
                    {cfg.hasStatus && (
                      <td className="px-5 py-3"><StatusText status={String(row.status || 'draft')} /></td>
                    )}
                    {cfg.hasFeatured && (
                      <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {row.isFeatured ? 'Yes' : 'No'}
                      </td>
                    )}
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && cfg.hasFeatured && (
                          <button
                            type="button"
                            onClick={() => toggleFeatured(row)}
                            title={row.isFeatured ? 'Remove featured' : 'Mark featured'}
                            className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${row.isFeatured ? 'text-amber-500' : 'text-slate-400'}`}
                          >
                            <Star className="w-4 h-4" />
                          </button>
                        )}
                        {canWrite && cfg.hasStatus && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setRowStatus(row, row.status === 'published' ? 'unpublished' : 'published')
                              }
                              title={row.status === 'published' ? 'Unpublish' : 'Publish'}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {row.status === 'published' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            {row.status !== 'archived' && (
                              <button
                                type="button"
                                onClick={() => setRowStatus(row, 'archived')}
                                title="Archive"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          title={canWrite ? 'Edit' : 'View'}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
                            title="Delete"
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
        <div className="px-5 pb-4">
          <PaginationBar page={page} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} />
        </div>
      </div>

      {editing && (
        <AdminModal
          title={editing.id ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {modalError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                {modalError}
              </div>
            )}
            {cfg.fields.map((field) => {
              const val = editing.values[field.name];
              if (field.type === 'checkbox') {
                return (
                  <label key={field.name} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      disabled={!canWrite}
                      onChange={(e) => setEditing({ ...editing, values: { ...editing.values, [field.name]: e.target.checked } })}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    <span>{field.label}</span>
                  </label>
                );
              }
              if (field.type === 'select') {
                return (
                  <Field key={field.name} label={field.label} hint={field.hint}>
                    <select
                      className={inputClass}
                      value={String(val ?? '')}
                      disabled={!canWrite}
                      onChange={(e) => setEditing({ ...editing, values: { ...editing.values, [field.name]: e.target.value } })}
                    >
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </Field>
                );
              }
              if (field.type === 'textarea' || field.type === 'lines') {
                return (
                  <Field key={field.name} label={field.label} hint={field.hint}>
                    <textarea
                      rows={field.name === 'content' || field.name === 'description' ? 6 : 3}
                      className={inputClass}
                      value={String(val ?? '')}
                      disabled={!canWrite}
                      onChange={(e) => setEditing({ ...editing, values: { ...editing.values, [field.name]: e.target.value } })}
                    />
                  </Field>
                );
              }
              const supportsUpload = field.name === 'coverImageUrl' || field.name === 'mediaUrl';
              return (
                <Field key={field.name} label={field.label} hint={field.hint}>
                  <div className={supportsUpload && canWrite ? 'flex items-center gap-2' : ''}>
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      className={inputClass}
                      value={String(val ?? '')}
                      disabled={!canWrite}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          values: {
                            ...editing.values,
                            [field.name]: field.type === 'number' ? Number(e.target.value) : e.target.value,
                          },
                        })
                      }
                    />
                    {supportsUpload && canWrite && (
                      <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingField === field.name ? 'Uploading...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept={field.name === 'mediaUrl' ? '.jpg,.jpeg,.png,.webp,.gif,.pdf' : '.jpg,.jpeg,.png,.webp,.gif'}
                          className="hidden"
                          disabled={uploadingField === field.name}
                          onChange={(e) => void handleInlineUpload(field.name, e)}
                        />
                      </label>
                    )}
                  </div>
                </Field>
              );
            })}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              {canWrite && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              )}
            </div>
          </form>
        </AdminModal>
      )}
    </div>
  );
}
