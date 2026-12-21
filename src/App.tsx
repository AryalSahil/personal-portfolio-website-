import { useEffect, useState, useCallback } from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { usePathname } from './lib/router.ts';
import { useDocumentSeo } from './hooks/useDocumentSeo.ts';
import { fetchPublicPortfolio, type PublicPortfolioData } from './lib/dataService.ts';
import { subscribePortfolioSync } from './lib/liveSync.ts';
import { SiteHeader } from './components/public/SiteHeader.tsx';
import { SiteFooter } from './components/public/SiteFooter.tsx';
import { HomePage } from './components/public/HomePage.tsx';
import { AboutPage, SkillsPage } from './components/public/AboutAndSkillsPages.tsx';
import {
  ExperiencePage,
  ProjectsPage,
  CertificationsPage,
  CommunityPage,
} from './components/public/PortfolioCatalogPages.tsx';
import { BlogListPage, BlogDetailPage } from './components/public/BlogPages.tsx';
import { ProjectDetailPage } from './components/public/ProjectDetailPage.tsx';
import { ServicesPage, SpeakingPage } from './components/public/ServicesAndSpeakingPages.tsx';
import { PricingPage, ClientsPage } from './components/public/PricingAndClientsPages.tsx';
import { CodingProfilesPage, StartupsPage, TeamPage } from './components/public/BrandIdentityPages.tsx';
import { CommandPalette } from './components/public/CommandPalette.tsx';
import { ContactPage } from './components/public/ContactPage.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';

