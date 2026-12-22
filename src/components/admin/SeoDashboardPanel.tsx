import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  Save,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  ExternalLink,
  Upload,
  ShieldCheck,
  ArrowRightLeft,
  Award,
  FileSearch,
} from 'lucide-react';
import type {
  Profile,
  WebsiteSettings,
  PageSetting,
  PageSchemaType,
  IdentityProfileLink,
  ProgramShowcaseConfig,
  ProgramShowcaseKey,
  RedirectRule,
  SeoAuditReport,
} from '../../shared/types.ts';
import {
  fetchAdminProfile,
  saveAdminProfile,
  fetchAdminSettings,
  saveAdminSettings,
  fetchAdminCollection,
  createContentDoc,
  updateContentDoc,
  deleteContentDoc,
  reorderContentDocs,
  fetchSeoAudit,
  fetchProgramShowcases,
  saveProgramShowcase,
  uploadMediaFile,
} from '../../lib/dataService.ts';

type SeoSubTab = 'overview' | 'global' | 'pages' | 'identity' | 'programs' | 'redirects';

interface ActorInfo {
  uid: string;
  email: string;
}

const INPUT_CLASS =
  'w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600';
const LABEL_CLASS = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5';

function splitCsvLines(val: string): string[] {
  return val
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLines(val: string): string[] {
  return val
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function SeoDashboardPanel({
  actor,
  onPortfolioChanged,
}: {
  actor: ActorInfo;
  onPortfolioChanged: () => void;
}) {
  const [subTab, setSubTab] = useState<SeoSubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [audit, setAudit] = useState<SeoAuditReport | null>(null);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pages, setPages] = useState<PageSetting[]>([]);
  const [identityLinks, setIdentityLinks] = useState<IdentityProfileLink[]>([]);
  const [showcases, setShowcases] = useState<Record<ProgramShowcaseKey, ProgramShowcaseConfig> | null>(null);
  const [redirects, setRedirects] = useState<RedirectRule[]>([]);

  // Text helpers for comma/newline arrays
  const [altNamesText, setAltNamesText] = useState('');
  const [knowsAboutText, setKnowsAboutText] = useState('');
  const [affiliationsText, setAffiliationsText] = useState('');

  // Selected page editor
  const [selectedPageId, setSelectedPageId] = useState<string>('');
  const [pageDraft, setPageDraft] = useState<PageSetting | null>(null);
  const [pageKeywordsText, setPageKeywordsText] = useState('');

  // New identity link form
  const [newLink, setNewLink] = useState({
    platform: '',
    label: '',
    url: '',
    description: '',
    isVerified: true,
    isPrimary: false,
    includeInSameAs: true,
  });

  // Program showcase selector
  const [activeProgramKey, setActiveProgramKey] = useState<ProgramShowcaseKey>('googleProductExpert');
  const [programDraft, setProgramDraft] = useState<ProgramShowcaseConfig | null>(null);
  const [expertiseText, setExpertiseText] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [newContrib, setNewContrib] = useState({ title: '', description: '', url: '', dateLabel: '' });
  const [uploadingBadge, setUploadingBadge] = useState(false);

  // New redirect form
  const [newRedirect, setNewRedirect] = useState<{
    fromPath: string;
    toPath: string;
    statusCode: 301 | 302 | 410;
    reason: string;
    enabled: boolean;
  }>({
    fromPath: '',
    toPath: '',
    statusCode: 301,
    reason: '',
    enabled: true,
  });

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [auditData, settingsData, profileData, pagesData, linksData, showcasesData, redirectsData] =
        await Promise.all([
          fetchSeoAudit(),
          fetchAdminSettings(),
          fetchAdminProfile(),
          fetchAdminCollection<PageSetting>('pageSettings', undefined, 100),
          fetchAdminCollection<IdentityProfileLink>('identityLinks', undefined, 100),
          fetchProgramShowcases(),
          fetchAdminCollection<RedirectRule>('redirectRules', undefined, 200),
        ]);
      setAudit(auditData);
      setSettings(settingsData);
      setProfile(profileData);
      setAltNamesText((profileData.alternateNames || []).join(', '));
      setKnowsAboutText((profileData.knowsAbout || []).join('\n'));
      setAffiliationsText((profileData.verifiedAffiliations || []).join('\n'));
      setPages(pagesData);
      if (pagesData.length > 0 && !selectedPageId) {
        setSelectedPageId(pagesData[0].id || '');
        setPageDraft(pagesData[0]);
        setPageKeywordsText((pagesData[0].editorialKeywords || []).join(', '));
      } else if (selectedPageId) {
        const match = pagesData.find((p) => p.id === selectedPageId);
        if (match) {
          setPageDraft(match);
          setPageKeywordsText((match.editorialKeywords || []).join(', '));
        }
      }
      setIdentityLinks(linksData);
      setShowcases(showcasesData);
      const activeProg = showcasesData[activeProgramKey];
      setProgramDraft(activeProg);
      setExpertiseText((activeProg.expertiseAreas || []).join('\n'));
      setHighlightsText((activeProg.highlights || []).join('\n'));
      setRedirects(redirectsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load SEO settings.');
    } finally {
      setLoading(false);
    }
  }, [activeProgramKey, selectedPageId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectProgram = (key: ProgramShowcaseKey) => {
    setActiveProgramKey(key);
    if (showcases) {
      const target = showcases[key];
      setProgramDraft(target);
      setExpertiseText((target.expertiseAreas || []).join('\n'));
      setHighlightsText((target.highlights || []).join('\n'));
    }
  };

  const selectPage = (id: string) => {
    setSelectedPageId(id);
    const match = pages.find((p) => p.id === id) || null;
    setPageDraft(match);
    setPageKeywordsText((match?.editorialKeywords || []).join(', '));
  };

  const copyText = (key: string, text: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const handleSaveGlobalSettings = async () => {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const { id: _id, updatedAt: _u, updatedBy: _b, ...payload } = settings;
      await saveAdminSettings(payload, actor);
      onPortfolioChanged();
      const freshAudit = await fetchSeoAudit();
      setAudit(freshAudit);
      flashNotice('Global SEO & Search Console settings saved and synced live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save SEO settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePageSeo = async () => {
    if (!pageDraft || !pageDraft.id) return;
    setSaving(true);
    setError(null);
    try {
      const { id, updatedAt: _u, updatedBy: _b, ...rest } = pageDraft;
      const payload = {
        ...rest,
        editorialKeywords: splitCsvLines(pageKeywordsText).slice(0, 12),
      };
      await updateContentDoc('pageSettings', id, payload, actor, `SEO for ${pageDraft.slug}`);
      onPortfolioChanged();
      await loadAll();
      flashNotice(`Updated SEO metadata for ${pageDraft.slug}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save page SEO.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveIdentityProfile = async () => {
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      const { id: _id, updatedAt: _u, updatedBy: _b, ...rest } = profile;
      await saveAdminProfile(
        {
          ...rest,
          alternateNames: splitCsvLines(altNamesText).slice(0, 10),
          knowsAbout: splitLines(knowsAboutText).slice(0, 20),
          verifiedAffiliations: splitLines(affiliationsText).slice(0, 10),
        },
        actor,
      );
      onPortfolioChanged();
      const freshAudit = await fetchSeoAudit();
      setAudit(freshAudit);
      flashNotice('Personal identity Schema.org fields saved and synced live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save identity fields.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddIdentityLink = async () => {
    if (!newLink.platform.trim() || !newLink.label.trim() || !newLink.url.trim()) {
      setError('Enter platform, label, and a valid https:// URL.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createContentDoc(
        'identityLinks',
        {
          ...newLink,
          sortOrder: (identityLinks.length + 1) * 10,
        },
        actor,
        `${newLink.platform} identity link`,
      );
      setNewLink({
        platform: '',
        label: '',
        url: '',
        description: '',
        isVerified: true,
        isPrimary: false,
        includeInSameAs: true,
      });
      onPortfolioChanged();
      await loadAll();
      flashNotice('Identity profile link added to sameAs graph.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add profile link.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLinkField = async (
    link: IdentityProfileLink,
    field: 'isVerified' | 'isPrimary' | 'includeInSameAs',
  ) => {
    if (!link.id) return;
    try {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = link;
      await updateContentDoc('identityLinks', id, { ...rest, [field]: !link[field] }, actor, link.label);
      onPortfolioChanged();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile link.');
    }
  };

  const handleDeleteLink = async (link: IdentityProfileLink) => {
    if (!link.id) return;
    try {
      await deleteContentDoc('identityLinks', link.id, actor, link.label);
      onPortfolioChanged();
      await loadAll();
      flashNotice(`Removed ${link.label}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete link.');
    }
  };

  const handleMoveLink = async (idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= identityLinks.length) return;
    const reordered = [...identityLinks];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, moved);
    const orderedIds = reordered.map((x) => x.id).filter((id): id is string => Boolean(id));
    try {
      await reorderContentDocs('identityLinks', orderedIds);
      setIdentityLinks(reordered);
      onPortfolioChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reorder profile links.');
    }
  };

  const handleSaveProgram = async () => {
    if (!programDraft) return;
    setSaving(true);
    setError(null);
    try {
      const payload: ProgramShowcaseConfig = {
        ...programDraft,
        expertiseAreas: splitLines(expertiseText).slice(0, 20),
        highlights: splitLines(highlightsText).slice(0, 15),
      };
      const saved = await saveProgramShowcase(activeProgramKey, payload);
      setShowcases((prev) => (prev ? { ...prev, [activeProgramKey]: saved } : prev));
      setProgramDraft(saved);
      onPortfolioChanged();
      const freshAudit = await fetchSeoAudit();
      setAudit(freshAudit);
      flashNotice(`Saved ${saved.designation} showcase page.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save program page.');
    } finally {
      setSaving(false);
    }
  };

  const handleBadgeUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !programDraft) return;
    setUploadingBadge(true);
    setError(null);
    try {
      const uploaded = await uploadMediaFile(
        file,
        'certificate',
        `${programDraft.designation} badge`,
        actor,
      );
      setProgramDraft({ ...programDraft, badgeImageUrl: uploaded.url });
      flashNotice('Badge uploaded. Save the program page to publish it.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Badge upload failed.');
    } finally {
      setUploadingBadge(false);
      e.target.value = '';
    }
  };

  const handleAddRedirect = async () => {
    if (!newRedirect.fromPath.startsWith('/')) {
      setError('Source path must start with /');
      return;
    }
    if (newRedirect.statusCode !== 410 && !newRedirect.toPath.trim()) {
      setError('Target path or URL is required for 301/302 redirects.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createContentDoc(
        'redirectRules',
        {
          ...newRedirect,
          toPath: newRedirect.statusCode === 410 ? '' : newRedirect.toPath.trim(),
        },
        actor,
        `Redirect ${newRedirect.fromPath}`,
      );
      setNewRedirect({ fromPath: '', toPath: '', statusCode: 301, reason: '', enabled: true });
      await loadAll();
      flashNotice('Redirect rule saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add redirect rule.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRedirect = async (rule: RedirectRule) => {
    if (!rule.id) return;
    try {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = rule;
      await updateContentDoc('redirectRules', id, { ...rest, enabled: !rule.enabled }, actor, rule.fromPath);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not toggle redirect.');
    }
  };

  const handleDeleteRedirect = async (rule: RedirectRule) => {
    if (!rule.id) return;
    try {
      await deleteContentDoc('redirectRules', rule.id, actor, rule.fromPath);
      await loadAll();
      flashNotice(`Removed redirect for ${rule.fromPath}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete redirect.');
    }
  };

  const canonicalBase =
    audit?.canonicalBaseUrl ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const sitemapUrl = `${canonicalBase}/sitemap.xml`;
  const robotsUrl = `${canonicalBase}/robots.txt`;

  if (loading && !audit) {
    return (
      <div className="py-16 flex items-center justify-center gap-3 text-sm text-slate-500">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Loading SEO Command Center...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            SEO &amp; Search Visibility
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage personal brand metadata, Schema.org identity, Search Console verification, program pages, sitemap, and redirects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Run Audit</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
        {(
          [
            { id: 'overview', label: 'Overview & Audit', icon: FileSearch },
            { id: 'global', label: 'Global & Search Console', icon: Globe },
            { id: 'pages', label: 'Page Metadata', icon: CheckCircle2 },
            { id: 'identity', label: 'Identity & sameAs', icon: ShieldCheck },
            { id: 'programs', label: 'Program Pages', icon: Award },
            { id: 'redirects', label: 'Sitemap & Redirects', icon: ArrowRightLeft },
          ] as Array<{ id: SeoSubTab; label: string; icon: typeof Globe }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW & AUDIT */}
      {subTab === 'overview' && audit && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Indexable Pages</p>
              <p className="text-2xl font-semibold tabular-nums mt-1">
                {audit.summary.indexablePages}
                <span className="text-sm font-normal text-slate-400"> / {audit.summary.totalPublicPages}</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Sitemap URLs</p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{audit.summary.sitemapUrlCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">sameAs Links</p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{audit.summary.verifiedSameAsCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Active Redirects</p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{audit.summary.activeRedirects}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">JSON-LD Structured Data</span>
              <span className={`font-medium ${audit.summary.structuredDataValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600'}`}>
                {audit.summary.structuredDataValid ? 'Valid' : 'Error'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Search Console Tag/File</span>
              <span className={`font-medium ${audit.summary.searchConsoleMetaConfigured || audit.summary.searchConsoleFileConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {audit.summary.searchConsoleMetaConfigured || audit.summary.searchConsoleFileConfigured
                  ? 'Configured'
                  : 'Pending'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">Public XML &amp; Robots</span>
              <div className="flex items-center gap-3 text-xs font-medium">
                <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
                  sitemap.xml <ExternalLink className="w-3 h-3" />
                </a>
                <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
                  robots.txt <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold">Technical SEO Audit Checks ({audit.issues.length})</h2>
              <span className="text-xs text-slate-500">
                Canonical base: <span className="font-mono">{audit.canonicalBaseUrl}</span>
              </span>
            </div>
            {audit.issues.length === 0 ? (
              <div className="p-8 text-center text-sm text-emerald-600 dark:text-emerald-400">
                No technical SEO issues detected across audited pages.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {audit.issues.map((issue, idx) => (
                  <div key={`${issue.path}-${idx}`} className="px-6 py-3.5 flex items-start gap-3 text-sm">
                    {issue.severity === 'error' ? (
                      <AlertTriangle className="w-4 h-4 mt-0.5 text-red-500 shrink-0" />
                    ) : issue.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-500 shrink-0" />
                    ) : (
                      <Info className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{issue.category}</span>
                        <span className="font-mono text-xs text-slate-500">{issue.path}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{issue.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Note: Legitimate technical SEO maximizes crawlability and identity clarity, though search rankings, indexing speed, and Knowledge Panel appearance are always determined by Google.
          </p>
        </div>
      )}

      {/* 2. GLOBAL SEO & SEARCH CONSOLE */}
      {subTab === 'global' && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <h2 className="text-base font-semibold">Global Metadata &amp; Verification</h2>
            <div>
              <label className={LABEL_CLASS} htmlFor="seo-site-title">Default Homepage Title ({settings.siteTitle.length}/120)</label>
              <input
                id="seo-site-title"
                className={INPUT_CLASS}
                value={settings.siteTitle}
                onChange={(e) => setSettings({ ...settings, siteTitle: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="seo-meta-desc">Default Meta Description ({settings.metaDescription.length}/320)</label>
              <textarea
                id="seo-meta-desc"
                rows={3}
                className={INPUT_CLASS}
                value={settings.metaDescription}
                onChange={(e) => setSettings({ ...settings, metaDescription: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="seo-canonical">Production Canonical Base URL</label>
                <input
                  id="seo-canonical"
                  className={INPUT_CLASS}
                  placeholder="https://yourdomain.com"
                  value={settings.canonicalUrl}
                  onChange={(e) => setSettings({ ...settings, canonicalUrl: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="seo-og-img">Default OpenGraph Share Image URL</label>
                <input
                  id="seo-og-img"
                  className={INPUT_CLASS}
                  placeholder="https://.../og-cover.png"
                  value={settings.ogImageUrl}
                  onChange={(e) => setSettings({ ...settings, ogImageUrl: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="seo-logo">Site Logo URL</label>
                <input
                  id="seo-logo"
                  className={INPUT_CLASS}
                  placeholder="/api/media/file/..."
                  value={settings.siteLogoUrl || ''}
                  onChange={(e) => setSettings({ ...settings, siteLogoUrl: e.target.value })}
                />
              </div>
              <div className="flex items-end gap-6 pb-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.defaultRobotsIndex !== false}
                    onChange={(e) => setSettings({ ...settings, defaultRobotsIndex: e.target.checked })}
                  />
                  <span>Allow Indexing</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.defaultRobotsFollow !== false}
                    onChange={(e) => setSettings({ ...settings, defaultRobotsFollow: e.target.checked })}
                  />
                  <span>Follow Links</span>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-sm font-semibold">Google Search Console Ownership Verification</h3>
              <div>
                <label className={LABEL_CLASS} htmlFor="seo-gsc-meta">HTML Meta Tag Verification Token</label>
                <input
                  id="seo-gsc-meta"
                  className={`${INPUT_CLASS} font-mono`}
                  placeholder="Paste only the content token from google-site-verification"
                  value={settings.googleSiteVerification || ''}
                  onChange={(e) => setSettings({ ...settings, googleSiteVerification: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="seo-gsc-file">HTML Verification Filename</label>
                <input
                  id="seo-gsc-file"
                  className={`${INPUT_CLASS} font-mono`}
                  placeholder="google1234567890abcdef.html"
                  value={settings.googleSiteVerificationFile || ''}
                  onChange={(e) => setSettings({ ...settings, googleSiteVerificationFile: e.target.value })}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleSaveGlobalSettings()}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Global SEO Settings'}</span>
            </button>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 h-fit">
            <h2 className="text-base font-semibold">Search Console Setup Guide</h2>
            <div className="space-y-3">
              {[
                { key: 'sitemap', label: 'Sitemap URL', value: sitemapUrl },
                { key: 'robots', label: 'Robots URL', value: robotsUrl },
              ].map((item) => (
                <div key={item.key} className="space-y-1">
                  <span className="text-xs text-slate-500">{item.label}</span>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs truncate">
                      {item.value}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(item.key, item.value)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`Copy ${item.label}`}
                    >
                      {copiedKey === item.key ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400 list-decimal pl-4 leading-relaxed">
              <li>Deploy your portfolio on a live domain and set that exact HTTPS URL as your Production Canonical Base URL above.</li>
              <li>Open Google Search Console and add your domain or URL-prefix property.</li>
              <li>Choose either <strong>HTML tag</strong> (paste only the <code>content="..."</code> token above) or <strong>HTML file</strong> (enter <code>google&lt;token&gt;.html</code> above).</li>
              <li>Save settings, then click Verify in Google Search Console.</li>
              <li>Submit <code>/sitemap.xml</code> under Sitemaps and use URL Inspection on <code>/</code>, <code>/about</code>, <code>/google-product-expert</code>, and <code>/microsoft-student-ambassador</code>.</li>
            </ol>
          </div>
        </div>
      )}

      {/* 3. PAGE-LEVEL SEO */}
      {subTab === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
              Public Routes ({pages.length})
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {pages.map((p) => (
                <button
                  key={p.id || p.slug}
                  type="button"
                  onClick={() => selectPage(p.id || '')}
                  className={`w-full px-4 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedPageId === p.id
                      ? 'bg-blue-50 dark:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{p.title}</p>
                    <p className="text-xs font-mono text-slate-500 truncate">{p.slug}</p>
                  </div>
                  <span className={`text-[11px] shrink-0 ${p.enabled === false || p.robotsIndex === false ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {p.enabled === false ? 'Off' : p.robotsIndex === false ? 'Noindex' : 'Index'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8">
            {pageDraft ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">{pageDraft.title}</h2>
                    <p className="text-xs font-mono text-slate-500">{pageDraft.slug}</p>
                  </div>
                  <a
                    href={pageDraft.slug}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Open page <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div>
                  <label className={LABEL_CLASS}>SEO Title ({(pageDraft.seoTitle || '').length}/65 recommended)</label>
                  <input
                    className={INPUT_CLASS}
                    value={pageDraft.seoTitle || ''}
                    onChange={(e) => setPageDraft({ ...pageDraft, seoTitle: e.target.value })}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Meta Description ({(pageDraft.seoDescription || '').length}/160 recommended)</label>
                  <textarea
                    rows={3}
                    className={INPUT_CLASS}
                    value={pageDraft.seoDescription || ''}
                    onChange={(e) => setPageDraft({ ...pageDraft, seoDescription: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>Canonical URL Override (optional)</label>
                    <input
                      className={INPUT_CLASS}
                      placeholder={pageDraft.slug}
                      value={pageDraft.canonicalUrl || ''}
                      onChange={(e) => setPageDraft({ ...pageDraft, canonicalUrl: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Schema.org Page Type</label>
                    <select
                      className={INPUT_CLASS}
                      value={pageDraft.schemaType || 'WebPage'}
                      onChange={(e) =>
                        setPageDraft({ ...pageDraft, schemaType: e.target.value as PageSchemaType })
                      }
                    >
                      <option value="WebPage">WebPage</option>
                      <option value="ProfilePage">ProfilePage</option>
                      <option value="AboutPage">AboutPage</option>
                      <option value="CollectionPage">CollectionPage</option>
                      <option value="ContactPage">ContactPage</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>OpenGraph Image Override</label>
                    <input
                      className={INPUT_CLASS}
                      value={pageDraft.ogImageUrl || ''}
                      onChange={(e) => setPageDraft({ ...pageDraft, ogImageUrl: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Editorial Keywords (comma separated)</label>
                    <input
                      className={INPUT_CLASS}
                      value={pageKeywordsText}
                      onChange={(e) => setPageKeywordsText(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pageDraft.robotsIndex !== false}
                      onChange={(e) => setPageDraft({ ...pageDraft, robotsIndex: e.target.checked })}
                    />
                    <span>Index in Search Engines</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pageDraft.robotsFollow !== false}
                      onChange={(e) => setPageDraft({ ...pageDraft, robotsFollow: e.target.checked })}
                    />
                    <span>Follow Outbound Links</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSavePageSeo()}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Page SEO'}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
                Select a page on the left to edit its metadata.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. IDENTITY & sameAs PROFILES */}
      {subTab === 'identity' && profile && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-semibold">Central Person Schema.org Identity</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Primary Role / Job Title</label>
                <input
                  className={INPUT_CLASS}
                  value={profile.jobTitle || ''}
                  onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Alternate Names (comma separated)</label>
                <input
                  className={INPUT_CLASS}
                  placeholder="Sahil Aryal"
                  value={altNamesText}
                  onChange={(e) => setAltNamesText(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Topics / knowsAbout (one per line)</label>
                <textarea
                  rows={4}
                  className={INPUT_CLASS}
                  value={knowsAboutText}
                  onChange={(e) => setKnowsAboutText(e.target.value)}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Verified Institutions &amp; Programs (one per line)</label>
                <textarea
                  rows={4}
                  className={INPUT_CLASS}
                  value={affiliationsText}
                  onChange={(e) => setAffiliationsText(e.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveIdentityProfile()}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Identity Fields'}</span>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold">Verified External Profiles (sameAs)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every URL added here with &ldquo;Include in sameAs&rdquo; is emitted in Schema.org Person.sameAs and displayed on your /about page.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className={LABEL_CLASS}>Platform</label>
                <input
                  className={INPUT_CLASS}
                  placeholder="GitHub, LinkedIn, Google..."
                  value={newLink.platform}
                  onChange={(e) => setNewLink({ ...newLink, platform: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Display Label</label>
                <input
                  className={INPUT_CLASS}
                  placeholder="GitHub Profile"
                  value={newLink.label}
                  onChange={(e) => setNewLink({ ...newLink, label: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Official URL</label>
                <input
                  className={INPUT_CLASS}
                  placeholder="https://github.com/..."
                  value={newLink.url}
                  onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                />
              </div>
              <button
                type="button"
                onClick={() => void handleAddIdentityLink()}
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Link</span>
              </button>
            </div>

            {identityLinks.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No external identity links configured yet. Add your real GitHub, LinkedIn, Google Product Expert, or Microsoft Student Ambassador URLs.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {identityLinks.map((link, idx) => (
                  <div key={link.id || link.url} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {link.label} <span className="text-xs font-normal text-slate-500">· {link.platform}</span>
                      </p>
                      <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline truncate block">
                        {link.url}
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleLinkField(link, 'isVerified')}
                        className={`px-2 py-1 rounded text-xs font-medium cursor-pointer border ${link.isVerified ? 'border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400' : 'border-slate-200 text-slate-500 dark:border-slate-700'}`}
                      >
                        {link.isVerified ? 'Verified' : 'Unverified'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleLinkField(link, 'includeInSameAs')}
                        className={`px-2 py-1 rounded text-xs font-medium cursor-pointer border ${link.includeInSameAs !== false ? 'border-blue-300 text-blue-700 dark:border-blue-800 dark:text-blue-400' : 'border-slate-200 text-slate-500 dark:border-slate-700'}`}
                      >
                        sameAs
                      </button>
                      <button type="button" onClick={() => void handleMoveLink(idx, -1)} disabled={idx === 0} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer" aria-label="Move up">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => void handleMoveLink(idx, 1)} disabled={idx === identityLinks.length - 1} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer" aria-label="Move down">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => void handleDeleteLink(link)} className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer" aria-label="Delete link">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. PROGRAM SHOWCASE PAGES */}
      {subTab === 'programs' && programDraft && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => selectProgram('googleProductExpert')}
              className={`px-4 py-2 rounded-lg text-sm font-medium border cursor-pointer ${
                activeProgramKey === 'googleProductExpert'
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              /google-product-expert
            </button>
            <button
              type="button"
              onClick={() => selectProgram('microsoftStudentAmbassador')}
              className={`px-4 py-2 rounded-lg text-sm font-medium border cursor-pointer ${
                activeProgramKey === 'microsoftStudentAmbassador'
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              /microsoft-student-ambassador
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Official Program Name</label>
                <input
                  className={INPUT_CLASS}
                  value={programDraft.programName}
                  onChange={(e) => setProgramDraft({ ...programDraft, programName: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Designation</label>
                <input
                  className={INPUT_CLASS}
                  value={programDraft.designation}
                  onChange={(e) => setProgramDraft({ ...programDraft, designation: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLASS}>Headline</label>
              <input
                className={INPUT_CLASS}
                value={programDraft.headline}
                onChange={(e) => setProgramDraft({ ...programDraft, headline: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Summary</label>
              <textarea
                rows={4}
                className={INPUT_CLASS}
                value={programDraft.summary}
                onChange={(e) => setProgramDraft({ ...programDraft, summary: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Non-Employment Disclosure</label>
              <textarea
                rows={2}
                className={INPUT_CLASS}
                value={programDraft.nonEmploymentNote}
                onChange={(e) => setProgramDraft({ ...programDraft, nonEmploymentNote: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Official External Profile URL</label>
                <input
                  className={INPUT_CLASS}
                  placeholder="https://..."
                  value={programDraft.profileUrl}
                  onChange={(e) => setProgramDraft({ ...programDraft, profileUrl: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Badge Image URL / Upload</label>
                <div className="flex gap-2">
                  <input
                    className={INPUT_CLASS}
                    value={programDraft.badgeImageUrl}
                    onChange={(e) => setProgramDraft({ ...programDraft, badgeImageUrl: e.target.value })}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingBadge ? '...' : 'Upload'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleBadgeUpload(e)} />
                  </label>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Areas of Contribution (one per line)</label>
                <textarea
                  rows={4}
                  className={INPUT_CLASS}
                  value={expertiseText}
                  onChange={(e) => setExpertiseText(e.target.value)}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Highlights (one per line)</label>
                <textarea
                  rows={4}
                  className={INPUT_CLASS}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>SEO Title</label>
                <input
                  className={INPUT_CLASS}
                  value={programDraft.seoTitle}
                  onChange={(e) => setProgramDraft({ ...programDraft, seoTitle: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>SEO Description</label>
                <input
                  className={INPUT_CLASS}
                  value={programDraft.seoDescription}
                  onChange={(e) => setProgramDraft({ ...programDraft, seoDescription: e.target.value })}
                />
              </div>
            </div>

            {/* Contributions editor */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-semibold">Documented Contributions ({programDraft.contributions.length})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  className={INPUT_CLASS}
                  placeholder="Contribution title"
                  value={newContrib.title}
                  onChange={(e) => setNewContrib({ ...newContrib, title: e.target.value })}
                />
                <input
                  className={INPUT_CLASS}
                  placeholder="Reference URL (optional)"
                  value={newContrib.url}
                  onChange={(e) => setNewContrib({ ...newContrib, url: e.target.value })}
                />
                <input
                  className={INPUT_CLASS}
                  placeholder="Short description"
                  value={newContrib.description}
                  onChange={(e) => setNewContrib({ ...newContrib, description: e.target.value })}
                />
                <div className="flex gap-2">
                  <input
                    className={INPUT_CLASS}
                    placeholder="Date label (e.g. 2025)"
                    value={newContrib.dateLabel}
                    onChange={(e) => setNewContrib({ ...newContrib, dateLabel: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newContrib.title.trim() || !newContrib.description.trim()) return;
                      setProgramDraft({
                        ...programDraft,
                        contributions: [...programDraft.contributions, { ...newContrib }],
                      });
                      setNewContrib({ title: '', description: '', url: '', dateLabel: '' });
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>
              {programDraft.contributions.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {programDraft.contributions.map((c, idx) => (
                    <div key={`${c.title}-${idx}`} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{c.title}</p>
                        <p className="text-slate-500 truncate">{c.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setProgramDraft({
                            ...programDraft,
                            contributions: programDraft.contributions.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-red-600 p-1 cursor-pointer"
                        aria-label="Remove contribution"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSaveProgram()}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Program Showcase'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. SITEMAP & REDIRECTS */}
      {subTab === 'redirects' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold">URL Redirects &amp; 410 Gone Rules</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                301 redirects are created automatically when you rename the slug of a published project or blog post.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className={LABEL_CLASS}>Old Path</label>
                <input
                  className={`${INPUT_CLASS} font-mono`}
                  placeholder="/old-path"
                  value={newRedirect.fromPath}
                  onChange={(e) => setNewRedirect({ ...newRedirect, fromPath: e.target.value })}
                />
              </div>
              <div className="sm:col-span-4">
                <label className={LABEL_CLASS}>Target Path / URL</label>
                <input
                  className={`${INPUT_CLASS} font-mono`}
                  placeholder="/new-path"
                  disabled={newRedirect.statusCode === 410}
                  value={newRedirect.toPath}
                  onChange={(e) => setNewRedirect({ ...newRedirect, toPath: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Status</label>
                <select
                  className={INPUT_CLASS}
                  value={newRedirect.statusCode}
                  onChange={(e) =>
                    setNewRedirect({ ...newRedirect, statusCode: Number(e.target.value) as 301 | 302 | 410 })
                  }
                >
                  <option value={301}>301 Permanent</option>
                  <option value={302}>302 Temporary</option>
                  <option value={410}>410 Gone</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={() => void handleAddRedirect()}
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Rule</span>
                </button>
              </div>
            </div>

            {redirects.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No redirects configured yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {redirects.map((r) => (
                  <div key={r.id || r.fromPath} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="font-mono min-w-0">
                      <span className="text-slate-900 dark:text-slate-100">{r.fromPath}</span>
                      <span className="mx-2 text-slate-400">→</span>
                      <span className="text-blue-600 dark:text-blue-400">{r.statusCode === 410 ? '410 Gone' : r.toPath}</span>
                      {r.reason && <span className="block font-sans text-slate-500 mt-0.5">{r.reason}</span>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">{r.statusCode}</span>
                      <button
                        type="button"
                        onClick={() => void handleToggleRedirect(r)}
                        className={`px-2 py-1 rounded border cursor-pointer ${r.enabled ? 'border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400' : 'border-slate-200 text-slate-500 dark:border-slate-700'}`}
                      >
                        {r.enabled ? 'Enabled' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRedirect(r)}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        aria-label="Delete redirect"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {audit && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Live Sitemap URLs ({audit.sitemapUrls.length})</h2>
                <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
                  View XML <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono">
                {audit.sitemapUrls.map((u) => (
                  <div key={u} className="px-4 py-2 text-slate-700 dark:text-slate-300 truncate">
                    {u}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
