import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  GraduationCap,
  MapPin,
  Calendar,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp,
  Award,
  FileText,
  BookOpen,
  RefreshCw,
} from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import { SafeImage } from '../ui/SafeImage.tsx';
import { useScrollReveals } from '../../hooks/useGsapAnimations.ts';
import { fetchPublicEducation, trackEducationEvent } from '../../lib/dataService.ts';
import { subscribePortfolioSync } from '../../lib/liveSync.ts';
import type { Certification, EducationItem } from '../../shared/types.ts';
import {
  PUBLIC_EDUCATION_FILTERS,
  computeEducationDurationSpan,
  formatEducationDateRange,
  formatEducationLocation,
  getDisplayEducationLevel,
  getDisplayEducationStatus,
  getEducationFilterKey,
  sortEducationItems,
  type EducationFilterKey,
} from '../../shared/educationHelpers.ts';
import { sanitizeHref } from '../../shared/validation.ts';

interface EducationPageProps {
  education?: EducationItem[];
  certifications?: Certification[];
  onNavigate?: (path: string) => void;
}

function hasExtraAcademicDetails(
  item: EducationItem,
  linkedCerts: Certification[],
  publicDocs: NonNullable<EducationItem['documents']>,
): boolean {
  return Boolean(
    (item.coursework && item.coursework.length > 0) ||
      (item.subjects && item.subjects.length > 0) ||
      (item.achievements && item.achievements.length > 0) ||
      (item.awards && item.awards.length > 0) ||
      (item.activities && item.activities.length > 0) ||
      (item.projects && item.projects.length > 0) ||
      (item.skills && item.skills.length > 0) ||
      (item.highlights && item.highlights.length > 0) ||
      linkedCerts.length > 0 ||
      publicDocs.length > 0,
  );
}

