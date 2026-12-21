import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Github,
  Link2,
  X,
  Eye,
  ArrowUpRight,
} from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { MarkdownText, extractMarkdownHeadings } from './MarkdownText.tsx';
import { ReadingProgressBar, TableOfContents } from './ReadingTools.tsx';
import { useDocumentSeo } from '../../hooks/useDocumentSeo.ts';
import { sanitizeHref } from '../../shared/validation.ts';
import { fetchPreviewRecord, trackAndGetPublicView } from '../../lib/dataService.ts';
import type { Project } from '../../shared/types.ts';

interface ProjectDetailPageProps {
  slug: string;
  projects: Project[];
  brandName: string;
  previewToken?: string | null;
  onNavigate: (path: string) => void;
}

export function ProjectDetailPage({
  slug,
  projects,
  brandName,
  previewToken,
  onNavigate,
}: ProjectDetailPageProps) {
  const publishedMatch = projects.find((p) => p.slug === slug);
  const [previewProject, setPreviewProject] = useState<Project | null>(null);
  const [previewLoading, setPreviewLoading] = useState(Boolean(previewToken));
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [views, setViews] = useState<number>(0);

  useEffect(() => {
    if (!previewToken) {
      setPreviewProject(null);
      setPreviewLoading(false);
      setPreviewError(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    fetchPreviewRecord<Project>('projects', slug, previewToken)
      .then((item) => {
        if (!cancelled) setPreviewProject(item);
      })
      .catch((err) => {
        if (!cancelled) setPreviewError(err instanceof Error ? err.message : 'Preview unavailable.');
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, previewToken]);

  useEffect(() => {
    if (previewToken || !publishedMatch) {
      setViews(0);
      return;
    }
    let cancelled = false;
    void trackAndGetPublicView('projects', publishedMatch.slug).then((count) => {
      if (!cancelled) setViews(count);
    });
    return () => {
      cancelled = true;
    };
  }, [previewToken, publishedMatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    if (lightboxUrl) {
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, [lightboxUrl]);

  const project = previewToken ? previewProject ?? publishedMatch : publishedMatch;
  const isDraftPreview = Boolean(previewToken && previewProject);

  const headings = useMemo(
    () => (project ? extractMarkdownHeadings(project.description) : []),
    [project],
  );

  const relatedProjects = useMemo(() => {
    if (!project) return [];
    const stackSet = new Set(project.techStack.map((t) => t.toLowerCase()));
    return projects
      .filter((p) => p.slug !== project.slug)
      .map((p) => {
        let score = p.category === project.category ? 2 : 0;
        for (const tech of p.techStack) {
          if (stackSet.has(tech.toLowerCase())) score += 1;
        }
        return { project: p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.project);
  }, [project, projects]);

  useDocumentSeo({
    title: project ? `${project.title} — ${brandName}` : `Project not found — ${brandName}`,
    description: project ? project.summary : 'Requested project case study could not be found.',
    ogImage: project?.coverImageUrl || '',
    canonicalPath: project ? `/projects/${project.slug}` : '/projects',
  });

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/projects/${encodeURIComponent(slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  if (previewLoading) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-3">
        <div className="w-7 h-7 mx-auto rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-600 animate-spin" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading project preview...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Project not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {previewError || 'This project may have been unpublished or moved.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/projects')}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 cursor-pointer"
        >
          Browse all projects
        </button>
      </div>
    );
  }

  const gh = sanitizeHref(project.githubUrl);
  const live = sanitizeHref(project.liveUrl);
  const currentIdx = projects.findIndex((p) => p.slug === project.slug);
  const prevProject = currentIdx > 0 ? projects[currentIdx - 1] : null;
  const nextProject = currentIdx >= 0 && currentIdx < projects.length - 1 ? projects[currentIdx + 1] : null;

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 md:py-16 space-y-12 page-enter">
      <ReadingProgressBar />
      {isDraftPreview && (
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200">
          <span className="inline-flex items-center gap-2 font-medium">
            <Eye className="w-4 h-4" />
            <span>Private preview — Status: {project.status}</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="text-xs font-semibold underline underline-offset-2 cursor-pointer"
          >
            Back to Admin
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/projects')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All projects</span>
        </button>

        {!isDraftPreview && (
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link copied' : 'Copy share link'}</span>
          </button>
        )}
      </div>

      {/* Header */}
      <header className="space-y-6">
        <div className="space-y-3 max-w-3xl">
          <p className="text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400 tabular-nums">
            {project.category}
            {project.isFeatured ? ' · Featured Case Study' : ''}
            {!isDraftPreview && views > 0 ? ` · ${views.toLocaleString()} view${views === 1 ? '' : 's'}` : ''}
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-slate-900 dark:text-slate-50">
            {project.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {project.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {live && (
            <a
              href={live}
              target={live.startsWith('/') ? undefined : '_blank'}
              rel={live.startsWith('/') ? undefined : 'noopener noreferrer'}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open Live Demo</span>
            </a>
          )}
          {gh && (
            <a
              href={gh}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              <Github className="w-4 h-4" />
              <span>View Source Code</span>
            </a>
          )}
        </div>
      </header>

      {/* Hero Cover */}
      {project.coverImageUrl && (
        <button
          type="button"
          onClick={() => setLightboxUrl(project.coverImageUrl)}
          className="block w-full text-left cursor-zoom-in group"
        >
          <SafeImage
            src={project.coverImageUrl}
            alt={project.title}
            loading="eager"
            containerClassName="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
            className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-300"
            fallbackLabel={project.title}
          />
        </button>
      )}

      {/* Main Content + Metadata Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pt-2">
        <article className="lg:col-span-8 min-w-0">
          <MarkdownText content={project.description} />
        </article>

        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Category</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{project.category}</p>
            </div>

            {project.techStack.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Technology Stack</p>
                <div className="flex flex-wrap gap-2">
                  {project.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="px-2.5 py-1 text-xs font-mono rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Project URL</p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400 break-all">
                /projects/{project.slug}
              </p>
            </div>
          </div>

          <TableOfContents headings={headings} />
        </aside>
      </div>

      {/* Screenshots Gallery */}
      {project.galleryUrls.length > 0 && (
        <section className="space-y-5 pt-6 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Screenshots &amp; Gallery
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {project.galleryUrls.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setLightboxUrl(url)}
                className="block w-full cursor-zoom-in group"
              >
                <SafeImage
                  src={url}
                  alt={`${project.title} screenshot ${idx + 1}`}
                  containerClassName="aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Prev / Next Project Navigation */}
      {!isDraftPreview && (prevProject || nextProject) && (
        <nav
          aria-label="More projects"
          className="pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div>
            {prevProject && (
              <button
                type="button"
                onClick={() => onNavigate(`/projects/${prevProject.slug}`)}
                className="w-full text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition-colors group cursor-pointer"
              >
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous project</span>
                </span>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {prevProject.title}
                </p>
              </button>
            )}
          </div>
          <div>
            {nextProject && (
              <button
                type="button"
                onClick={() => onNavigate(`/projects/${nextProject.slug}`)}
                className="w-full text-right p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition-colors group cursor-pointer"
              >
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>Next project</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {nextProject.title}
                </p>
              </button>
            )}
          </div>
        </nav>
      )}

      {/* Related Projects */}
      {!isDraftPreview && relatedProjects.length > 0 && (
        <section className="space-y-5 pt-8 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Related Projects
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {relatedProjects.map((rel) => (
              <button
                key={rel.slug}
                type="button"
                onClick={() => onNavigate(`/projects/${rel.slug}`)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-3 group cursor-pointer"
              >
                <div className="space-y-1.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{rel.category}</p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {rel.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{rel.summary}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                  <span>View case study</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-lg bg-slate-900/80 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt={project.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
