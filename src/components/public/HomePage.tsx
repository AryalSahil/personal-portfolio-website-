import { useRef } from 'react';
import { ArrowUpRight, ArrowRight, Github, Linkedin, Mail, Globe, Download } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { SocialLinksStrip } from '../ui/SocialIcons.tsx';
import { useHeroTimeline, useScrollReveals } from '../../hooks/useGsapAnimations.ts';
import type { PublicPortfolioData } from '../../lib/dataService.ts';
import { getDisplayEmploymentType, sanitizeHref } from '../../shared/validation.ts';

interface HomePageProps {
  data: PublicPortfolioData;
  onNavigate: (path: string) => void;
}

export function HomePage({ data, onNavigate }: HomePageProps) {
  const { profile, experiences, education = [], projects, blogPosts, settings, branding, socialLinks = [] } = data;
  const primaryEducation = education[0];
  const pageRef = useRef<HTMLDivElement>(null);
  const featuredProjects = projects.filter((p) => p.isFeatured).slice(0, 3);
  const featuredExperiences = experiences.filter((e) => e.isFeatured).slice(0, 3);
  const featuredPosts = blogPosts.filter((b) => b.isFeatured).slice(0, 2);

  useHeroTimeline(pageRef);
  useScrollReveals(pageRef, [featuredProjects.length, featuredExperiences.length, featuredPosts.length]);

  const github = sanitizeHref(profile.socialLinks?.github);
  const linkedin = sanitizeHref(profile.socialLinks?.linkedin);
  const website = sanitizeHref(profile.socialLinks?.website);
  const resumeHref = sanitizeHref(profile.resumeUrl);
  const email = profile.socialLinks?.email || settings.contactEmail;
  const heroImageSrc = branding?.heroImageUrl || profile.heroImageUrl;
  const heroObjectPosition = branding?.heroImagePosition || 'center center';
  const hasHeroSocials = socialLinks.some((s) => s.enabled && s.showInHero && sanitizeHref(s.url));

  return (
    <div ref={pageRef} className="space-y-24 pb-24">
      {/* Split-Screen Editorial Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-12 md:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div data-hero-reveal className="flex items-center gap-4">
                <SafeImage
                  src={profile.avatarUrl}
                  alt={`Portrait of ${profile.fullName}`}
                  loading="eager"
                  containerClassName="w-16 h-16 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0"
                  className="w-full h-full object-cover"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{profile.fullName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{profile.location}</p>
                </div>
              </div>

              <h1 data-hero-reveal className="text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-tight leading-[1.08] text-slate-900 dark:text-slate-50 max-w-2xl">
                {profile.tagline}
              </h1>

              <p data-hero-reveal className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                {profile.shortBio}
              </p>

              {/* Current roles as clean unboxed typographic metadata */}
              {profile.currentRoles.length > 0 && (
                <div data-hero-reveal className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                  {profile.currentRoles.map((role, idx) => (
                    <span key={role} className="inline-flex items-center gap-3">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{role}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div data-hero-reveal className="space-y-6 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/projects')}
                  className="px-5 py-2.5 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-500 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>View Projects</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="px-5 py-2.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
                >
                  Contact
                </button>
                {resumeHref && (
                  <a
                    href={resumeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Resume</span>
                  </a>
                )}
              </div>

              {hasHeroSocials ? (
                <SocialLinksStrip links={socialLinks} placement="hero" variant="icons" />
              ) : (
                <div className="flex flex-wrap items-center gap-5 text-sm text-slate-500 dark:text-slate-400">
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Email</span>
                    </a>
                  )}
                  {github && (
                    <a
                      href={github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                    >
                      <Github className="w-4 h-4" />
                      <span>GitHub</span>
                    </a>
                  )}
                  {linkedin && (
                    <a
                      href={linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                    >
                      <Linkedin className="w-4 h-4" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                  {website && (
                    <a
                      href={website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                    >
                      <Globe className="w-4 h-4" />
                      <span>Website</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div data-hero-media className="lg:col-span-5">
            <SafeImage
              src={heroImageSrc}
              alt={`${profile.fullName} featured hero visual`}
              loading="eager"
              containerClassName="w-full h-72 sm:h-96 lg:h-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
              className="w-full h-full object-cover"
              style={{ objectPosition: heroObjectPosition }}
              fallbackLabel={profile.fullName}
            />
          </div>
        </div>

        {/* Full-width factual highlight strip below hero split */}
        <div data-reveal className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <button
            type="button"
            onClick={() => onNavigate('/education')}
            className="text-left group cursor-pointer"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              Education →
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {primaryEducation?.degree || profile.educationDegree}
            </p>
          </button>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Institution</p>
            <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
              {primaryEducation?.institutionName || profile.educationInstitution}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {primaryEducation?.isCurrentlyStudying === false ? 'Completed' : 'Expected Graduation'}
            </p>
            <p className="mt-1 text-sm font-medium font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {primaryEducation
                ? primaryEducation.isCurrentlyStudying
                  ? primaryEducation.expectedGraduationYear || profile.expectedGraduation || '2029'
                  : primaryEducation.endYear || '—'
                : profile.expectedGraduation || '2029'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Location</p>
            <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
              {primaryEducation?.location || profile.location}
            </p>
          </div>
        </div>
      </section>

      {/* Featured Projects */}
      <section data-reveal className="max-w-6xl mx-auto px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Selected Projects
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Software systems and applications built with clean architecture and real persistence.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/projects')}
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>All projects</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {featuredProjects.length === 0 ? (
          <div className="py-12 text-sm text-slate-500 dark:text-slate-400">
            Featured projects will appear here once published from the admin dashboard.
          </div>
        ) : (
          <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProjects.map((project, idx) => (
              <article
                key={project.id}
                data-reveal-item
                onClick={() => onNavigate(`/projects/${project.slug}`)}
                className={`group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5 dark:hover:shadow-black/30 transition-all duration-200 flex flex-col ${
                  featuredProjects.length === 1 && idx === 0 ? 'md:col-span-2 lg:col-span-3 lg:grid lg:grid-cols-12' : ''
                }`}
              >
                <div className={featuredProjects.length === 1 && idx === 0 ? 'lg:col-span-7' : ''}>
                  <SafeImage
                    src={project.coverImageUrl}
                    alt={project.title}
                    containerClassName={`w-full overflow-hidden bg-slate-100 dark:bg-slate-800 ${
                      featuredProjects.length === 1 && idx === 0 ? 'aspect-[16/10] lg:h-full' : 'aspect-[4/3]'
                    }`}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    fallbackLabel={project.title}
                  />
                </div>
                <div
                  className={`p-6 flex flex-col justify-between gap-4 flex-1 ${
                    featuredProjects.length === 1 && idx === 0 ? 'lg:col-span-5 lg:p-8' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {project.category} · {project.techStack.slice(0, 3).join(' / ')}
                    </p>
                    <h3 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {project.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {project.summary}
                    </p>
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 inline-flex items-center gap-1 pt-2">
                    <span>View case study</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Featured Roles & Community Recognition */}
      <section data-reveal className="max-w-6xl mx-auto px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Verified Roles &amp; Community
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Active ambassador and product expert contributions supporting learners and developers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/experience')}
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View experience</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
          {featuredExperiences.map((exp) => {
            const metaParts = [
              getDisplayEmploymentType(exp),
              exp.workplaceType || '',
              exp.location || '',
            ].filter(Boolean);
            return (
              <div key={exp.id} className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-4 space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{exp.organization}</p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {exp.isCurrent ? `${exp.startDate || 'Current'} — Present` : `${exp.startDate} — ${exp.endDate}`}
                  </p>
                  {metaParts.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{metaParts.join(' · ')}</p>
                  )}
                </div>
                <div className="md:col-span-8 space-y-2">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{exp.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                    {exp.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Writing */}
      {settings.showBlog && featuredPosts.length > 0 && (
        <section data-reveal className="max-w-6xl mx-auto px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                Recent Writing
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Technical notes on software design, web architecture, and developer communities.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/blog')}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All articles</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {featuredPosts.map((post) => (
              <article
                key={post.id}
                data-reveal-item
                onClick={() => onNavigate(`/blog/${post.slug}`)}
                className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col"
              >
                {post.coverImageUrl && (
                  <SafeImage
                    src={post.coverImageUrl}
                    alt={post.title}
                    containerClassName="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    fallbackLabel={post.categoryName}
                  />
                )}
                <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {post.categoryName} · {post.publishedAt || 'Draft'} · {post.readTimeMinutes} min read
                    </p>
                    <h3 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {post.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