export function EducationPage({
  education = [],
  certifications = [],
  onNavigate,
}: EducationPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<EducationFilterKey>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [liveEducation, setLiveEducation] = useState<EducationItem[] | null>(null);
  const [loading, setLoading] = useState<boolean>(education.length === 0);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const trackedPageViewRef = useRef(false);
  const trackedEntriesRef = useRef<Set<string>>(new Set());

  const refreshEducation = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetchPublicEducation();
      const items = Array.isArray(res.education)
        ? res.education
        : Array.isArray(res.items)
          ? res.items
          : [];
      setLiveEducation(items);
      setFetchError(null);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Unable to refresh education records.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Revalidate directly against /api/education (no-store) on mount & live sync updates
  useEffect(() => {
    void refreshEducation(education.length === 0);
    const unsubscribe = subscribePortfolioSync({
      includeAdminOnly: false,
      onSync: (event) => {
        if (
          event.module === 'education' ||
          event.module === 'all' ||
          event.module === 'system'
        ) {
          void refreshEducation(false);
        }
      },
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshEducation]);

  // Keep local published list deterministic and never display drafts even if passed stale props
  const records = useMemo(() => {
    const source = liveEducation ?? education;
    return sortEducationItems(
      source.filter((item) => !item.status || item.status === 'published'),
    );
  }, [liveEducation, education]);

  // Record a single anonymous page_view on mount (server excludes admin sessions)
  useEffect(() => {
    if (trackedPageViewRef.current) return;
    trackedPageViewRef.current = true;
    const key = 'edu_pv_sent';
    try {
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch {
      // ignore storage errors
    }
    void trackEducationEvent('page_view');
  }, []);

  // Build quick lookup map for published certificates only
  const certMap = useMemo(() => {
    const map = new Map<string, Certification>();
    for (const c of certifications) {
      if (c.id) map.set(c.id, c);
    }
    return map;
  }, [certifications]);

  // Show only filter categories actually represented in published records
  const availableFilters = useMemo(() => {
    const present = new Set<EducationFilterKey>();
    for (const item of records) {
      const k = getEducationFilterKey(item);
      if (k) present.add(k);
    }
    if (present.size <= 1) return [];
    return PUBLIC_EDUCATION_FILTERS.filter((f) => f.key === 'all' || present.has(f.key));
  }, [records]);

  useEffect(() => {
    if (
      activeFilter !== 'all' &&
      !availableFilters.some((f) => f.key === activeFilter)
    ) {
      setActiveFilter('all');
    }
  }, [availableFilters, activeFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((item) => {
      if (activeFilter !== 'all' && getEducationFilterKey(item) !== activeFilter) {
        return false;
      }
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
  }, [records, activeFilter, searchQuery]);

  // Track unique entry_view events once per session for visible entries
  useEffect(() => {
    for (const item of filtered) {
      if (!item.id || trackedEntriesRef.current.has(item.id)) continue;
      trackedEntriesRef.current.add(item.id);
      const sKey = `edu_ev_${item.id}`;
      try {
        if (sessionStorage.getItem(sKey) === '1') continue;
        sessionStorage.setItem(sKey, '1');
      } catch {
        // ignore storage errors
      }
      void trackEducationEvent('entry_view', item.id);
    }
  }, [filtered]);

  useScrollReveals(containerRef, [filtered.length, loading]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const nextVal = !prev[id];
      void trackEducationEvent('expand_toggle', id);
      return { ...prev, [id]: nextVal };
    });
  };

  const showControls = records.length > 1 || availableFilters.length > 0;

  return (
    <div ref={containerRef} className="max-w-5xl mx-auto px-6 py-14 space-y-10 page-enter">
      <div>
        {onNavigate && (
          <Breadcrumbs
            items={[{ label: 'Home', href: '/' }, { label: 'Education' }]}
            onNavigate={onNavigate}
          />
        )}
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Academic Background
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Education
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Verified academic qualifications, institutions, coursework, and associated credentials.
          </p>
        </div>
      </div>

      {showControls && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {availableFilters.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg w-fit border border-slate-200 dark:border-slate-800"
              role="group"
              aria-label="Filter by education level"
            >
              {availableFilters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setActiveFilter(f.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === f.key
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <label className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search institution, degree, or field..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </label>
        </div>
      )}

      {fetchError && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-800 dark:text-amber-200">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => void refreshEducation(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-amber-300 dark:border-amber-700 text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {loading && records.length === 0 ? (
        <div className="space-y-6" aria-label="Loading education records">
          <div className="h-44 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <GraduationCap className="w-8 h-8 mx-auto text-slate-400" strokeWidth={1.5} />
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {records.length === 0
              ? 'No education records published yet.'
              : 'No education records match your current search or filter.'}
          </p>
          {(searchQuery || activeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div
          data-reveal-stagger
          className="relative pl-6 sm:pl-8 border-l-2 border-slate-200 dark:border-slate-800 space-y-8"
        >
          {filtered.map((item, idx) => {
            const entryKey = item.id || `edu-${idx}`;
            const logoUrl = sanitizeHref(item.institutionLogo);
            const websiteUrl = sanitizeHref(item.institutionWebsite);
            const dateRange = formatEducationDateRange(item);
            const durationSpan = computeEducationDurationSpan(item);
            const locationLabel = formatEducationLocation(item);
            const levelLabel = getDisplayEducationLevel(item);
            const statusLabel = getDisplayEducationStatus(item);
            const isStudying = Boolean(
              item.isCurrentlyStudying || item.educationStatus === 'Currently Studying',
            );

            // Linked published certificates resolved from existing Certificate Management
            const linkedCerts = (item.linkedCertificateIds || [])
              .map((cid) => certMap.get(cid))
              .filter((c): c is Certification => Boolean(c));

            // Defense-in-depth: only display explicitly published documents
            const publicDocs = (item.documents || []).filter((d) => d.isPublic === true);
            const canExpand = hasExtraAcademicDetails(item, linkedCerts, publicDocs);
            // Expand automatically if it's the only entry so visitors immediately see rich details
            const isExpanded =
              expandedIds[entryKey] !== undefined
                ? expandedIds[entryKey]
                : filtered.length === 1;

            return (
              <article
                key={entryKey}
                data-reveal-item
                className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5"
              >
                <span
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 rounded-full border-2 border-slate-50 dark:border-slate-950 absolute -left-[33px] sm:-left-[41px] top-8 ${
                    isStudying ? 'bg-blue-600 dark:bg-blue-400' : 'bg-emerald-500'
                  }`}
                />

                {/* Top Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {logoUrl ? (
                      <SafeImage
                        src={logoUrl}
                        alt={item.institutionName}
                        containerClassName="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shrink-0"
                        className="w-full h-full object-contain p-1.5"
                        fallbackLabel={item.institutionName}
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                        <GraduationCap className="w-6 h-6" strokeWidth={1.6} />
                      </div>
                    )}

                    <div className="space-y-1.5 min-w-0">
                      <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {item.degree}
                      </h2>

                      {(item.qualificationTitle || item.fieldOfStudy || item.specialization) && (
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {[item.qualificationTitle, item.fieldOfStudy, item.specialization]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}

                      <div className="text-sm font-medium text-slate-800 dark:text-slate-200 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {websiteUrl ? (
                          <a
                            href={websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (item.id) void trackEducationEvent('website_click', item.id);
                            }}
                            className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                          >
                            <span>{item.institutionName}</span>
                            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                          </a>
                        ) : (
                          <span>{item.institutionName}</span>
                        )}
                        {item.institutionType && (
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            · {item.institutionType}
                          </span>
                        )}
                      </div>

                      {item.department && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.department}
                        </p>
                      )}

                      {/* Status & Level Metadata Line */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {levelLabel && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                            <BookOpen className="w-3 h-3 shrink-0" />
                            <span>{levelLabel}</span>
                          </span>
                        )}
                        {statusLabel && (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border ${
                              isStudying
                                ? 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70'
                            }`}
                          >
                            {isStudying && (
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                            )}
                            <span>{statusLabel}</span>
                          </span>
                        )}
                      </div>

                      {locationLabel && (
                        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span>{locationLabel}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {(dateRange || durationSpan) && (
                    <div className="sm:text-right shrink-0 space-y-0.5">
                      {dateRange && (
                        <p className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          <Calendar className="w-3.5 h-3.5 shrink-0 sm:hidden text-slate-400" />
                          <span>{dateRange}</span>
                        </p>
                      )}
                      {durationSpan && (
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          Duration: {durationSpan}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Optional Description */}
                {item.description && (
                  <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                )}

                {/* Expandable Details Section (Only renders populated blocks) */}
                {canExpand && (
                  <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(entryKey)}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide academic details' : 'View academic details'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                        {item.coursework && item.coursework.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Relevant Coursework
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.coursework.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.subjects && item.subjects.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Subjects
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.subjects.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.achievements && item.achievements.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Achievements
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.achievements.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.awards && item.awards.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Awards &amp; Honors
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.awards.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.activities && item.activities.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Activities &amp; Societies
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.activities.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.projects && item.projects.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Academic Projects
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.projects.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.highlights && item.highlights.length > 0 && (
                          <div className="space-y-1.5 md:col-span-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Highlights
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                              {item.highlights.map((val, i) => (
                                <li key={i}>{val}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {item.skills && item.skills.length > 0 && (
                          <div className="md:col-span-2 space-y-1">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Skills Developed
                            </p>
                            <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
                              {item.skills.join(' · ')}
                            </p>
                          </div>
                        )}

                        {/* Linked Published Certificates */}
                        {linkedCerts.length > 0 && (
                          <div className="md:col-span-2 space-y-2.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                              <span>Associated Certificates</span>
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {linkedCerts.map((cert) => {
                                const certHref =
                                  sanitizeHref(cert.credentialUrl) || sanitizeHref(cert.mediaUrl);
                                return (
                                  <div
                                    key={cert.id}
                                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3.5 flex items-center justify-between gap-3"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                        {cert.title}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                        {cert.issuer} · {cert.issueDate}
                                      </p>
                                    </div>
                                    {certHref ? (
                                      <a
                                        href={certHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => {
                                          if (item.id)
                                            void trackEducationEvent('certificate_click', item.id);
                                        }}
                                        className="text-xs font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline shrink-0"
                                      >
                                        <span>View</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    ) : onNavigate ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (item.id)
                                            void trackEducationEvent('certificate_click', item.id);
                                          onNavigate('/certificates');
                                        }}
                                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                                      >
                                        Details
                                      </button>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Explicitly Published Academic Documents Only */}
                        {publicDocs.length > 0 && (
                          <div className="md:col-span-2 space-y-2.5">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Published Documents</span>
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {publicDocs.map((doc) => {
                                const docHref = sanitizeHref(doc.url);
                                const verifyHref = sanitizeHref(doc.verificationUrl);
                                return (
                                  <div
                                    key={doc.id}
                                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3.5 flex items-center justify-between gap-3"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                        {doc.title}
                                      </p>
                                      {doc.issueDate && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                          Issued {doc.issueDate}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2.5 shrink-0 text-xs font-medium">
                                      {docHref && (
                                        <a
                                          href={docHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
                                        >
                                          <span>Open</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                      {verifyHref && (
                                        <a
                                          href={verifyHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-slate-600 dark:text-slate-300 hover:underline"
                                        >
                                          Verify
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Subtle internal links */}
      {onNavigate && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm">
          <button
            type="button"
            onClick={() => onNavigate('/certificates')}
            className="text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            Explore all certificates →
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/about')}
            className="text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            Back to About →
          </button>
        </div>
      )}
    </div>
  );
}
