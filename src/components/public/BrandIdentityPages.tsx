import { useState, useMemo } from 'react';
import {
  ExternalLink,
  Code2,
  Github,
  Linkedin,
  Globe,
  Mail,
  Calendar,
  Rocket,
  Users,
} from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import type {
  CodingProfile,
  StartupItem,
  StartupStage,
  TeamMember,
  PageSetting,
  SocialLinks,
} from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';

function SocialRow({ links }: { links?: SocialLinks }) {
  if (!links) return null;
  const github = sanitizeHref(links.github);
  const linkedin = sanitizeHref(links.linkedin);
  const xUrl = sanitizeHref(links.x);
  const website = sanitizeHref(links.website);
  const email = links.email?.trim();
  if (!github && !linkedin && !xUrl && !website && !email) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
      {github && (
        <a href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          <Github className="w-4 h-4" />
        </a>
      )}
      {linkedin && (
        <a href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          <Linkedin className="w-4 h-4" />
        </a>
      )}
      {xUrl && (
        <a href={xUrl} target="_blank" rel="noopener noreferrer" aria-label="X" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors text-xs font-semibold">
          X
        </a>
      )}
      {website && (
        <a href={website} target="_blank" rel="noopener noreferrer" aria-label="Website" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          <Globe className="w-4 h-4" />
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} aria-label="Email" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
          <Mail className="w-4 h-4" />
        </a>
      )}
    </div>
  );
}

