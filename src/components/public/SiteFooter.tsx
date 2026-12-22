import { Shield } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import type {
  BrandingSettings,
  PageSetting,
  Profile,
  SocialLinkItem,
  WebsiteSettings,
} from '../../shared/types.ts';
import { SocialLinksStrip } from '../ui/SocialIcons.tsx';
import { sanitizeHref } from '../../shared/validation.ts';

interface SiteFooterProps {
  profile: Profile;
  settings: WebsiteSettings;
  branding?: BrandingSettings;
  socialLinks?: SocialLinkItem[];
  pageSettings?: PageSetting[];
  onNavigate: (path: string) => void;
}

export function SiteFooter({
  profile,
  settings,
  branding,
  socialLinks = [],
  pageSettings = [],
  onNavigate,
}: SiteFooterProps) {
  const { theme } = useTheme();
  const year = new Date().getFullYear();
  const github = sanitizeHref(profile.socialLinks?.github);
  const linkedin = sanitizeHref(profile.socialLinks?.linkedin);
  const xUrl = sanitizeHref(profile.socialLinks?.x);
  const email = profile.socialLinks?.email || settings.contactEmail;
  const brandName = branding?.brandName?.trim() || profile.fullName;
  const footerLogoUrl = sanitizeHref(
    theme === 'dark'
      ? branding?.darkLogoUrl || branding?.logoUrl || branding?.lightLogoUrl
      : branding?.lightLogoUrl || branding?.logoUrl || branding?.darkLogoUrl,
  );
  const hasFooterSocials = socialLinks.some((s) => s.enabled && s.showInFooter && sanitizeHref(s.url));

  const isEnabled = (href: string) => {
    if (href === '/blog' && !settings.showBlog) return false;
    if ((href === '/certificates' || href === '/certifications') && !settings.showCertifications) return false;
    if (href === '/community' && !settings.showCommunity) return false;
    const found = pageSettings.find((p) => p.slug === href);
    return found ? found.enabled !== false : true;
  };

  const workLinks = [
    { label: 'Services', href: '/services' },
    { label: 'Projects', href: '/projects' },
    { label: 'Experience', href: '/experience' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Startups', href: '/startups' },
  ].filter((l) => isEnabled(l.href));

  const brandLinks = [
    { label: 'About', href: '/about' },
    { label: 'Speaking', href: '/speaking' },
    { label: 'Clients', href: '/clients' },
    { label: 'Team', href: '/team' },
    { label: 'Blog', href: '/blog' },
  ].filter((l) => isEnabled(l.href));

  const credentialLinks = [
    { label: 'Google Product Expert', href: '/google-product-expert' },
    { label: 'Microsoft Student Ambassador', href: '/microsoft-student-ambassador' },
    { label: 'Education', href: '/education' },
    { label: 'Certificates', href: '/certificates' },
    { label: 'Coding Profiles', href: '/coding-profiles' },
    { label: 'Skills', href: '/skills' },
    { label: 'Community', href: '/community' },
    { label: 'Contact', href: '/contact' },
  ].filter((l) => isEnabled(l.href));

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b border-slate-200/70 dark:border-slate-800/70">
          <div className="lg:col-span-4 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              {footerLogoUrl ? (
                <img
                  src={footerLogoUrl}
                  alt={branding?.siteTitle || brandName}
                  style={{ maxWidth: '160px', maxHeight: '34px' }}
                  className="w-auto h-auto object-contain"
                />
              ) : (
                <span>{brandName}</span>
              )}
            </button>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              {branding?.brandDescription?.trim() ||
                `${profile.educationDegree} · ${profile.educationInstitution}`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-500">{profile.location}</p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Work</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              {workLinks.map((l) => (
                <button
                  key={l.href}
                  type="button"
                  onClick={() => onNavigate(l.href)}
                  className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Brand</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              {brandLinks.map((l) => (
                <button
                  key={l.href}
                  type="button"
                  onClick={() => onNavigate(l.href)}
                  className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Explore</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              {credentialLinks.map((l) => (
                <button
                  key={l.href}
                  type="button"
                  onClick={() => onNavigate(l.href)}
                  className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Connect</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              {hasFooterSocials ? (
                <SocialLinksStrip links={socialLinks} placement="footer" variant="list" />
              ) : (
                <>
                  {email && (
                    <a href={`mailto:${email}`} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                      Email
                    </a>
                  )}
                  {github && (
                    <a href={github} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                      GitHub
                    </a>
                  )}
                  {linkedin && (
                    <a href={linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                      LinkedIn
                    </a>
                  )}
                  {xUrl && (
                    <a href={xUrl} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                      X
                    </a>
                  )}
                </>
              )}
              <a href="/rss.xml" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                RSS Feed
              </a>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-500">
          <p className="tabular-nums">
            © {year} {profile.fullName}. {settings.footerNote || 'Built for continuous growth.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Portal</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
