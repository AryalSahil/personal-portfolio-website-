import { useEffect, useState, useCallback } from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { ToastProvider } from './components/ui/ToastProvider.tsx';
import { usePathname } from './lib/router.ts';
import { useDocumentSeo } from './hooks/useDocumentSeo.ts';
import {
  fetchPublicPortfolio,
  MaintenanceModeError,
  type PublicPortfolioData,
} from './lib/dataService.ts';
import type { PublicMaintenanceInfo } from './shared/types.ts';
import { subscribePortfolioSync } from './lib/liveSync.ts';
import { MaintenancePage } from './components/public/MaintenancePage.tsx';
import { useAuth } from './context/AuthContext.tsx';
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
import { ProgramShowcasePage } from './components/public/ProgramShowcasePages.tsx';
import { EducationPage } from './components/public/EducationPage.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { buildStructuredDataGraph } from './shared/seoBuilder.ts';

function PortfolioShell() {
  const { pathname, search, navigate } = usePathname();
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState<PublicPortfolioData | null>(null);
  const [maintenanceState, setMaintenanceState] = useState<PublicMaintenanceInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const loadPortfolio = useCallback(async (versionHint?: number) => {
    try {
      const fresh = await fetchPublicPortfolio(versionHint);
      setData(fresh);
      setMaintenanceState(null);
      setLoadError(null);
    } catch (err) {
      if (err instanceof MaintenanceModeError) {
        setMaintenanceState(err.maintenance);
        setLoadError(null);
      } else {
        setLoadError(err instanceof Error ? err.message : 'Unable to load portfolio content.');
      }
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
  const maintenancePreview = queryParams.get('maintenancePreview') === '1';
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
    '/about': `About ${fallbackName} — BCA Student & Developer`,
    '/google-product-expert': `${fallbackName} — Google Product Expert | Community Contributions`,
    '/microsoft-student-ambassador': `${fallbackName} — Microsoft Student Ambassador | Community & Tech`,
    '/services': `Services — ${fallbackName}`,
    '/experience': `Experience — ${fallbackName}`,
    '/education': `Education — ${fallbackName}`,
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
    '/admin/seo': `SEO Command Center — ${fallbackName}`,
  };

  const canonicalBase =
    data?.settings.canonicalUrl && /^https?:\/\//i.test(data.settings.canonicalUrl)
      ? data.settings.canonicalUrl.replace(/\/+$/, '')
      : typeof window !== 'undefined'
        ? window.location.origin
        : '';

  const seoTitle = isBlogDetail
    ? activePost?.seoTitle || `${activePost?.title || 'Article'} — ${fallbackName}`
    : isProjectDetail
      ? `${activeProject?.title || 'Project'} — ${fallbackName}`
      : activePageMeta?.seoTitle || routeTitles[pathname] || fallbackTitle;

  const seoDescription = isBlogDetail
    ? activePost?.seoDescription || activePost?.excerpt || data?.settings.metaDescription || ''
    : isProjectDetail
      ? activeProject?.summary || data?.settings.metaDescription || ''
      : activePageMeta?.seoDescription || activePageMeta?.description || data?.settings.metaDescription || '';

  const seoCanonicalPath = pathname === '/certifications' ? '/certificates' : pathname;
  const seoCanonicalUrl =
    !isBlogDetail && !isProjectDetail && activePageMeta?.canonicalUrl
      ? /^https?:\/\//i.test(activePageMeta.canonicalUrl)
        ? activePageMeta.canonicalUrl
        : `${canonicalBase}${activePageMeta.canonicalUrl}`
      : `${canonicalBase}${seoCanonicalPath === '/' ? '' : seoCanonicalPath}`;

  const isNoIndex =
    isAdminRoute ||
    isPageDisabled ||
    Boolean(maintenanceState?.active) ||
    data?.settings.defaultRobotsIndex === false ||
    activePageMeta?.robotsIndex === false;
  const isNoFollow =
    isAdminRoute ||
    Boolean(maintenanceState?.active) ||
    data?.settings.defaultRobotsFollow === false ||
    activePageMeta?.robotsFollow === false;

  const jsonLdGraph =
    data && !isAdminRoute && !maintenanceState?.active && canonicalBase
      ? buildStructuredDataGraph({
          baseUrl: canonicalBase,
          pathname: seoCanonicalPath,
          profile: data.profile,
          settings: data.settings,
          identityLinks: data.identityLinks,
          programShowcases: data.programShowcases,
          pageTitle: seoTitle,
          pageDescription: seoDescription,
          pageSchemaType: activePageMeta?.schemaType,
          breadcrumbs:
            seoCanonicalPath !== '/'
              ? isBlogDetail && activePost
                ? [
                    { name: 'Home', path: '/' },
                    { name: 'Blog', path: '/blog' },
                    { name: activePost.title, path: seoCanonicalPath },
                  ]
                : isProjectDetail && activeProject
                  ? [
                      { name: 'Home', path: '/' },
                      { name: 'Projects', path: '/projects' },
                      { name: activeProject.title, path: seoCanonicalPath },
                    ]
                  : [
                      { name: 'Home', path: '/' },
                      { name: activePageMeta?.title || seoCanonicalPath.slice(1).replace(/-/g, ' '), path: seoCanonicalPath },
                    ]
              : undefined,
          blogPost: activePost,
          project: activeProject,
          speakingEvents: pathname === '/speaking' ? data.speakingEvents : undefined,
          clients: pathname === '/clients' ? data.clients : undefined,
          education: pathname === '/education' ? data.education : undefined,
        })
      : null;

  useDocumentSeo({
    title: seoTitle,
    description: seoDescription,
    ogImage: isBlogDetail
      ? activePost?.coverImageUrl || data?.settings.ogImageUrl || ''
      : isProjectDetail
        ? activeProject?.coverImageUrl || data?.settings.ogImageUrl || ''
        : activePageMeta?.ogImageUrl || activePageMeta?.bannerUrl || data?.settings.ogImageUrl || '',
    canonicalPath: seoCanonicalPath,
    canonicalUrl: seoCanonicalUrl,
    ogType: isBlogDetail || isProjectDetail ? 'article' : 'website',
    robots: `${isNoIndex ? 'noindex' : 'index'}, ${isNoFollow ? 'nofollow' : 'follow'}`,
    keywords: (activePageMeta?.editorialKeywords || []).join(', '),
    googleSiteVerification: data?.settings.googleSiteVerification || '',
    faviconUrl: data?.branding?.faviconUrl || '',
    appIconUrl: data?.branding?.appIconUrl || '',
    jsonLd: jsonLdGraph,
  });

  if (isAdminRoute) {
    return (
      <AdminDashboard
        initialPath={pathname}
        onNavigateAdminPath={(p) => navigate(p)}
        onExitToSite={() => navigate('/')}
        onPortfolioChanged={() => void loadPortfolio()}
        onAuthenticated={() => navigate(pathname === '/admin/seo' ? '/admin/seo' : '/admin')}
      />
    );
  }

  // Live Maintenance Mode enforcement (public visitors blocked by server 503 too)
  if (maintenanceState?.active && !isAdminRoute) {
    return (
      <MaintenancePage
        info={maintenanceState}
        brandName={data?.profile.fullName || 'Aryal Sahil'}
        socialLinks={data?.profile.socialLinks}
        onNavigate={navigate}
        onRetry={() => {
          setLoading(true);
          void loadPortfolio();
        }}
      />
    );
  }

  // Admin Live Preview of Maintenance Page (even while site is online)
  if (maintenancePreview && isAuthenticated && data?.maintenance) {
    return (
      <MaintenancePage
        info={data.maintenance}
        brandName={data.profile.fullName}
        socialLinks={data.profile.socialLinks}
        isPreview
        onExitPreview={() => navigate('/admin')}
        onNavigate={navigate}
      />
    );
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="border-b border-slate-200/80 dark:border-slate-800/80 h-16 px-6 flex items-center justify-between max-w-6xl mx-auto">
          <div className="h-5 w-32 rounded-md bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="hidden md:flex items-center gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-4 w-16 rounded-md bg-slate-200/80 dark:bg-slate-800/80 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-6 py-20 space-y-8">
          <div className="space-y-4 max-w-2xl">
            <div className="h-4 w-28 rounded-md bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-12 w-3/4 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-5 w-full rounded-md bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-5 w-2/3 rounded-md bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl border border-slate-200/70 dark:border-slate-800/70 bg-white dark:bg-slate-900/60 p-6 space-y-3"
              >
                <div className="h-4 w-20 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-4 w-full rounded bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-5 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-600 dark:text-amber-400 font-semibold text-lg">
            !
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Temporarily unavailable
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {loadError || 'We could not connect to the portfolio service right now. Please try again in a moment.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadPortfolio();
              }}
              className="px-5 py-2.5 text-sm font-medium rounded-xl bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2.5 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Admin login
            </button>
          </div>
        </div>
      </div>
    );
  }

  const knownStaticRoutes = [
    '/',
    '/about',
    '/google-product-expert',
    '/microsoft-student-ambassador',
    '/services',
    '/experience',
    '/education',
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
        branding={data.branding}
        socialLinks={data.socialLinks}
        pageSettings={data.pageSettings}
        navigationSettings={data.navigationSettings}
        onNavigate={navigate}
        onOpenSearch={() => setPaletteOpen(true)}
      />

      {data.maintenance?.active && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-900 dark:text-amber-200 px-6 py-2 text-xs font-medium text-center">
          Maintenance mode is currently active for public visitors — you are viewing the site via an authorized bypass.
        </div>
      )}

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
            {pathname === '/about' && (
              <AboutPage
                profile={data.profile}
                education={data.education}
                identityLinks={data.identityLinks}
                branding={data.branding}
                socialLinks={data.socialLinks}
                onNavigate={navigate}
              />
            )}
            {pathname === '/google-product-expert' && (
              <ProgramShowcasePage
                profile={data.profile}
                showcase={data.programShowcases?.googleProductExpert}
                variant="googleProductExpert"
                onNavigate={navigate}
              />
            )}
            {pathname === '/microsoft-student-ambassador' && (
              <ProgramShowcasePage
                profile={data.profile}
                showcase={data.programShowcases?.microsoftStudentAmbassador}
                variant="microsoftStudentAmbassador"
                onNavigate={navigate}
              />
            )}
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
            {pathname === '/education' && (
              <EducationPage
                education={data.education}
                certifications={data.certifications}
                onNavigate={navigate}
              />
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
                socialLinks={data.socialLinks}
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
        branding={data.branding}
        socialLinks={data.socialLinks}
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
        <ToastProvider>
          <AuthProvider>
            <PortfolioShell />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
