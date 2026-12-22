import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  GraduationCap,
  Lock,
  Globe,
  ExternalLink,
  Award,
  FileText,
  BarChart3,
  Save,
  X,
} from 'lucide-react';
import {
  fetchAdminCollection,
  createEducationRecord,
  updateEducationRecord,
  updateEducationStatus,
  deleteContentDoc,
  reorderContentDocs,
  fetchEducationAnalytics,
} from '../../lib/dataService.ts';
import { subscribePortfolioSync } from '../../lib/liveSync.ts';
import { useToast } from '../ui/ToastProvider.tsx';
import { SafeImage } from '../ui/SafeImage.tsx';
import { AdminModal, Field, StatusText, inputClass } from './AdminFormPrimitives.tsx';
import { SmartMediaField } from './SmartMediaField.tsx';
import type {
  Certification,
  ContentStatus,
  EducationAnalyticsSnapshot,
  EducationDocument,
  EducationItem,
  EducationLevel,
  EducationStatus,
} from '../../shared/types.ts';
import {
  EDUCATION_LEVEL_OPTIONS,
  EDUCATION_STATUS_OPTIONS,
  MONTH_OPTIONS,
  computeEducationDurationSpan,
  formatEducationDateRange,
  formatEducationLocation,
  getDisplayEducationLevel,
  getDisplayEducationStatus,
} from '../../shared/educationHelpers.ts';
import { sanitizeHref } from '../../shared/validation.ts';

interface EducationManagerPanelProps {
  actor: { uid: string; email: string };
  canWrite: boolean;
  onPortfolioChanged: () => void;
}

interface EducationFormState {
  institutionName: string;
  institutionType: string;
  institutionLogo: string;
  institutionWebsite: string;
  department: string;
  city: string;
  state: string;
  country: string;
  location: string;
  educationLevel: EducationLevel;
  customEducationLevel: string;
  degree: string;
  qualificationTitle: string;
  fieldOfStudy: string;
  specialization: string;
  courseDuration: string;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  expectedGraduationMonth: string;
  expectedGraduationYear: string;
  isCurrentlyStudying: boolean;
  educationStatus: EducationStatus;
  customStatus: string;
  description: string;
  courseworkText: string;
  subjectsText: string;
  achievementsText: string;
  awardsText: string;
  activitiesText: string;
  projectsText: string;
  skillsText: string;
  highlightsText: string;
  linkedCertificateIds: string[];
  documents: EducationDocument[];
  seoTitle: string;
  seoDescription: string;
  sortOrder: number;
  status: ContentStatus;
}

