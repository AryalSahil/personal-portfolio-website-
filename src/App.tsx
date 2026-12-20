import { useEffect, useState, useCallback } from 'react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { usePathname } from './lib/router.ts';
import { useDocumentSeo } from './hooks/useDocumentSeo.ts';
import { fetchPublicPortfolio, type PublicPortfolioData } from './lib/dataService.ts';
import {
  INITIAL_PROFILE,
  INITIAL_SETTINGS,
  INITIAL_EXPERIENCES,
  INITIAL_PROJECTS,
  INITIAL_SKILLS,
  INITIAL_COMMUNITY,
  INITIAL_BLOG_CATEGORIES,
  INITIAL_BLOG_POSTS,
} from './shared/seedData.ts';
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

const BASELINE_DATA: PublicPortfolioData = {
  profile: INITIAL_PROFILE,
  settings: INITIAL_SETTINGS,
  experiences: INITIAL_EXPERIENCES.map((e, i) => ({ ...e, id: `starter-exp-${i}` })),
  projects: INITIAL_PROJECTS.map((p, i) => ({ ...p, id: `starter-proj-${i}` })),
  certifications: [],
  skills: INITIAL_SKILLS.map((s, i) => ({ ...s, id: `starter-skill-${i}` })),
  communityActivities: INITIAL_COMMUNITY.map((c, i) => ({ ...c, id: `starter-comm-${i}` })),
  blogCategories: INITIAL_BLOG_CATEGORIES.map((c, i) => ({ ...c, id: `starter-cat-${i}` })),
  blogPosts: INITIAL_BLOG_POSTS.map((p, i) => ({ ...p, id: `starter-post-${i}` })),
};

function PortfolioShell() {
  const { pathname, navigate } = usePathname();
  const [data, setData] = useState<PublicPortfolioData>(BASELINE_DATA);
  const [loading, setLoading] = useState(true);

  const loadPortfolio = useCallback(async () => {
    try {
      const fresh = await fetchPublicPortfolio();
      setData(fresh);
    } catch {
      // Keep verified baseline content on transient offline failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isBlogDetail = pathname.startsWith('/blog/') && pathname.length > '/blog/'.length;
  const activeSlug = isBlogDetail ? pathname.slice('/blog/'.length).replace(/\/$/, '') : '';
  const activePost = isBlogDetail ? data.blogPosts.find((p) => p.slug === activeSlug) : undefined;

  const routeTitles: Record<string, string> = {
    '/': data.settings.siteTitle,
    '/about': `About — ${data.profile.fullName}`,
    '/experience': `Experience — ${data.profile.fullName}`,
    '/projects': `Projects — ${data.profile.fullName}`,
    '/certifications': `Certifications — ${data.profile.fullName}`,
    '/skills': `Skills — ${data.profile.fullName}`,
    '/community': `Community — ${data.profile.fullName}`,
    '/blog': `Blog — ${data.profile.fullName}`,
    '/contact': `Contact — ${data.profile.fullName}`,
    '/admin': `Admin Dashboard — ${data.profile.fullName}`,
  };

  useDocumentSeo({
    title: isBlogDetail
      ? activePost?.seoTitle || `${activePost?.title || 'Article'} — ${data.profile.fullName}`
      : routeTitles[pathname] || data.settings.siteTitle,
    description: isBlogDetail
      ? activePost?.seoDescription || activePost?.excerpt || data.settings.metaDescription
      : data.settings.metaDescription,
    ogImage: isBlogDetail ? activePost?.coverImageUrl || data.settings.ogImageUrl : data.settings.ogImageUrl,
    canonicalPath: pathname,
  });

  if (isAdminRoute) {
    return (
      <AdminDashboard
        onExitToSite={() => navigate('/')}
        onPortfolioChanged={() => void loadPortfolio()}
      />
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
        {loading && (
          <div className="h-0.5 w-full bg-blue-600/20 overflow-hidden" aria-hidden="true">
            <div className="h-full w-1/3 bg-blue-600 animate-pulse" />
          </div>
        )}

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
          <SpeedInsights />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
