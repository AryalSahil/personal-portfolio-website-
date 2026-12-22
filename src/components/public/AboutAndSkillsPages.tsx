import { useRef, useState } from 'react';
import { GraduationCap, MapPin, Compass, Download, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { SocialLinksStrip } from '../ui/SocialIcons.tsx';
import { useScrollReveals } from '../../hooks/useGsapAnimations.ts';
import type {
  BrandingSettings,
  EducationItem,
  IdentityProfileLink,
  Profile,
  Skill,
  SkillCategory,
  SocialLinkItem,
} from '../../shared/types.ts';
import {
  formatEducationDateRange,
  getDisplayEducationStatus,
} from '../../shared/educationHelpers.ts';
import { sanitizeHref } from '../../shared/validation.ts';

export function AboutPage({
  profile,
  education = [],
  identityLinks = [],
  branding,
  socialLinks = [],
  onNavigate,
}: {
  profile: Profile;
  education?: EducationItem[];
  identityLinks?: IdentityProfileLink[];
  branding?: BrandingSettings;
  socialLinks?: SocialLinkItem[];
  onNavigate?: (path: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  useScrollReveals(containerRef, [identityLinks.length, education.length]);
  const resumeHref = sanitizeHref(profile.resumeUrl);
  const paragraphs = profile.aboutIntro.split(/\n\n+/).filter(Boolean);
  const publicIdentityLinks = identityLinks.filter((l) => Boolean(sanitizeHref(l.url)));
  const aboutImgSrc = branding?.aboutImageUrl || profile.avatarUrl;
  const aboutImgPos = branding?.aboutImagePosition || 'center center';
  const signatureUrl = sanitizeHref(branding?.signatureImageUrl);

  return (
    <div ref={containerRef} className="max-w-6xl mx-auto px-6 py-16 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-4 space-y-6">
          <SafeImage
            src={aboutImgSrc}
            alt={`Portrait of ${profile.fullName}`}
            loading="eager"
            containerClassName="aspect-square w-full max-w-xs rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
            className="w-full h-full object-cover"
            style={{ objectPosition: aboutImgPos }}
            fallbackLabel={profile.fullName}
          />
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
              <span>{profile.location}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <GraduationCap className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
              <span>
                {profile.educationDegree}, {profile.educationInstitution}
              </span>
            </div>
          </div>
          {resumeHref && (
            <a
              href={resumeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Resume</span>
            </a>
          )}
          {socialLinks.length > 0 && (
            <SocialLinksStrip links={socialLinks} placement="about" variant="icons" />
          )}
          {signatureUrl && (
            <div className="pt-2">
              <img
                src={signatureUrl}
                alt={`${profile.fullName} signature`}
                className="max-h-14 w-auto object-contain opacity-90 dark:invert"
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-10">
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              About {profile.fullName}
            </h1>
            <div className="space-y-4 text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
              {paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </div>

          {/* Education Block */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Education</h2>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/education')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  View full education →
                </button>
              )}
            </div>
            {education.length > 0 ? (
              <div className="space-y-3">
                {education.map((edu) => (
                  <div
                    key={edu.id || `${edu.degree}-${edu.institutionName}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {sanitizeHref(edu.institutionLogo) ? (
                        <SafeImage
                          src={edu.institutionLogo}
                          alt={edu.institutionName}
                          containerClassName="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shrink-0 overflow-hidden"
                          className="w-full h-full object-contain p-1"
                          fallbackLabel={edu.institutionName}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500">
                          <GraduationCap className="w-4 h-4" />
                        </div>
                      )}
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {edu.degree}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {edu.institutionName}
                        </p>
                        {edu.fieldOfStudy && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {edu.fieldOfStudy} · {getDisplayEducationStatus(edu)}
                          </p>
                        )}
                      </div>
                    </div>
                    {formatEducationDateRange(edu) && (
                      <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatEducationDateRange(edu)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {profile.educationDegree}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {profile.educationInstitution}
                  </p>
                </div>
                <p className="text-sm font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  Expected {profile.expectedGraduation || '2029'}
                </p>
              </div>
            )}
          </div>

          {/* Community Program Pages (internal brand links) */}
          {onNavigate && (
            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Community Programs &amp; Recognition
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/google-product-expert')}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-500/50 transition-colors cursor-pointer space-y-1.5"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Google Product Expert
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Volunteer community troubleshooting, feedback, and user support initiatives.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/microsoft-student-ambassador')}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-500/50 transition-colors cursor-pointer space-y-1.5"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Microsoft Student Ambassador
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Student-led peer learning, web engineering, and cloud community activities.
                  </p>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Both titles represent volunteer/student community program participation, not employment with Google or Microsoft.
              </p>
            </div>
          )}

          {/* Verified External Identity Profiles (sameAs parity) */}
          {publicIdentityLinks.length > 0 && (
            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Verified Profiles &amp; Official Links
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {publicIdentityLinks.map((item) => {
                  const safeUrl = sanitizeHref(item.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={item.id || safeUrl}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex items-center justify-between gap-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.label}
                          </span>
                          {item.isVerified && (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.platform}
                        </p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Career Objectives */}
          {profile.careerObjectives && (
            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-xl font-semibold">Career Objectives</h2>
              </div>
              <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
                {profile.careerObjectives}
              </p>
            </div>
          )}

          {/* Technical Interests */}
          {profile.technicalInterests.length > 0 && (
            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Technical Interests
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm text-slate-700 dark:text-slate-300">
                {profile.technicalInterests.map((interest) => (
                  <div
                    key={interest}
                    className="py-2 border-b border-slate-200/70 dark:border-slate-800/70"
                  >
                    {interest}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  languages: 'Programming Languages',
  frontend: 'Frontend Development',
  backend: 'Backend Development',
  databases: 'Databases',
  cloud: 'Cloud Technologies',
  tools: 'Developer Tools',
};

const CATEGORY_ORDER: SkillCategory[] = [
  'languages',
  'frontend',
  'backend',
  'databases',
  'cloud',
  'tools',
];

const PROFICIENCY_LABEL: Record<Skill['proficiency'], string> = {
  core: 'Core',
  proficient: 'Proficient',
  familiar: 'Familiar',
};

export function SkillsPage({ skills }: { skills: Skill[] }) {
  const [selectedCategory, setSelectedCategory] = useState<SkillCategory | 'all'>('all');

  const categoriesToShow =
    selectedCategory === 'all' ? CATEGORY_ORDER : [selectedCategory];

  return (
    <div className="max-w-6xl mx-auto px-6 py-16 space-y-10">
      <div className="space-y-3 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Technical Skills
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Languages, frameworks, databases, and tooling used across coursework and web engineering projects.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg w-fit border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          All Areas
        </button>
        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {CATEGORY_LABELS[cat].split(' ')[0]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {categoriesToShow.map((cat) => {
          const items = skills.filter((s) => s.category === cat);
          if (items.length === 0) return null;
          return (
            <section
              key={cat}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
            >
              <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {CATEGORY_LABELS[cat]}
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {items.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {items.map((skill) => (
                  <div key={skill.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{skill.name}</p>
                      {skill.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{skill.description}</p>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                      {PROFICIENCY_LABEL[skill.proficiency]}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
