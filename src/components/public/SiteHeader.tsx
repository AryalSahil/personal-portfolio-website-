import { useState, useEffect, useRef, useMemo } from 'react';
import { Menu, X, Sun, Moon, Search, ChevronDown } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import type {
  BrandingSettings,
  NavigationSetting,
  PageSetting,
  SocialLinkItem,
  WebsiteSettings,
} from '../../shared/types.ts';
import { SocialLinksStrip } from '../ui/SocialIcons.tsx';
import { sanitizeHref } from '../../shared/validation.ts';

interface SiteHeaderProps {
  brandName: string;
  pathname: string;
  settings: WebsiteSettings;
  branding?: BrandingSettings;
  socialLinks?: SocialLinkItem[];
  pageSettings?: PageSetting[];
  navigationSettings?: NavigationSetting[];
  onNavigate: (path: string) => void;
  onOpenSearch?: () => void;
}

type DropdownKey = 'work' | 'credentials' | null;

const DEFAULT_NAV: NavigationSetting[] = [
  { label: 'About', href: '/about', group: 'primary', enabled: true, sortOrder: 10 },
  { label: 'Projects', href: '/projects', group: 'dropdown_work', enabled: true, sortOrder: 20 },
  { label: 'Services', href: '/services', group: 'dropdown_work', enabled: true, sortOrder: 30 },
  { label: 'Experience', href: '/experience', group: 'dropdown_work', enabled: true, sortOrder: 40 },
  { label: 'Pricing', href: '/pricing', group: 'dropdown_work', enabled: true, sortOrder: 50 },
  { label: 'Startups', href: '/startups', group: 'dropdown_work', enabled: true, sortOrder: 60 },
  { label: 'Speaking', href: '/speaking', group: 'primary', enabled: true, sortOrder: 70 },
  { label: 'Education', href: '/education', group: 'dropdown_credentials', enabled: true, sortOrder: 71 },
  { label: 'Certificates', href: '/certificates', group: 'dropdown_credentials', enabled: true, sortOrder: 80 },
  { label: 'Coding Profiles', href: '/coding-profiles', group: 'dropdown_credentials', enabled: true, sortOrder: 90 },
  { label: 'Clients', href: '/clients', group: 'dropdown_credentials', enabled: true, sortOrder: 100 },
  { label: 'Team', href: '/team', group: 'dropdown_credentials', enabled: true, sortOrder: 110 },
  { label: 'Skills', href: '/skills', group: 'dropdown_credentials', enabled: true, sortOrder: 120 },
  { label: 'Community', href: '/community', group: 'dropdown_credentials', enabled: true, sortOrder: 130 },
  { label: 'Google Product Expert', href: '/google-product-expert', group: 'dropdown_credentials', enabled: true, sortOrder: 132 },
  { label: 'Microsoft Student Ambassador', href: '/microsoft-student-ambassador', group: 'dropdown_credentials', enabled: true, sortOrder: 134 },
  { label: 'Blog', href: '/blog', group: 'primary', enabled: true, sortOrder: 140 },
];

