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
import { ContactPage } from './components/public/ContactPage.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';

function PortfolioShell() {
  const { pathname, navigate } = usePathname();
  const [data, setData] = useState<PublicPortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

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

  const fallbackTitle = data?.settings.siteTitle || 'Aryal Sahil';
  const fallbackName = data?.profile.fullName || 'Aryal Sahil';

  const routeTitles: Record<string, string> = {
    '/': fallbackTitle,
    '/about': `About — ${fallbackName}`,
    '/experience': `Experience — ${fallbackName}`,
    '/projects': `Projects — ${fallbackName}`,
    '/certifications': `Certifications — ${fallbackName}`,
    '/skills': `Skills — ${fallbackName}`,
    '/community': `Community — ${fallbackName}`,
    '/blog': `Blog — ${fallbackName}`,
    '/contact': `Contact — ${fallbackName}`,
    '/admin': `Admin Dashboard — ${fallbackName}`,
  };

  useDocumentSeo({
    title: isBlogDetail
      ? activePost?.seoTitle || `${activePost?.title || 'Article'} — ${fallbackName}`
      : routeTitles[pathname] || fallbackTitle,
    description: isBlogDetail
      ? activePost?.seoDescription || activePost?.excerpt || data?.settings.metaDescription || ''
      : data?.settings.metaDescription || '',
    ogImage: isBlogDetail ? activePost?.coverImageUrl || data?.settings.ogImageUrl || '' : data?.settings.ogImageUrl || '',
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SiteHeader
        brandName={data.profile.fullName}
        pathname={pathname}
        settings={data.settings}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {pathname === '/' && <HomePage data={data} onNavigate={navigate} />}
        {pathname === '/about' && <AboutPage profile={data.profile} />}
        {pathname === '/experience' && <ExperiencePage experiences={data.experiences} />}
        {pathname === '/projects' && <ProjectsPage projects={data.projects} />}
        {pathname === '/certifications' && <CertificationsPage certifications={data.certifications} />}
        {pathname === '/skills' && <SkillsPage skills={data.skills} />}
        {pathname === '/community' && <CommunityPage activities={data.communityActivities} />}
        {pathname === '/blog' && (
          <BlogListPage posts={data.blogPosts} categories={data.blogCategories} onNavigate={navigate} />
        )}
        {isBlogDetail && <BlogDetailPage post={activePost} onNavigate={navigate} />}
        {pathname === '/contact' && <ContactPage profile={data.profile} settings={data.settings} />}
        {![
          '/',
          '/about',
          '/experience',
          '/projects',
          '/certifications',
          '/skills',
          '/community',
          '/blog',
          '/contact',
        ].includes(pathname) &&
          !isBlogDetail && (
            <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
              <h1 className="text-3xl font-semibold text-slate-900 dark:text-slate-100">Page not found</h1>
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
      </main>

      <SiteFooter profile={data.profile} settings={data.settings} onNavigate={navigate} />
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
