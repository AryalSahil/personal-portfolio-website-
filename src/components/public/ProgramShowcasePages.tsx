import { ArrowUpRight, CheckCircle2, Info, Award, Users, BookOpen, MessageSquare } from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import { SafeImage } from '../ui/SafeImage.tsx';
import type { Profile, ProgramShowcaseConfig } from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';
import { DEFAULT_PROGRAM_SHOWCASES } from '../../shared/seoBuilder.ts';

interface ProgramShowcasePageProps {
  profile: Profile;
  showcase?: ProgramShowcaseConfig;
  variant: 'googleProductExpert' | 'microsoftStudentAmbassador';
  onNavigate: (path: string) => void;
}

export function ProgramShowcasePage({
  profile,
  showcase,
  variant,
  onNavigate,
}: ProgramShowcasePageProps) {
  const data = showcase || DEFAULT_PROGRAM_SHOWCASES[variant];
  const profileHref = sanitizeHref(data.profileUrl);
  const badgeHref = sanitizeHref(data.badgeImageUrl);
  const isGoogle = variant === 'googleProductExpert';
  const otherPath = isGoogle ? '/microsoft-student-ambassador' : '/google-product-expert';
  const otherLabel = isGoogle ? 'Microsoft Student Ambassador' : 'Google Product Expert';

  return (
    <div className="max-w-5xl mx-auto px-6 py-16 space-y-14">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'About', href: '/about' },
            { label: data.designation },
          ]}
          onNavigate={onNavigate}
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-8 space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
              {isGoogle ? <Award className="w-4 h-4 shrink-0" /> : <Users className="w-4 h-4 shrink-0" />}
              <span>{data.verifiedLabel || 'Community Programme Participant'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
              {profile.fullName} — {data.designation}
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
              {data.programName}
            </p>
            <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              {data.summary}
            </p>

            {profileHref && (
              <div className="pt-2">
                <a
                  href={profileHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors"
                >
                  <span>{data.profileLinkLabel || `View ${data.designation} Profile`}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>

          {badgeHref && (
            <div className="md:col-span-4 flex md:justify-end">
              <SafeImage
                src={badgeHref}
                alt={`${profile.fullName} — ${data.designation} badge`}
                loading="eager"
                containerClassName="w-48 h-48 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-center"
                className="w-full h-full object-contain"
                fallbackLabel={data.designation}
              />
            </div>
          )}
        </div>
      </div>

      {/* Clear non-employment disclosure */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70 p-4 flex items-start gap-3">
        <Info className="w-4 h-4 mt-0.5 text-slate-500 dark:text-slate-400 shrink-0" />
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {data.nonEmploymentNote}
        </p>
      </div>

      {/* Areas of Contribution */}
      {data.expertiseAreas.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Areas of Contribution
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.expertiseAreas.map((area, idx) => (
              <div
                key={`${area}-${idx}`}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-3"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{area}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Highlights */}
      {data.highlights.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Community Highlights
          </h2>
          <ul className="space-y-3">
            {data.highlights.map((item, idx) => (
              <li
                key={`${item}-${idx}`}
                className="text-sm sm:text-base text-slate-700 dark:text-slate-300 flex items-start gap-3"
              >
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Public Contributions */}
      {data.contributions.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Documented Contributions &amp; Resources
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {data.contributions.map((contrib, idx) => {
              const link = sanitizeHref(contrib.url);
              return (
                <div key={`${contrib.title}-${idx}`} className="p-6 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {contrib.title}
                    </h3>
                    {contrib.dateLabel && (
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {contrib.dateLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {contrib.description}
                  </p>
                  {link && (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline pt-1"
                    >
                      <span>View Reference</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Internal Cross-Linking & Contact CTA */}
      <section className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold">Explore Related Sections</h2>
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <button
              type="button"
              onClick={() => onNavigate(otherPath)}
              className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {otherLabel}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/community')}
              className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Community Activity
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/projects')}
              className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Projects
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/speaking')}
              className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Speaking &amp; Talks
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold">Connect or Collaborate</h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Interested in community sessions, student developer workshops, or software collaborations?
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/contact')}
            className="w-fit inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>Get in Touch</span>
          </button>
        </div>
      </section>
    </div>
  );
}