export function CodingProfilesPage({
  profiles,
  pageMeta,
  onNavigate,
}: {
  profiles: CodingProfile[];
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-12 page-enter">
      <div>
        <Breadcrumbs
          items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Coding Profiles' }]}
          onNavigate={onNavigate}
        />
        <div className="space-y-4 max-w-2xl border-b border-slate-200 dark:border-slate-800 pb-10">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Developer Activity
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {pageMeta?.title || 'Coding Profiles'}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {pageMeta?.description ||
              'Verified developer profiles across competitive programming, open-source, and coding platforms. Only real, manually verified links and statistics are displayed.'}
          </p>
        </div>
      </div>

      {pageMeta?.bannerUrl && (
        <SafeImage
          src={pageMeta.bannerUrl}
          alt={pageMeta.title}
          containerClassName="aspect-[21/7] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          className="w-full h-full object-cover"
        />
      )}

      {profiles.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 text-center space-y-3">
          <Code2 className="w-8 h-8 text-slate-400 mx-auto" strokeWidth={1.5} />
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No coding profiles added yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add your real GitHub, LeetCode, Codeforces, HackerRank, or CodeChef profiles from the Admin Dashboard to showcase verified developer activity.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((prof) => {
            const href = sanitizeHref(prof.profileUrl);
            const logo = sanitizeHref(prof.logoUrl);
            return (
              <article
                key={prof.id || `${prof.platform}-${prof.username}`}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {logo ? (
                        <SafeImage
                          src={logo}
                          alt={prof.platform}
                          containerClassName="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0"
                          className="w-full h-full object-contain p-1.5"
                          fallbackLabel={prof.platform}
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center shrink-0">
                          <Code2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {prof.platform}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                          @{prof.username}
                        </p>
                      </div>
                    </div>
                  </div>

                  {prof.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {prof.description}
                    </p>
                  )}

                  {(prof.statsSummary || prof.contributionsLabel) && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-1">
                      {prof.statsSummary && (
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {prof.statsSummary}
                        </p>
                      )}
                      {prof.contributionsLabel && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {prof.contributionsLabel}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    {prof.lastUpdatedLabel || 'Verified profile'}
                  </span>
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                    >
                      <span>View profile</span>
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

const STAGE_LABEL: Record<StartupStage, string> = {
  idea: 'Idea',
  research: 'Research',
  development: 'In Development',
  beta: 'Beta',
  launched: 'Launched',
  paused: 'Paused',
};

const STAGE_OPTIONS: Array<'all' | StartupStage> = [
  'all',
  'idea',
  'research',
  'development',
  'beta',
  'launched',
  'paused',
];

export function StartupsPage({
  startups,
  pageMeta,
  onNavigate,
}: {
  startups: StartupItem[];
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  const [stage, setStage] = useState<'all' | StartupStage>('all');

  const filtered = useMemo(
    () => (stage === 'all' ? startups : startups.filter((s) => s.stage === stage)),
    [startups, stage],
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-12 page-enter">
      <div>
        <Breadcrumbs
          items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Startups' }]}
          onNavigate={onNavigate}
        />
        <div className="space-y-4 max-w-2xl border-b border-slate-200 dark:border-slate-800 pb-10">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Ventures &amp; Initiatives
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {pageMeta?.title || 'Startups & Entrepreneurship'}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {pageMeta?.description ||
              'Ventures, product experiments, and entrepreneurial initiatives documented honestly by current stage and role.'}
          </p>
        </div>
      </div>

      {pageMeta?.bannerUrl && (
        <SafeImage
          src={pageMeta.bannerUrl}
          alt={pageMeta.title}
          containerClassName="aspect-[21/7] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          className="w-full h-full object-cover"
        />
      )}

      {startups.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
          {STAGE_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setStage(opt)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                stage === opt
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {opt === 'all' ? 'All Stages' : STAGE_LABEL[opt]}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 text-center space-y-3">
          <Rocket className="w-8 h-8 text-slate-400 mx-auto" strokeWidth={1.5} />
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            {startups.length === 0
              ? 'No startup initiatives published yet'
              : 'No initiatives match the selected stage'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Document real ventures, MVPs, or product experiments from the Admin Dashboard with accurate stage and role details.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {filtered.map((item) => {
            const logo = sanitizeHref(item.logoUrl);
            const website = sanitizeHref(item.websiteUrl);
            return (
              <article
                key={item.id || item.slug}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-9 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {logo ? (
                      <SafeImage
                        src={logo}
                        alt={item.name}
                        containerClassName="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0"
                        className="w-full h-full object-contain p-1.5"
                        fallbackLabel={item.name}
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center shrink-0">
                        <Rocket className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                      </div>
                    )}
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                        {STAGE_LABEL[item.stage] || item.stage}
                        {item.industry ? ` · ${item.industry}` : ''}
                      </p>
                      <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </h2>
                      {item.roleInfo && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.roleInfo}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {item.launchDate && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        {item.launchDate}
                      </span>
                    )}
                    {website && (
                      <a
                        href={website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <span>Website</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-8 space-y-4">
                    <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                    {item.productInfo && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Product Overview
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {item.productInfo}
                        </p>
                      </div>
                    )}
                    {item.technologies.length > 0 && (
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
                        {item.technologies.join(' · ')}
                      </p>
                    )}
                  </div>

                  {item.updates.length > 0 && (
                    <div className="lg:col-span-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-5 space-y-3">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Progress Updates
                      </p>
                      <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                        {item.updates.map((upd, idx) => (
                          <li key={idx}>{upd}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {item.screenshotUrls.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                    {item.screenshotUrls.map((url, idx) => (
                      <SafeImage
                        key={idx}
                        src={url}
                        alt={`${item.name} screenshot ${idx + 1}`}
                        containerClassName="aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800"
                        className="w-full h-full object-cover"
                      />
                    ))}
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                  <SocialRow links={item.socialLinks} />
                  {item.isFeatured && (
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      Featured initiative
                    </span>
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

export function TeamPage({
  members,
  pageMeta,
  onNavigate,
}: {
  members: TeamMember[];
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  const activeMembers = useMemo(
    () => members.filter((m) => m.isActive !== false),
    [members],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, TeamMember[]>();
    for (const m of activeMembers) {
      const key = m.groupName?.trim() || m.organization?.trim() || 'Collaborators';
      const list = map.get(key) || [];
      list.push(m);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [activeMembers]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-12 page-enter">
      <div>
        <Breadcrumbs
          items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Team' }]}
          onNavigate={onNavigate}
        />
        <div className="space-y-4 max-w-2xl border-b border-slate-200 dark:border-slate-800 pb-10">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Collaborators &amp; Community
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {pageMeta?.title || 'Team & Collaborators'}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {pageMeta?.description ||
              'Verified team members, project collaborators, and community contributors organized by initiative or group.'}
          </p>
        </div>
      </div>

      {pageMeta?.bannerUrl && (
        <SafeImage
          src={pageMeta.bannerUrl}
          alt={pageMeta.title}
          containerClassName="aspect-[21/7] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          className="w-full h-full object-cover"
        />
      )}

      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 text-center space-y-3">
          <Users className="w-8 h-8 text-slate-400 mx-auto" strokeWidth={1.5} />
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No team members published yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add real project collaborators, startup teammates, or community organizers from the Admin Dashboard under Team Management.
          </p>
        </div>
      ) : (
        <div className="space-y-12">
          {grouped.map(([group, list]) => (
            <section key={group} className="space-y-6">
              <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{group}</h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {list.length} {list.length === 1 ? 'member' : 'members'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {list.map((member) => (
                  <article
                    key={member.id || member.name}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center gap-4">
                        <SafeImage
                          src={member.avatarUrl}
                          alt={member.name}
                          containerClassName="w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 shrink-0"
                          className="w-full h-full object-cover"
                          fallbackLabel={member.name}
                        />
                        <div className="min-w-0">
                          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {member.name}
                          </h3>
                          <p className="text-xs font-medium text-blue-600 dark:text-blue-400 truncate">
                            {member.designation}
                          </p>
                          {member.organization && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {member.organization}
                            </p>
                          )}
                        </div>
                      </div>
                      {member.bio && (
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {member.bio}
                        </p>
                      )}
                      {member.skills.length > 0 && (
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {member.skills.join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                      <SocialRow links={member.socialLinks} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