function linesToArray(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function csvOrLinesToArray(raw: string): string[] {
  return raw
    .split(/[\r\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function createEmptyForm(nextOrder: number): EducationFormState {
  return {
    institutionName: '',
    institutionType: '',
    institutionLogo: '',
    institutionWebsite: '',
    department: '',
    city: '',
    state: '',
    country: '',
    location: '',
    educationLevel: 'Undergraduate',
    customEducationLevel: '',
    degree: '',
    qualificationTitle: '',
    fieldOfStudy: '',
    specialization: '',
    courseDuration: '',
    startMonth: '',
    startYear: '',
    endMonth: '',
    endYear: '',
    expectedGraduationMonth: '',
    expectedGraduationYear: '',
    isCurrentlyStudying: false,
    educationStatus: 'Completed',
    customStatus: '',
    description: '',
    courseworkText: '',
    subjectsText: '',
    achievementsText: '',
    awardsText: '',
    activitiesText: '',
    projectsText: '',
    skillsText: '',
    highlightsText: '',
    linkedCertificateIds: [],
    documents: [],
    seoTitle: '',
    seoDescription: '',
    sortOrder: nextOrder,
    status: 'published',
  };
}

function itemToForm(item: EducationItem): EducationFormState {
  return {
    institutionName: item.institutionName || '',
    institutionType: item.institutionType || '',
    institutionLogo: item.institutionLogo || '',
    institutionWebsite: item.institutionWebsite || '',
    department: item.department || '',
    city: item.city || '',
    state: item.state || '',
    country: item.country || '',
    location: item.location || '',
    educationLevel: item.educationLevel || 'Undergraduate',
    customEducationLevel: item.customEducationLevel || '',
    degree: item.degree || '',
    qualificationTitle: item.qualificationTitle || '',
    fieldOfStudy: item.fieldOfStudy || '',
    specialization: item.specialization || '',
    courseDuration: item.courseDuration || '',
    startMonth: item.startMonth || '',
    startYear: item.startYear || '',
    endMonth: item.endMonth || '',
    endYear: item.endYear || '',
    expectedGraduationMonth: item.expectedGraduationMonth || '',
    expectedGraduationYear: item.expectedGraduationYear || '',
    isCurrentlyStudying: Boolean(item.isCurrentlyStudying || item.educationStatus === 'Currently Studying'),
    educationStatus: item.educationStatus || 'Completed',
    customStatus: item.customStatus || '',
    description: item.description || '',
    courseworkText: (item.coursework || []).join('\n'),
    subjectsText: (item.subjects || []).join('\n'),
    achievementsText: (item.achievements || []).join('\n'),
    awardsText: (item.awards || []).join('\n'),
    activitiesText: (item.activities || []).join('\n'),
    projectsText: (item.projects || []).join('\n'),
    skillsText: (item.skills || []).join(', '),
    highlightsText: (item.highlights || []).join('\n'),
    linkedCertificateIds: item.linkedCertificateIds || [],
    documents: (item.documents || []).map((d) => ({
      id: d.id || `doc-${Math.random().toString(36).slice(2, 8)}`,
      title: d.title || '',
      url: d.url || '',
      mimeType: d.mimeType || '',
      issueDate: d.issueDate || '',
      verificationUrl: d.verificationUrl || '',
      isPublic: Boolean(d.isPublic),
    })),
    seoTitle: item.seoTitle || '',
    seoDescription: item.seoDescription || '',
    sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : 1,
    status: item.status || 'draft',
  };
}

function formToPayload(form: EducationFormState): Record<string, unknown> {
  const isStudying = Boolean(form.isCurrentlyStudying || form.educationStatus === 'Currently Studying');
  const nextStatus: EducationStatus = isStudying ? 'Currently Studying' : form.educationStatus;
  const computedLoc =
    form.location.trim() ||
    [form.city, form.state, form.country].map((s) => s.trim()).filter(Boolean).join(', ');

  return {
    institutionName: form.institutionName.trim(),
    institutionType: form.institutionType.trim(),
    institutionLogo: form.institutionLogo.trim(),
    institutionWebsite: form.institutionWebsite.trim(),
    department: form.department.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    country: form.country.trim(),
    location: computedLoc,
    educationLevel: form.educationLevel,
    customEducationLevel: form.educationLevel === 'Other' ? form.customEducationLevel.trim() : '',
    degree: form.degree.trim(),
    qualificationTitle: form.qualificationTitle.trim(),
    fieldOfStudy: form.fieldOfStudy.trim(),
    specialization: form.specialization.trim(),
    courseDuration: form.courseDuration.trim(),
    startMonth: form.startMonth,
    startYear: form.startYear.trim(),
    endMonth: isStudying ? '' : form.endMonth,
    endYear: isStudying ? '' : form.endYear.trim(),
    expectedGraduationMonth: isStudying ? form.expectedGraduationMonth : '',
    expectedGraduationYear: isStudying ? form.expectedGraduationYear.trim() : '',
    isCurrentlyStudying: isStudying,
    educationStatus: nextStatus,
    customStatus: nextStatus === 'Other' ? form.customStatus.trim() : '',
    description: form.description.trim(),
    coursework: linesToArray(form.courseworkText),
    subjects: linesToArray(form.subjectsText),
    achievements: linesToArray(form.achievementsText),
    awards: linesToArray(form.awardsText),
    activities: linesToArray(form.activitiesText),
    projects: linesToArray(form.projectsText),
    skills: csvOrLinesToArray(form.skillsText),
    highlights: linesToArray(form.highlightsText),
    linkedCertificateIds: form.linkedCertificateIds,
    documents: form.documents
      .filter((d) => d.title.trim() && d.url.trim())
      .map((d) => ({
        id: d.id,
        title: d.title.trim(),
        url: d.url.trim(),
        mimeType: d.mimeType || '',
        issueDate: d.issueDate?.trim() || '',
        verificationUrl: d.verificationUrl?.trim() || '',
        isPublic: Boolean(d.isPublic),
      })),
    seoTitle: form.seoTitle.trim(),
    seoDescription: form.seoDescription.trim(),
    sortOrder: Number.isFinite(form.sortOrder) ? form.sortOrder : 1,
    status: form.status,
  };
}

export function EducationManagerPanel({
  actor,
  canWrite,
  onPortfolioChanged,
}: EducationManagerPanelProps) {
  const { notify } = useToast();
  const [items, setItems] = useState<EducationItem[]>([]);
  const [certificates, setCertificates] = useState<Certification[]>([]);
  const [analytics, setAnalytics] = useState<EducationAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [pubFilter, setPubFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<'order' | 'institution' | 'startYear'>('order');

  // Editor modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EducationItem | null>(null);
  const [form, setForm] = useState<EducationFormState>(() => createEmptyForm(1));
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  // Preview & delete confirmation modals
  const [previewItem, setPreviewItem] = useState<EducationItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EducationItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [eduRows, certRows, stats] = await Promise.all([
        fetchAdminCollection<EducationItem>('education', 'sortOrder', 200),
        fetchAdminCollection<Certification>('certifications', 'sortOrder', 200),
        fetchEducationAnalytics().catch(() => null),
      ]);
      setItems(eduRows);
      setCertificates(certRows);
      setAnalytics(stats);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load education records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const unsub = subscribePortfolioSync({
      includeAdminOnly: true,
      onSync: (evt) => {
        if (
          evt.module === 'education' ||
          evt.module === 'certifications' ||
          evt.module === 'all' ||
          evt.module === 'system'
        ) {
          void loadAll();
        }
      },
    });
    return () => unsub();
  }, [loadAll]);

  const isDirty = useMemo(
    () => modalOpen && JSON.stringify(form) !== initialSnapshot,
    [modalOpen, form, initialSnapshot],
  );

  const openCreate = () => {
    const nextOrder = items.length > 0 ? Math.max(...items.map((i) => i.sortOrder || 0)) + 1 : 1;
    const blank = createEmptyForm(nextOrder);
    setEditingItem(null);
    setForm(blank);
    setInitialSnapshot(JSON.stringify(blank));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: EducationItem) => {
    const state = itemToForm(item);
    setEditingItem(item);
    setForm(state);
    setInitialSnapshot(JSON.stringify(state));
    setFormError(null);
    setModalOpen(true);
  };

  const attemptCloseModal = useCallback(() => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      setModalOpen(false);
      setFormError(null);
    }
  }, [isDirty]);

  const validateClientForm = (s: EducationFormState): string | null => {
    if (!s.institutionName.trim()) return 'Institution name is required.';
    if (!s.degree.trim()) return 'Degree or qualification is required.';
    if (s.educationLevel === 'Other' && !s.customEducationLevel.trim()) {
      return 'Please specify a custom education level when selecting Other.';
    }
    const isStudying = Boolean(s.isCurrentlyStudying || s.educationStatus === 'Currently Studying');
    if (!isStudying && s.educationStatus === 'Other' && !s.customStatus.trim()) {
      return 'Please specify a custom study status when selecting Other.';
    }
    const startY = Number.parseInt(s.startYear.trim(), 10);
    const endY = Number.parseInt((isStudying ? s.expectedGraduationYear : s.endYear).trim(), 10);
    if (s.startYear.trim() && (Number.isNaN(startY) || startY < 1900 || startY > 2200)) {
      return 'Start year must be a valid 4-digit year.';
    }
    if ((isStudying ? s.expectedGraduationYear : s.endYear).trim() && (Number.isNaN(endY) || endY < 1900 || endY > 2200)) {
      return `${isStudying ? 'Expected graduation' : 'Completion'} year must be a valid 4-digit year.`;
    }
    if (Number.isFinite(startY) && Number.isFinite(endY) && endY < startY) {
      return `${isStudying ? 'Expected graduation' : 'Completion'} year cannot be earlier than start year.`;
    }
    if (s.institutionWebsite.trim() && !sanitizeHref(s.institutionWebsite.trim())) {
      return 'Institution website must be a valid https:// or http:// URL.';
    }
    return null;
  };

  const handleSaveRef = useRef<() => Promise<void>>(async () => {});

  const handleSave = useCallback(async () => {
    if (!canWrite || saving) return;
    const msg = validateClientForm(form);
    if (msg) {
      setFormError(msg);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = formToPayload(form);
      const label = `${form.degree.trim()} at ${form.institutionName.trim()}`;
      const saved = editingItem?.id
        ? await updateEducationRecord(editingItem.id, payload, label)
        : await createEducationRecord(payload, label);
      setItems((prev) => {
        const idx = prev.findIndex((i) => i.id === saved.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy;
        }
        return [...prev, saved];
      });
      if (saved.status === 'published') {
        notify(
          editingItem?.id
            ? 'Education entry updated and published — visible on /education.'
            : 'Education entry created and published — now visible on /education.',
          'success',
        );
      } else {
        notify(
          `Saved as ${saved.status} — hidden from /education until you publish it.`,
          'info',
        );
      }
      setModalOpen(false);
      setConfirmDiscardOpen(false);
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Could not save education entry.';
      setFormError(errMsg);
      notify(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  }, [canWrite, editingItem, form, loadAll, notify, onPortfolioChanged, saving]);

  handleSaveRef.current = handleSave;

  // Cmd/Ctrl+S save shortcut while editor modal is open
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveRef.current();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        attemptCloseModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, attemptCloseModal]);

  const handleTogglePublish = async (item: EducationItem) => {
    if (!item.id || !canWrite) return;
    const next: ContentStatus = item.status === 'published' ? 'unpublished' : 'published';
    try {
      const updated = await updateEducationStatus(
        item.id,
        next,
        `${item.degree} — ${item.institutionName}`,
      );
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      notify(
        updated.status === 'published'
          ? 'Published — now visible on /education.'
          : `Marked as ${updated.status} — hidden from /education.`,
        updated.status === 'published' ? 'success' : 'info',
      );
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status.', 'error');
    }
  };

  const handleDuplicate = async (item: EducationItem) => {
    if (!canWrite) return;
    try {
      const nextOrder = items.length > 0 ? Math.max(...items.map((i) => i.sortOrder || 0)) + 1 : 1;
      const cloned = itemToForm(item);
      cloned.degree = `${cloned.degree} (Copy)`;
      cloned.status = 'draft';
      cloned.sortOrder = nextOrder;
      // Always duplicate attached documents as private to prevent accidental disclosure
      cloned.documents = cloned.documents.map((d) => ({
        ...d,
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isPublic: false,
      }));
      const created = await createEducationRecord(formToPayload(cloned), cloned.degree);
      setItems((prev) => [...prev, created]);
      notify(
        'Duplicated as draft — hidden from /education until published (documents set to private).',
        'info',
      );
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not duplicate record.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id || !canWrite) return;
    setDeleting(true);
    try {
      await deleteContentDoc(
        'education',
        deleteTarget.id,
        actor,
        `${deleteTarget.degree} — ${deleteTarget.institutionName}`,
      );
      notify('Education entry deleted.', 'success');
      setDeleteTarget(null);
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete record.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleMove = async (itemId: string, direction: 'up' | 'down') => {
    if (!canWrite || sortMode !== 'order') return;
    const sorted = [...items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const idx = sorted.findIndex((x) => x.id === itemId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const nextOrderIds = sorted.map((x) => x.id!).filter(Boolean);
    [nextOrderIds[idx], nextOrderIds[swapIdx]] = [nextOrderIds[swapIdx], nextOrderIds[idx]];
    try {
      await reorderContentDocs('education', nextOrderIds);
      notify('Display order updated.', 'success');
      await loadAll();
      onPortfolioChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not reorder items.', 'error');
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (levelFilter !== 'all' && item.educationLevel !== levelFilter) return false;
      if (statusFilter !== 'all' && item.educationStatus !== statusFilter) return false;
      if (pubFilter !== 'all' && item.status !== pubFilter) return false;
      if (!q) return true;
      return (
        item.institutionName.toLowerCase().includes(q) ||
        item.degree.toLowerCase().includes(q) ||
        (item.qualificationTitle || '').toLowerCase().includes(q) ||
        (item.fieldOfStudy || '').toLowerCase().includes(q) ||
        (item.specialization || '').toLowerCase().includes(q) ||
        (item.location || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'institution') return a.institutionName.localeCompare(b.institutionName);
      if (sortMode === 'startYear') return (b.startYear || '').localeCompare(a.startYear || '');
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });
  }, [items, searchQuery, levelFilter, statusFilter, pubFilter, sortMode]);

  const kpis = useMemo(() => {
    const published = items.filter((i) => i.status === 'published').length;
    const studying = items.filter((i) => i.isCurrentlyStudying || i.educationStatus === 'Currently Studying').length;
    return { total: items.length, published, studying };
  }, [items]);

  const addDocumentRow = () => {
    setForm((prev) => ({
      ...prev,
      documents: [
        ...prev.documents,
        {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: '',
          url: '',
          mimeType: '',
          issueDate: '',
          verificationUrl: '',
          isPublic: false, // explicit opt-in privacy default
        },
      ],
    }));
  };

  const updateDocRow = (id: string, patch: Partial<EducationDocument>) => {
    setForm((prev) => ({
      ...prev,
      documents: prev.documents.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)),
    }));
  };

  const removeDocRow = (id: string) => {
    setForm((prev) => ({
      ...prev,
      documents: prev.documents.filter((doc) => doc.id !== id),
    }));
  };

  const toggleLinkedCert = (certId: string) => {
    setForm((prev) => {
      const exists = prev.linkedCertificateIds.includes(certId);
      return {
        ...prev,
        linkedCertificateIds: exists
          ? prev.linkedCertificateIds.filter((id) => id !== certId)
          : [...prev.linkedCertificateIds, certId],
      };
    });
  };

  const previewRange = formatEducationDateRange({
    startMonth: form.startMonth,
    startYear: form.startYear,
    endMonth: form.endMonth,
    endYear: form.endYear,
    expectedGraduationMonth: form.expectedGraduationMonth,
    expectedGraduationYear: form.expectedGraduationYear,
    isCurrentlyStudying: form.isCurrentlyStudying,
    educationStatus: form.educationStatus,
  });
  const previewSpan = computeEducationDurationSpan({
    courseDuration: form.courseDuration,
    startMonth: form.startMonth,
    startYear: form.startYear,
    endMonth: form.endMonth,
    endYear: form.endYear,
    expectedGraduationMonth: form.expectedGraduationMonth,
    expectedGraduationYear: form.expectedGraduationYear,
    isCurrentlyStudying: form.isCurrentlyStudying,
    educationStatus: form.educationStatus,
  });

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-40 rounded-2xl bg-slate-200/70 dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Education Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage verified academic qualifications, institution details, linked certificates, and private academic records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="/education"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            <span>View /education</span>
          </a>
          {canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Education</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Overview KPIs & Public Engagement Analytics (Admin sessions excluded) */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Entries', value: kpis.total },
          { label: 'Published', value: kpis.published },
          { label: 'Currently Studying', value: kpis.studying },
          { label: 'Page Views', value: analytics?.pageViews ?? 0 },
          { label: 'Certificate Clicks', value: analytics?.totalCertificateClicks ?? 0 },
          { label: 'Website Clicks', value: analytics?.totalWebsiteClicks ?? 0 },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1"
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {card.label}
            </p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {analytics && analytics.totalEntryViews > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
            <BarChart3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Visitor Analytics (admin sessions excluded)
          </span>
          <span className="tabular-nums">Entry views: {analytics.totalEntryViews}</span>
          <span className="tabular-nums">Detail expansions: {analytics.totalExpandToggles}</span>
        </div>
      )}

      {/* Search, Filters & Sort */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row gap-3">
        <label className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search institution, degree, field, or location..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            aria-label="Filter by education level"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Levels</option>
            {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>{lvl}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by study status"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Study Statuses</option>
            {EDUCATION_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <select
            value={pubFilter}
            onChange={(e) => setPubFilter(e.target.value)}
            aria-label="Filter by publication status"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Visibility</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="unpublished">Unpublished</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as 'order' | 'institution' | 'startYear')}
            aria-label="Sort entries"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="order">Sort: Display Order</option>
            <option value="institution">Sort: Institution (A–Z)</option>
            <option value="startYear">Sort: Start Year (Newest)</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <GraduationCap className="w-8 h-8 mx-auto text-slate-400" strokeWidth={1.5} />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {items.length === 0 ? 'No education entries yet' : 'No entries match your filters'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Only add verified educational qualifications and institutions. Optional fields stay hidden on the public page when left empty.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Institution</th>
                  <th className="px-4 py-3">Qualification</th>
                  <th className="px-4 py-3">Education Level</th>
                  <th className="px-4 py-3">Study Status</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Publication Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredItems.map((item, idx) => {
                  const dateLabel = formatEducationDateRange(item);
                  const spanLabel = computeEducationDurationSpan(item);
                  const privCount = (item.documents || []).filter((d) => !d.isPublic).length;
                  const pubCount = (item.documents || []).filter((d) => d.isPublic).length;
                  const entryStats = item.id ? analytics?.byEntry?.[item.id] : undefined;
                  return (
                    <tr
                      key={item.id || idx}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-start gap-3 min-w-[180px]">
                          {sanitizeHref(item.institutionLogo) ? (
                            <SafeImage
                              src={item.institutionLogo}
                              alt={item.institutionName}
                              containerClassName="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shrink-0 overflow-hidden"
                              className="w-full h-full object-contain p-0.5"
                              fallbackLabel={item.institutionName}
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500">
                              <GraduationCap className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {item.institutionName}
                            </p>
                            {formatEducationLocation(item) && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {formatEducationLocation(item)}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top min-w-[190px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{item.degree}</p>
                        {(item.fieldOfStudy || item.specialization) && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {[item.fieldOfStudy, item.specialization].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {(privCount > 0 || pubCount > 0 || (item.linkedCertificateIds?.length || 0) > 0) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            {(item.linkedCertificateIds?.length || 0) > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Award className="w-3 h-3" />
                                {item.linkedCertificateIds!.length} cert
                              </span>
                            )}
                            {pubCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <Globe className="w-3 h-3" />
                                {pubCount} public
                              </span>
                            )}
                            {privCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                <Lock className="w-3 h-3" />
                                {privCount} private
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {getDisplayEducationLevel(item)}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            item.isCurrentlyStudying || item.educationStatus === 'Currently Studying'
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {getDisplayEducationStatus(item)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <p>{dateLabel || '—'}</p>
                        {spanLabel && <p className="text-[11px] text-slate-400">{spanLabel}</p>}
                        {entryStats && entryStats.views > 0 && (
                          <p className="text-[11px] text-slate-400 font-sans">
                            {entryStats.views} views
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <StatusText status={item.status} />
                        {item.status !== 'published' && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                            Hidden from public
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {sortMode === 'order' && item.id && canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleMove(item.id!, 'up')}
                                disabled={idx === 0}
                                title="Move up"
                                aria-label="Move up"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleMove(item.id!, 'down')}
                                disabled={idx === filteredItems.length - 1}
                                title="Move down"
                                aria-label="Move down"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            title="Preview"
                            aria-label="Preview entry"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleTogglePublish(item)}
                                title={item.status === 'published' ? 'Unpublish' : 'Publish'}
                                aria-label={item.status === 'published' ? 'Unpublish' : 'Publish'}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {item.status === 'published' ? (
                                  <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                                ) : (
                                  <Globe className="w-3.5 h-3.5 text-emerald-600" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDuplicate(item)}
                                title="Duplicate"
                                aria-label="Duplicate entry"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                title="Edit"
                                aria-label="Edit entry"
                                className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                title="Delete"
                                aria-label="Delete entry"
                                className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal (7 Structured Sections) */}
      {modalOpen && (
        <AdminModal
          title={editingItem ? 'Edit Education Entry' : 'Add Education Entry'}
          onClose={attemptCloseModal}
          wide
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSave();
            }}
            className="space-y-8"
          >
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300"
              >
                {formError}
              </div>
            )}

            {/* Section 1: Basic Information */}
            <section className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  1. Basic Information
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Education Level *">
                  <select
                    value={form.educationLevel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        educationLevel: e.target.value as EducationLevel,
                      }))
                    }
                    className={inputClass}
                  >
                    {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                </Field>
                {form.educationLevel === 'Other' && (
                  <Field label="Custom Education Level *">
                    <input
                      type="text"
                      value={form.customEducationLevel}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, customEducationLevel: e.target.value }))
                      }
                      placeholder="e.g., Foundation Program"
                      className={inputClass}
                    />
                  </Field>
                )}
                <Field label="Study Status *">
                  <select
                    value={form.isCurrentlyStudying ? 'Currently Studying' : form.educationStatus}
                    onChange={(e) => {
                      const next = e.target.value as EducationStatus;
                      setForm((prev) => ({
                        ...prev,
                        educationStatus: next,
                        isCurrentlyStudying: next === 'Currently Studying',
                      }));
                    }}
                    className={inputClass}
                  >
                    {EDUCATION_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </Field>
                {!form.isCurrentlyStudying && form.educationStatus === 'Other' && (
                  <Field label="Custom Study Status *">
                    <input
                      type="text"
                      value={form.customStatus}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, customStatus: e.target.value }))
                      }
                      placeholder="e.g., Deferred"
                      className={inputClass}
                    />
                  </Field>
                )}
              </div>
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isCurrentlyStudying}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setForm((prev) => ({
                      ...prev,
                      isCurrentlyStudying: checked,
                      educationStatus: checked
                        ? 'Currently Studying'
                        : prev.educationStatus === 'Currently Studying'
                          ? 'Completed'
                          : prev.educationStatus,
                    }));
                  }}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                <span>I am currently studying here (displays Expected Graduation date instead of completion date)</span>
              </label>
            </section>

            {/* Section 2: Qualification Details */}
            <section className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Qualification Details
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Degree / Qualification *">
                  <input
                    type="text"
                    required
                    value={form.degree}
                    onChange={(e) => setForm((prev) => ({ ...prev, degree: e.target.value }))}
                    placeholder="e.g., Bachelor of Computer Applications (BCA)"
                    className={inputClass}
                  />
                </Field>
                <Field label="Qualification Title (optional)">
                  <input
                    type="text"
                    value={form.qualificationTitle}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, qualificationTitle: e.target.value }))
                    }
                    placeholder="e.g., Undergraduate Degree"
                    className={inputClass}
                  />
                </Field>
                <Field label="Field of Study">
                  <input
                    type="text"
                    value={form.fieldOfStudy}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, fieldOfStudy: e.target.value }))
                    }
                    placeholder="e.g., Computer Applications"
                    className={inputClass}
                  />
                </Field>
                <Field label="Specialization / Stream">
                  <input
                    type="text"
                    value={form.specialization}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, specialization: e.target.value }))
                    }
                    placeholder="e.g., Software Development"
                    className={inputClass}
                  />
                </Field>
                <Field label="Department / Faculty">
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm((prev) => ({ ...prev, department: e.target.value }))}
                    placeholder="e.g., Department of Computer Science"
                    className={inputClass}
                  />
                </Field>
                <Field label="Course Duration Override" hint="Optional. Auto-calculated from dates if left blank.">
                  <input
                    type="text"
                    value={form.courseDuration}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, courseDuration: e.target.value }))
                    }
                    placeholder="e.g., 3 Years"
                    className={inputClass}
                  />
                </Field>
              </div>
            </section>

            {/* Section 3: Institution Information */}
            <section className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  3. Institution Information
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Institution Name *">
                  <input
                    type="text"
                    required
                    value={form.institutionName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, institutionName: e.target.value }))
                    }
                    placeholder="e.g., Pragjyotish College (Autonomous)"
                    className={inputClass}
                  />
                </Field>
                <Field label="Institution Type">
                  <input
                    type="text"
                    value={form.institutionType}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, institutionType: e.target.value }))
                    }
                    placeholder="e.g., Autonomous College, University, School"
                    className={inputClass}
                  />
                </Field>
                <Field label="Institution Website">
                  <input
                    type="url"
                    value={form.institutionWebsite}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, institutionWebsite: e.target.value }))
                    }
                    placeholder="https://example.edu"
                    className={inputClass}
                  />
                </Field>
                <Field label="Location Display" hint="Auto-built from city/state/country if blank.">
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                    placeholder="e.g., Guwahati, Assam, India"
                    className={inputClass}
                  />
                </Field>
                <Field label="City">
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="Guwahati"
                    className={inputClass}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="State">
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                      placeholder="Assam"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Country">
                    <input
                      type="text"
                      value={form.country}
                      onChange={(e) => setForm((prev) => ({ ...prev, country: e.target.value }))}
                      placeholder="India"
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>
              <SmartMediaField
                label="Institution Logo"
                value={form.institutionLogo}
                onChange={(url) => setForm((prev) => ({ ...prev, institutionLogo: url }))}
                category="logo"
                accept="image"
                aspectClass="aspect-[3/1]"
                altTextDefault={form.institutionName || 'Institution logo'}
                hint="Upload from device, paste an external URL, or reuse from your Media Library."
              />
            </section>

            {/* Section 4: Duration and Status */}
            <section className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  4. Duration and Status
                </h4>
                {(previewRange || previewSpan) && (
                  <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                    Preview: {[previewRange, previewSpan].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Field label="Start Month">
                  <select
                    value={form.startMonth}
                    onChange={(e) => setForm((prev) => ({ ...prev, startMonth: e.target.value }))}
                    className={inputClass}
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Start Year">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={form.startYear}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, startYear: e.target.value.replace(/\D/g, '') }))
                    }
                    placeholder="2026"
                    className={inputClass}
                  />
                </Field>

                {form.isCurrentlyStudying ? (
                  <>
                    <Field label="Expected Graduation Month">
                      <select
                        value={form.expectedGraduationMonth}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            expectedGraduationMonth: e.target.value,
                          }))
                        }
                        className={inputClass}
                      >
                        {MONTH_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Expected Graduation Year">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={form.expectedGraduationYear}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            expectedGraduationYear: e.target.value.replace(/\D/g, ''),
                          }))
                        }
                        placeholder="2029"
                        className={inputClass}
                      />
                    </Field>
                  </>
                ) : (
                  <>
                    <Field label="Completion Month">
                      <select
                        value={form.endMonth}
                        onChange={(e) => setForm((prev) => ({ ...prev, endMonth: e.target.value }))}
                        className={inputClass}
                      >
                        {MONTH_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Completion Year">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={form.endYear}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            endYear: e.target.value.replace(/\D/g, ''),
                          }))
                        }
                        placeholder="2025"
                        className={inputClass}
                      />
                    </Field>
                  </>
                )}
              </div>
            </section>

            {/* Section 5: Academic Details */}
            <section className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  5. Academic Details
                </h4>
              </div>
              <Field label="Description / Overview" hint="Leave empty if you only want to show factual metadata.">
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief factual description of your academic program..."
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Relevant Coursework (one per line)">
                  <textarea
                    rows={3}
                    value={form.courseworkText}
                    onChange={(e) => setForm((prev) => ({ ...prev, courseworkText: e.target.value }))}
                    placeholder="Data Structures&#10;Database Management Systems"
                    className={inputClass}
                  />
                </Field>
                <Field label="Subjects (one per line)">
                  <textarea
                    rows={3}
                    value={form.subjectsText}
                    onChange={(e) => setForm((prev) => ({ ...prev, subjectsText: e.target.value }))}
                    placeholder="Operating Systems&#10;Web Technologies"
                    className={inputClass}
                  />
                </Field>
                <Field label="Achievements (one per line)">
                  <textarea
                    rows={3}
                    value={form.achievementsText}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, achievementsText: e.target.value }))
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Awards & Honors (one per line)">
                  <textarea
                    rows={3}
                    value={form.awardsText}
                    onChange={(e) => setForm((prev) => ({ ...prev, awardsText: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Activities & Societies (one per line)">
                  <textarea
                    rows={3}
                    value={form.activitiesText}
                    onChange={(e) => setForm((prev) => ({ ...prev, activitiesText: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Academic Projects (one per line)">
                  <textarea
                    rows={3}
                    value={form.projectsText}
                    onChange={(e) => setForm((prev) => ({ ...prev, projectsText: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Highlights (one per line)">
                  <textarea
                    rows={2}
                    value={form.highlightsText}
                    onChange={(e) => setForm((prev) => ({ ...prev, highlightsText: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Skills Developed (comma-separated)">
                  <textarea
                    rows={2}
                    value={form.skillsText}
                    onChange={(e) => setForm((prev) => ({ ...prev, skillsText: e.target.value }))}
                    placeholder="C++, SQL, Problem Solving"
                    className={inputClass}
                  />
                </Field>
              </div>
            </section>

            {/* Section 6: Certificates and Documents */}
            <section className="space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  6. Certificates and Documents
                </h4>
              </div>

              {/* Linked Certificates */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Associated Certificates (from Certificate Management)
                </p>
                {certificates.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No certificates available yet. Add certificates in the Certificates tab to link them here.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
                    {certificates.map((cert) => {
                      if (!cert.id) return null;
                      const checked = form.linkedCertificateIds.includes(cert.id);
                      return (
                        <label
                          key={cert.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'border-blue-500/60 bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-slate-100'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleLinkedCert(cert.id!)}
                            className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                          />
                          <div className="min-w-0">
                            <p className="font-medium truncate">{cert.title}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {cert.issuer} · {cert.status}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Document Attachments with Explicit Public/Private Privacy */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Academic Document Attachments
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Documents default to <strong>Private</strong> and are blocked from public APIs and unauthenticated downloads unless explicitly set to Public.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addDocumentRow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Attach Document</span>
                  </button>
                </div>

                {form.documents.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No documents attached.</p>
                ) : (
                  <div className="space-y-4">
                    {form.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                              doc.isPublic
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                                : 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
                            }`}
                          >
                            {doc.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>{doc.isPublic ? 'Public on website' : 'Private (Admin only)'}</span>
                          </span>
                          <div className="flex items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={doc.isPublic}
                                onChange={(e) =>
                                  updateDocRow(doc.id, { isPublic: e.target.checked })
                                }
                              />
                              <span>Publish document publicly</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => removeDocRow(doc.id)}
                              className="p-1 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              aria-label="Remove document"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <Field label="Document Title *">
                            <input
                              type="text"
                              value={doc.title}
                              onChange={(e) => updateDocRow(doc.id, { title: e.target.value })}
                              placeholder="e.g., Semester 1 Marksheet"
                              className={inputClass}
                            />
                          </Field>
                          <Field label="Issue Date">
                            <input
                              type="text"
                              value={doc.issueDate || ''}
                              onChange={(e) => updateDocRow(doc.id, { issueDate: e.target.value })}
                              placeholder="e.g., 2026"
                              className={inputClass}
                            />
                          </Field>
                          <Field label="Verification URL (optional)">
                            <input
                              type="url"
                              value={doc.verificationUrl || ''}
                              onChange={(e) =>
                                updateDocRow(doc.id, { verificationUrl: e.target.value })
                              }
                              placeholder="https://..."
                              className={inputClass}
                            />
                          </Field>
                        </div>

                        <SmartMediaField
                          label="Document File"
                          value={doc.url}
                          onChange={(url, media) =>
                            updateDocRow(doc.id, {
                              url,
                              mimeType: media?.mimeType || doc.mimeType || '',
                            })
                          }
                          category="document"
                          accept="all"
                          altTextDefault={doc.title || 'Academic document'}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Section 7: SEO and Publication Settings */}
            <section className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  7. SEO and Publication Settings
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Publication Status">
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, status: e.target.value as ContentStatus }))
                    }
                    className={inputClass}
                  >
                    <option value="published">Published (Visible on /education)</option>
                    <option value="draft">Draft (Hidden)</option>
                    <option value="unpublished">Unpublished (Hidden)</option>
                    <option value="archived">Archived</option>
                  </select>
                  {form.status !== 'published' && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                      This entry will not appear on the public /education page until set to Published.
                    </p>
                  )}
                </Field>
                <Field label="Display Order">
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={form.sortOrder}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sortOrder: Number.parseInt(e.target.value, 10) || 0,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="SEO Title (optional)">
                  <input
                    type="text"
                    value={form.seoTitle}
                    onChange={(e) => setForm((prev) => ({ ...prev, seoTitle: e.target.value }))}
                    placeholder="Custom SEO metadata title"
                    className={inputClass}
                  />
                </Field>
                <Field label="SEO Description (optional)">
                  <input
                    type="text"
                    value={form.seoDescription}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, seoDescription: e.target.value }))
                    }
                    placeholder="Short summary for search results"
                    className={inputClass}
                  />
                </Field>
              </div>
            </section>

            {/* Footer Controls */}
            <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isDirty ? 'Unsaved changes · Ctrl/Cmd+S to save' : 'All changes saved'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={attemptCloseModal}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Entry'}</span>
                </button>
              </div>
            </div>
          </form>
        </AdminModal>
      )}

      {/* Unsaved Changes Confirmation */}
      {confirmDiscardOpen && (
        <AdminModal title="Discard unsaved changes?" onClose={() => setConfirmDiscardOpen(false)}>
          <div className="space-y-5">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You have unsaved edits in this education entry. Closing now will discard them.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDiscardOpen(false);
                  setModalOpen(false);
                  setFormError(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-500 cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        </AdminModal>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <AdminModal
          title="Education Entry Preview"
          onClose={() => setPreviewItem(null)}
        >
          <div className="space-y-5">
            <div className="flex items-start gap-4">
              {sanitizeHref(previewItem.institutionLogo) ? (
                <SafeImage
                  src={previewItem.institutionLogo}
                  alt={previewItem.institutionName}
                  containerClassName="w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shrink-0 overflow-hidden"
                  className="w-full h-full object-contain p-1"
                  fallbackLabel={previewItem.institutionName}
                />
              ) : (
                <div className="w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500">
                  <GraduationCap className="w-6 h-6" />
                </div>
              )}
              <div className="space-y-1 min-w-0">
                <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {previewItem.degree}
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {previewItem.institutionName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {[
                    getDisplayEducationLevel(previewItem),
                    getDisplayEducationStatus(previewItem),
                    formatEducationDateRange(previewItem),
                    formatEducationLocation(previewItem),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>

            {previewItem.description && (
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {previewItem.description}
              </p>
            )}

            {(previewItem.documents || []).length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Attached Documents
                </p>
                <div className="space-y-2">
                  {(previewItem.documents || []).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-medium">{d.title}</span>
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            d.isPublic
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {d.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          {d.isPublic ? 'Public' : 'Private'}
                        </span>
                        {sanitizeHref(d.url) && (
                          <a
                            href={sanitizeHref(d.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </AdminModal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <AdminModal title="Delete Education Entry" onClose={() => setDeleteTarget(null)}>
          <div className="space-y-5">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-900 dark:text-slate-100">{deleteTarget.degree}</strong>{' '}
              at{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {deleteTarget.institutionName}
              </strong>
              ? Associated certificates in Certificate Management will not be deleted.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Entry'}
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