function PortfolioShell() {
  const { pathname, search, navigate } = usePathname();
  const [data, setData] = useState<PublicPortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const loadPortfolio = useCallback(async (versionHint?: number) => {
    try {
      const fresh = await fetchPublicPortfolio(versionHint);
      setData(fresh);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load portfolio content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
    const unsubscribe = subscribePortfolioSync({
      includeAdminOnly: false,
      onSync: (event) => {
        void loadPortfolio(event.version);
      },
    });
    return () => unsubscribe();
  }, [loadPortfolio]);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isBlogDetail = pathname.startsWith('/blog/') && pathname.length > '/blog/'.length;
  const activeSlug = isBlogDetail ? pathname.slice('/blog/'.length).replace(/\/$/, '') : '';
  const activePost = isBlogDetail ? data?.blogPosts.find((p) => p.slug === activeSlug) : undefined;
  const isProjectDetail = pathname.startsWith('/projects/') && pathname.length > '/projects/'.length;
  const activeProjectSlug = isProjectDetail ? pathname.slice('/projects/'.length).replace(/\/$/, '') : '';
  const activeProject = isProjectDetail ? data?.projects.find((p) => p.slug === activeProjectSlug) : undefined;
  const queryParams = new URLSearchParams(search);
  const previewToken = queryParams.get('preview');
  const contactSubjectParam = queryParams.get('subject') || '';

  const normalizedPageKey = pathname === '/certifications' ? '/certificates' : pathname;
  const activePageMeta = data?.pageSettings?.find((p) => p.slug === normalizedPageKey);
  const isProtectedRoute = pathname === '/' || pathname === '/contact' || isAdminRoute;
  const isPageDisabled = Boolean(
    data && !isProtectedRoute && activePageMeta && activePageMeta.enabled === false,
  );

  useEffect(() => {
    if (isAdminRoute) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdminRoute]);

  const fallbackTitle = data?.settings.siteTitle || 'Aryal Sahil';
  const fallbackName = data?.profile.fullName || 'Aryal Sahil';

  const routeTitles: Record<string, string> = {
    '/': fallbackTitle,
    '/about': `About — ${fallbackName}`,
    '/services': `Services — ${fallbackName}`,
    '/experience': `Experience — ${fallbackName}`,
    '/speaking': `Speaking — ${fallbackName}`,
    '/pricing': `Pricing — ${fallbackName}`,
    '/clients': `Clients — ${fallbackName}`,
    '/certificates': `Certificates — ${fallbackName}`,
    '/certifications': `Certificates — ${fallbackName}`,
    '/coding-profiles': `Coding Profiles — ${fallbackName}`,
    '/startups': `Startups — ${fallbackName}`,
    '/team': `Team — ${fallbackName}`,
    '/projects': `Projects — ${fallbackName}`,
    '/skills': `Skills — ${fallbackName}`,
    '/community': `Community — ${fallbackName}`,
    '/blog': `Blog — ${fallbackName}`,
    '/contact': `Contact — ${fallbackName}`,
    '/admin': `Admin Dashboard — ${fallbackName}`,
  };

  useDocumentSeo({
    title: isBlogDetail
      ? activePost?.seoTitle || `${activePost?.title || 'Article'} — ${fallbackName}`
      : isProjectDetail
        ? `${activeProject?.title || 'Project'} — ${fallbackName}`
        : activePageMeta?.seoTitle || routeTitles[pathname] || fallbackTitle,
    description: isBlogDetail
      ? activePost?.seoDescription || activePost?.excerpt || data?.settings.metaDescription || ''
      : isProjectDetail
        ? activeProject?.summary || data?.settings.metaDescription || ''
        : activePageMeta?.seoDescription || activePageMeta?.description || data?.settings.metaDescription || '',
    ogImage: isBlogDetail
      ? activePost?.coverImageUrl || data?.settings.ogImageUrl || ''
      : isProjectDetail
        ? activeProject?.coverImageUrl || data?.settings.ogImageUrl || ''
        : activePageMeta?.ogImageUrl || activePageMeta?.bannerUrl || data?.settings.ogImageUrl || '',
    canonicalPath: pathname,
  });

  if (isAdminRoute) {
    return (
      <AdminDashboard
        onExitToSite={() => navigate('/')}
        onPortfolioChanged={() => void loadPortfolio()}
        onAuthenticated={() => navigate('/admin')}
      />
    );
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-center px-6">
          <div className="w-7 h-7 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-600 dark:border-t-blue-400 animate-spin" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading portfolio...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-6">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Could not load portfolio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {loadError || 'The server could not be reached right now.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadPortfolio();
            }}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const knownStaticRoutes = [
    '/',
    '/about',
    '/services',
    '/experience',
    '/speaking',
    '/pricing',
    '/clients',
    '/certificates',
    '/certifications',
    '/coding-profiles',
    '/startups',
    '/team',
    '/projects',
    '/skills',
    '/community',
    '/blog',
    '/contact',
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SiteHeader
        brandName={data.profile.fullName}
        pathname={pathname}
        settings={data.settings}
        pageSettings={data.pageSettings}
        navigationSettings={data.navigationSettings}
        onNavigate={navigate}
        onOpenSearch={() => setPaletteOpen(true)}
      />

      <main className="flex-1">
        {isPageDisabled ? (
          <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
            <h1 className="text-3xl font-semibold text-slate-900 dark:text-slate-100">
              Page unavailable
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              This section is currently hidden by the site administrator.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 cursor-pointer"
            >
              Return home
            </button>
          </div>
        ) : (
          <>
            {pathname === '/' && <HomePage data={data} onNavigate={navigate} />}
            {pathname === '/about' && <AboutPage profile={data.profile} />}
            {pathname === '/services' && (
              <ServicesPage
                services={data.services}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {pathname === '/experience' && (
              <ExperiencePage experiences={data.experiences} onNavigate={navigate} />
            )}
            {pathname === '/speaking' && (
              <SpeakingPage
                topics={data.speakingTopics}
                events={data.speakingEvents}
                profile={data.profile}
                settings={data.settings}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {pathname === '/pricing' && (
              <PricingPage
                packages={data.pricingPackages}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {pathname === '/clients' && (
              <ClientsPage
                clients={data.clients}
                testimonials={data.testimonials}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {(pathname === '/certificates' || pathname === '/certifications') && (
              <CertificationsPage certifications={data.certifications} onNavigate={navigate} />
            )}
            {pathname === '/coding-profiles' && (
              <CodingProfilesPage
                profiles={data.codingProfiles}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {pathname === '/startups' && (
              <StartupsPage
                startups={data.startups}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {pathname === '/team' && (
              <TeamPage
                members={data.teamMembers}
                pageMeta={activePageMeta}
                onNavigate={navigate}
              />
            )}
            {pathname === '/projects' && (
              <ProjectsPage projects={data.projects} onNavigate={navigate} />
            )}
            {isProjectDetail && (
              <ProjectDetailPage
                slug={activeProjectSlug}
                projects={data.projects}
                brandName={data.profile.fullName}
                previewToken={previewToken}
                onNavigate={navigate}
              />
            )}
            {pathname === '/skills' && <SkillsPage skills={data.skills} />}
            {pathname === '/community' && <CommunityPage activities={data.communityActivities} />}
            {pathname === '/blog' && (
              <BlogListPage
                posts={data.blogPosts}
                categories={data.blogCategories}
                onNavigate={navigate}
              />
            )}
            {isBlogDetail && (
              <BlogDetailPage
                post={activePost}
                allPosts={data.blogPosts}
                slug={activeSlug}
                previewToken={previewToken}
                onNavigate={navigate}
              />
            )}
            {pathname === '/contact' && (
              <ContactPage
                profile={data.profile}
                settings={data.settings}
                initialSubject={contactSubjectParam}
              />
            )}
            {!knownStaticRoutes.includes(pathname) && !isBlogDetail && !isProjectDetail && (
              <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
                <h1 className="text-3xl font-semibold text-slate-900 dark:text-slate-100">
                  Page not found
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  The page you are looking for does not exist or has been moved.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-blue-600 cursor-pointer"
                >
                  Return home
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <SiteFooter
        profile={data.profile}
        settings={data.settings}
        pageSettings={data.pageSettings}
        onNavigate={navigate}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        data={data}
        onNavigate={navigate}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <PortfolioShell />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
