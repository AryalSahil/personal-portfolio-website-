import { useState, useMemo, useEffect } from 'react';
import { ExternalLink, Github, X, FileText, Search } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { MarkdownText } from './MarkdownText.tsx';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import type {
  Experience,
  Project,
  Certification,
  CommunityActivity,
} from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';

export function ExperiencePage({
  experiences,
  onNavigate,
}: {
  experiences: Experience[];
  onNavigate?: (path: string) => void;
}) {
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const filtered =
    roleFilter === 'all' ? experiences : experiences.filter((e) => e.roleType === roleFilter);

  return (
    <div className="max-w-5xl mx-auto px-6 py-14 space-y-10 page-enter">
      <div>
        {onNavigate && (
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Experience' }]} onNavigate={onNavigate} />
        )}
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Timeline &amp; Verified Roles
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Experience &amp; Roles
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Verified student ambassador appointments, product expert contributions, leadership, and technology community roles.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg w-fit border border-slate-200 dark:border-slate-800">
        {['all', 'ambassador', 'community', 'volunteer', 'engineering', 'education'].map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => setRoleFilter(role)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              roleFilter === role
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {role === 'all' ? 'All Roles' : role}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No experience records match the selected filter.
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8 border-l-2 border-slate-200 dark:border-slate-800 space-y-8">
          {filtered.map((exp) => {
            const verifyUrl = sanitizeHref(exp.verificationUrl);
            const logoUrl = sanitizeHref(exp.logoUrl);
            const responsibilities = exp.responsibilities || [];
            const skills = exp.skills || [];
            return (
              <article
                key={exp.id}
                className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4"
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full border-2 border-slate-50 dark:border-slate-950 absolute -left-[33px] sm:-left-[41px] top-8 ${
                    exp.isCurrent ? 'bg-emerald-500' : 'bg-blue-600 dark:bg-blue-400'
                  }`}
                />
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {logoUrl && (
                      <SafeImage
                        src={logoUrl}
                        alt={exp.organization}
                        containerClassName="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0"
                        className="w-full h-full object-contain p-1"
                        fallbackLabel={exp.organization}
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-medium text-blue-600 dark:text-blue-400 capitalize">
                        {exp.roleType}
                        {exp.isCurrent ? ' · Active' : ''}
                      </p>
                      <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{exp.title}</h2>
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{exp.organization}</p>
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 sm:text-right shrink-0 space-y-0.5">
                    <p>
                      {exp.isCurrent
                        ? `${exp.startDate || 'Current'} — Present`
                        : `${exp.startDate} — ${exp.endDate}`}
                    </p>
                    {exp.location && <p className="font-sans">{exp.location}</p>}
                  </div>
                </div>

                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {exp.description}
                </p>

                {responsibilities.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Responsibilities</p>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {responsibilities.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {exp.highlights.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Highlights</p>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {exp.highlights.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {skills.length > 0 && (
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
                    {skills.join(' · ')}
                  </p>
                )}

                {verifyUrl && (
                  <div className="pt-2">
                    <a
                      href={verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>Verify role</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProjectsPage({
  projects,
  onNavigate,
}: {
  projects: Project[];
  onNavigate?: (path: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [activeProject, setActiveProject] = useState<Project | null>(null);

  const openProject = (project: Project) => {
    if (onNavigate && project.slug) {
      onNavigate(`/projects/${project.slug}`);
      return;
    }
    setActiveProject(project);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveProject(null);
    };
    if (activeProject) {
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, [activeProject]);

  const categories = useMemo(
    () => Array.from(new Set(projects.map((p) => p.category))).sort(),
    [projects],
  );

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const catMatch = category === 'all' || p.category === category;
      const q = search.trim().toLowerCase();
      const searchMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q));
      return catMatch && searchMatch;
    });
  }, [projects, search, category]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-16 space-y-10">
      <div className="space-y-3 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Projects
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Dynamic software projects managed from the admin dashboard with full stack breakdowns and source links.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or stack..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          No published projects match your filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((project) => {
            const gh = sanitizeHref(project.githubUrl);
            const live = sanitizeHref(project.liveUrl);
            return (
              <article
                key={project.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => openProject(project)}
                  className="text-left block w-full cursor-pointer group"
                >
                  <SafeImage
                    src={project.coverImageUrl}
                    alt={project.title}
                    containerClassName="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    fallbackLabel={project.title}
                  />
                </button>
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {project.category}
                      {project.isFeatured ? ' · Featured' : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => openProject(project)}
                      className="text-left text-lg font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      {project.title}
                    </button>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {project.summary}
                    </p>
                    {project.techStack.length > 0 && (
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
                        {project.techStack.join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => openProject(project)}
                      className="text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    >
                      Case study
                    </button>
                    {gh && (
                      <a href={gh} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100">
                        <Github className="w-3.5 h-3.5" />
                        <span>GitHub</span>
                      </a>
                    )}
                    {live && (
                      <a href={live} target={live.startsWith('/') ? undefined : '_blank'} rel={live.startsWith('/') ? undefined : 'noopener noreferrer'} className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Live Demo</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Project Lightbox Detail Modal */}
      {activeProject && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveProject(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">{activeProject.category}</p>
                <h2 id="project-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {activeProject.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveProject(null)}
                aria-label="Close project details"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <SafeImage
                src={activeProject.coverImageUrl}
                alt={activeProject.title}
                containerClassName="aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800"
                className="w-full h-full object-cover"
                fallbackLabel={activeProject.title}
              />

              <MarkdownText content={activeProject.description} />

              {activeProject.techStack.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Technology Stack</p>
                  <p className="text-sm font-mono text-slate-600 dark:text-slate-400">
                    {activeProject.techStack.join(' · ')}
                  </p>
                </div>
              )}

              {activeProject.galleryUrls.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeProject.galleryUrls.map((url, idx) => (
                    <SafeImage
                      key={idx}
                      src={url}
                      alt={`${activeProject.title} screenshot ${idx + 1}`}
                      containerClassName="aspect-[4/3] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800"
                    />
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                {sanitizeHref(activeProject.githubUrl) && (
                  <a
                    href={sanitizeHref(activeProject.githubUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Github className="w-4 h-4" />
                    <span>GitHub Repository</span>
                  </a>
                )}
                {sanitizeHref(activeProject.liveUrl) && (
                  <a
                    href={sanitizeHref(activeProject.liveUrl)}
                    target={activeProject.liveUrl.startsWith('/') ? undefined : '_blank'}
                    rel={activeProject.liveUrl.startsWith('/') ? undefined : 'noopener noreferrer'}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Live Demo</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CertificationsPage({
  certifications,
  onNavigate,
}: {
  certifications: Certification[];
  onNavigate?: (path: string) => void;
}) {
  const [previewCert, setPreviewCert] = useState<Certification | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const categories = useMemo(
    () => Array.from(new Set(certifications.map((c) => c.category || 'General'))).sort(),
    [certifications],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certifications.filter((c) => {
      const cat = c.category || 'General';
      const catOk = catFilter === 'all' || cat === catFilter;
      const qOk =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.issuer.toLowerCase().includes(q) ||
        (c.credentialId || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [certifications, search, catFilter]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-10 page-enter">
      <div>
        {onNavigate && (
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Certificates' }]} onNavigate={onNavigate} />
        )}
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Verified Credentials
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Certificates &amp; Credentials
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Verified credentials, certificates, and course completions with direct verification links and document previews.
          </p>
        </div>
      </div>

      {certifications.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  catFilter === cat
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <label className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, issuer, or ID..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </label>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-2">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            {certifications.length === 0 ? 'No certificates published yet' : 'No matching certificates found'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Only verified credentials are listed here. Add certificates with verification URLs or PDF copies from the admin dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((cert) => {
            const verifyUrl = sanitizeHref(cert.credentialUrl);
            const mediaUrl = sanitizeHref(cert.mediaUrl);
            return (
              <article
                key={cert.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                {cert.mediaType === 'pdf' ? (
                  <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                    <FileText className="w-8 h-8" strokeWidth={1.5} />
                    <span className="text-xs font-medium">PDF Certificate</span>
                  </div>
                ) : (
                  <SafeImage
                    src={mediaUrl}
                    alt={cert.title}
                    containerClassName="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800"
                    fallbackLabel={cert.issuer}
                  />
                )}
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {cert.category ? `${cert.category} · ` : ''}
                      {cert.issuer} · {cert.issueDate}
                    </p>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{cert.title}</h2>
                    {cert.credentialId && (
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        ID: {cert.credentialId}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium">
                    {mediaUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewCert(cert)}
                        className="text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        Preview
                      </button>
                    )}
                    {verifyUrl && (
                      <a href={verifyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                        <span>Verify credential</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewCert && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{previewCert.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{previewCert.issuer} · {previewCert.issueDate}</p>
              </div>
              <button type="button" onClick={() => setPreviewCert(null)} className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewCert.mediaType === 'pdf' ? (
              <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
                <FileText className="w-10 h-10 mx-auto text-slate-400" />
                <a
                  href={sanitizeHref(previewCert.mediaUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white"
                >
                  <span>Open PDF Certificate</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ) : (
              <SafeImage
                src={previewCert.mediaUrl}
                alt={previewCert.title}
                containerClassName="w-full max-h-[70vh] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800"
                className="w-full h-full object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function CommunityPage({ activities }: { activities: CommunityActivity[] }) {
  return (
    <div className="max-w-6xl mx-auto px-6 py-16 space-y-10">
      <div className="space-y-3 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Community &amp; Leadership
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Technology programmes, ambassador activities, peer learning initiatives, and community volunteering.
        </p>
      </div>

      {activities.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          No community activities published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activities.map((item) => {
            const url = sanitizeHref(item.externalUrl);
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                {item.coverImageUrl && (
                  <SafeImage
                    src={item.coverImageUrl}
                    alt={item.title}
                    containerClassName="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-800"
                  />
                )}
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.program}
                      {item.activityDate ? ` · ${item.activityDate}` : ''}
                      {item.location ? ` · ${item.location}` : ''}
                    </p>
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{item.title}</h2>
                    {item.role && (
                      <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{item.role}</p>
                    )}
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.summary}
                    </p>
                    {item.impactNote && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {item.impactNote}
                      </p>
                    )}
                  </div>
                  {url && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>Learn more</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