export function SiteHeader({
  brandName,
  pathname,
  settings,
  branding,
  socialLinks = [],
  pageSettings = [],
  navigationSettings = [],
  onNavigate,
  onOpenSearch,
}: SiteHeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const displayBrandName = branding?.brandName?.trim() || brandName;
  const desktopLogoUrl = sanitizeHref(
    theme === 'dark'
      ? branding?.darkLogoUrl || branding?.logoUrl || branding?.lightLogoUrl
      : branding?.lightLogoUrl || branding?.logoUrl || branding?.darkLogoUrl,
  );
  const mobileLogoUrl = sanitizeHref(branding?.mobileLogoUrl || desktopLogoUrl);
  const logoMaxW = branding?.logoWidth ? Math.min(Math.max(branding.logoWidth, 24), 240) : 160;
  const logoMaxH = branding?.logoHeight ? Math.min(Math.max(branding.logoHeight, 20), 64) : 36;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const enabledPageMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const p of pageSettings) map.set(p.slug, p.enabled !== false);
    return map;
  }, [pageSettings]);

  const isRouteAllowed = (href: string): boolean => {
    if (href === '/blog' && !settings.showBlog) return false;
    if ((href === '/certificates' || href === '/certifications') && !settings.showCertifications) return false;
    if (href === '/community' && !settings.showCommunity) return false;
    if (enabledPageMap.has(href)) return enabledPageMap.get(href) !== false;
    return true;
  };

  const navSource = navigationSettings.length > 0 ? navigationSettings : DEFAULT_NAV;

  const { primaryItems, workItems, credItems } = useMemo(() => {
    const sorted = [...navSource]
      .filter((i) => i.enabled !== false && isRouteAllowed(i.href))
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
    return {
      primaryItems: sorted.filter((i) => i.group === 'primary'),
      workItems: sorted.filter((i) => i.group === 'dropdown_work'),
      credItems: sorted.filter((i) => i.group === 'dropdown_credentials'),
    };
  }, [navSource, enabledPageMap, settings]);

  const isActive = (href: string) =>
    pathname === href ||
    (href === '/blog' && pathname.startsWith('/blog/')) ||
    (href === '/projects' && pathname.startsWith('/projects/')) ||
    (href === '/certificates' && pathname === '/certifications');

  const workActive = workItems.some((i) => isActive(i.href));
  const credActive = credItems.some((i) => isActive(i.href));

  const handleLink = (href: string) => {
    setMobileOpen(false);
    setOpenDropdown(null);
    onNavigate(href);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/88 dark:bg-slate-950/88 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => handleLink('/')}
          aria-label={displayBrandName}
          className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          {desktopLogoUrl ? (
            <>
              <img
                src={desktopLogoUrl}
                alt={branding?.siteTitle || displayBrandName}
                style={{ maxWidth: `${logoMaxW}px`, maxHeight: `${logoMaxH}px` }}
                className="hidden sm:block w-auto h-auto object-contain"
              />
              {mobileLogoUrl ? (
                <img
                  src={mobileLogoUrl}
                  alt={branding?.siteTitle || displayBrandName}
                  style={{ maxWidth: `${Math.min(logoMaxW, 130)}px`, maxHeight: `${Math.min(logoMaxH, 34)}px` }}
                  className="sm:hidden w-auto h-auto object-contain"
                />
              ) : (
                <span className="sm:hidden">{displayBrandName}</span>
              )}
            </>
          ) : (
            <span>{displayBrandName}</span>
          )}
        </button>

        <nav
          ref={navRef}
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
          aria-label="Primary"
        >
          {primaryItems.slice(0, 1).map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => handleLink(item.href)}
              className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b ${
                isActive(item.href)
                  ? 'text-slate-900 dark:text-slate-100 border-blue-600 dark:border-blue-400'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}

          {workItems.length > 0 && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'work'}
                onClick={() => setOpenDropdown((cur) => (cur === 'work' ? null : 'work'))}
                className={`whitespace-nowrap shrink-0 py-1 inline-flex items-center gap-1 cursor-pointer transition-colors border-b ${
                  workActive || openDropdown === 'work'
                    ? 'text-slate-900 dark:text-slate-100 border-blue-600 dark:border-blue-400'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span>Work</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    openDropdown === 'work' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openDropdown === 'work' && (
                <div className="absolute left-0 top-full mt-3 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl shadow-slate-950/10 py-1.5 z-50 palette-enter">
                  {workItems.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => handleLink(item.href)}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors cursor-pointer ${
                        isActive(item.href)
                          ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40 font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {primaryItems.slice(1, 2).map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => handleLink(item.href)}
              className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b ${
                isActive(item.href)
                  ? 'text-slate-900 dark:text-slate-100 border-blue-600 dark:border-blue-400'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}

          {credItems.length > 0 && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'credentials'}
                onClick={() => setOpenDropdown((cur) => (cur === 'credentials' ? null : 'credentials'))}
                className={`whitespace-nowrap shrink-0 py-1 inline-flex items-center gap-1 cursor-pointer transition-colors border-b ${
                  credActive || openDropdown === 'credentials'
                    ? 'text-slate-900 dark:text-slate-100 border-blue-600 dark:border-blue-400'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span>Profile</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    openDropdown === 'credentials' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openDropdown === 'credentials' && (
                <div className="absolute left-0 top-full mt-3 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl shadow-slate-950/10 py-1.5 z-50 palette-enter">
                  {credItems.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => handleLink(item.href)}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors cursor-pointer ${
                        isActive(item.href)
                          ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40 font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {primaryItems.slice(2).map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => handleLink(item.href)}
              className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b ${
                isActive(item.href)
                  ? 'text-slate-900 dark:text-slate-100 border-blue-600 dark:border-blue-400'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {socialLinks.length > 0 && (
            <SocialLinksStrip links={socialLinks} placement="header" variant="compact" className="mr-0.5" />
          )}
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Open quick search"
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[11px]">⌘K</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/contact')}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 dark:text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Contact
          </button>
        </div>

        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Open quick search"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-6 py-5 max-h-[80vh] overflow-y-auto">
          <nav className="space-y-5" aria-label="Mobile navigation">
            <div className="space-y-1">
              <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400">Main</p>
              <button
                type="button"
                onClick={() => handleLink('/')}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                  pathname === '/'
                    ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                }`}
              >
                Home
              </button>
              {primaryItems.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => handleLink(item.href)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive(item.href)
                      ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {workItems.length > 0 && (
              <div className="space-y-1">
                <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400">Work &amp; Services</p>
                {workItems.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleLink(item.href)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                      isActive(item.href)
                        ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {credItems.length > 0 && (
              <div className="space-y-1">
                <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400">Credentials &amp; People</p>
                {credItems.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleLink(item.href)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                      isActive(item.href)
                        ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleLink('/contact')}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-medium bg-slate-900 text-white dark:bg-blue-600"
            >
              Contact
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
