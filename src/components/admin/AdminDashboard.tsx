import { useState, useEffect, type FormEvent } from 'react';
import {
  LayoutDashboard,
  User,
  FileText,
  Briefcase,
  FolderKanban,
  Award,
  Cpu,
  Users,
  BookOpen,
  Tags,
  Inbox,
  Image as ImageIcon,
  Globe,
  Settings,
  Bell,
  History,
  Shield,
  LogOut,
  ArrowLeft,
  Sun,
  Moon,
  Menu,
  X,
  Lock,
  Eye,
  EyeOff,
  Wrench,
  Mic,
  CalendarDays,
  CreditCard,
  Building2,
  MessageSquareQuote,
  Code2,
  Rocket,
  UserPlus,
  LayoutList,
  Activity,
  ShieldAlert,
  Palette,
  Share2,
  SlidersHorizontal,
  Layers,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { AdminOverview } from './AdminOverview.tsx';
import { ProfileManagerPanel, SettingsAndSeoPanel } from './ProfileAndSettingsPanels.tsx';
import { ContentCrudPanel } from './ContentCrudPanels.tsx';
import { PageAndNavManagerPanel } from './PageAndNavManagerPanel.tsx';
import { MaintenancePanel } from './MaintenancePanel.tsx';
import { SystemHealthPanel } from './SystemHealthPanel.tsx';
import { SeoDashboardPanel } from './SeoDashboardPanel.tsx';
import { MediaLibraryPanel } from './MediaLibraryPanel.tsx';
import { BrandingPanel } from './BrandingPanel.tsx';
import { SocialLinksPanel } from './SocialLinksPanel.tsx';
import { UploadSettingsPanel } from './UploadSettingsPanel.tsx';
import { WebsiteAssetsPanel } from './WebsiteAssetsPanel.tsx';
import { EducationManagerPanel } from './EducationManagerPanel.tsx';
import {
  ContactMessagesPanel,
  NotificationsPanel,
  AuditLogsPanel,
  AdminSecurityPanel,
} from './OperationsPanels.tsx';

type AdminTab =
  | 'overview'
  | 'pages'
  | 'profile'
  | 'about'
  | 'services'
  | 'experiences'
  | 'education'
  | 'speakingTopics'
  | 'speakingEvents'
  | 'pricingPackages'
  | 'clients'
  | 'testimonials'
  | 'projects'
  | 'certifications'
  | 'codingProfiles'
  | 'startups'
  | 'teamMembers'
  | 'skills'
  | 'community'
  | 'blog'
  | 'categories'
  | 'messages'
  | 'media'
  | 'branding'
  | 'socialLinks'
  | 'websiteAssets'
  | 'uploadSettings'
  | 'seo'
  | 'settings'
  | 'maintenance'
  | 'health'
  | 'notifications'
  | 'audit'
  | 'security';

const NAV_GROUPS = [
  {
    heading: 'Overview',
    items: [
      { id: 'overview' as AdminTab, label: 'Dashboard', icon: LayoutDashboard },
      { id: 'pages' as AdminTab, label: 'Pages & Nav', icon: LayoutList },
    ],
  },
  {
    heading: 'Brand & Services',
    items: [
      { id: 'profile' as AdminTab, label: 'Profile', icon: User },
      { id: 'about' as AdminTab, label: 'About', icon: FileText },
      { id: 'services' as AdminTab, label: 'Services', icon: Wrench },
      { id: 'pricingPackages' as AdminTab, label: 'Pricing', icon: CreditCard },
      { id: 'speakingTopics' as AdminTab, label: 'Speaking Topics', icon: Mic },
      { id: 'speakingEvents' as AdminTab, label: 'Speaking Events', icon: CalendarDays },
      { id: 'clients' as AdminTab, label: 'Clients', icon: Building2 },
      { id: 'testimonials' as AdminTab, label: 'Testimonials', icon: MessageSquareQuote },
    ],
  },
  {
    heading: 'Portfolio & Ventures',
    items: [
      { id: 'experiences' as AdminTab, label: 'Experience', icon: Briefcase },
      { id: 'education' as AdminTab, label: 'Education Management', icon: GraduationCap },
      { id: 'projects' as AdminTab, label: 'Projects', icon: FolderKanban },
      { id: 'startups' as AdminTab, label: 'Startups', icon: Rocket },
      { id: 'teamMembers' as AdminTab, label: 'Team', icon: UserPlus },
      { id: 'certifications' as AdminTab, label: 'Certificates', icon: Award },
      { id: 'codingProfiles' as AdminTab, label: 'Coding Profiles', icon: Code2 },
      { id: 'skills' as AdminTab, label: 'Skills', icon: Cpu },
      { id: 'community' as AdminTab, label: 'Community', icon: Users },
      { id: 'blog' as AdminTab, label: 'Blog Posts', icon: BookOpen },
      { id: 'categories' as AdminTab, label: 'Blog Categories', icon: Tags },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { id: 'messages' as AdminTab, label: 'Inbox', icon: Inbox },
      { id: 'media' as AdminTab, label: 'Media Library', icon: ImageIcon },
      { id: 'websiteAssets' as AdminTab, label: 'Website Assets', icon: Layers },
      { id: 'notifications' as AdminTab, label: 'Notifications', icon: Bell },
      { id: 'audit' as AdminTab, label: 'Audit Logs', icon: History },
    ],
  },
  {
    heading: 'System',
    items: [
      { id: 'branding' as AdminTab, label: 'Branding & Appearance', icon: Palette },
      { id: 'socialLinks' as AdminTab, label: 'Social Links', icon: Share2 },
      { id: 'uploadSettings' as AdminTab, label: 'Upload Settings', icon: SlidersHorizontal },
      { id: 'seo' as AdminTab, label: 'SEO & Sharing', icon: Globe },
      { id: 'settings' as AdminTab, label: 'Settings', icon: Settings },
      { id: 'maintenance' as AdminTab, label: 'Maintenance', icon: ShieldAlert },
      { id: 'health' as AdminTab, label: 'System Health', icon: Activity },
      { id: 'security' as AdminTab, label: 'Security', icon: Shield },
    ],
  },
];

export function AdminDashboard({
  initialPath = '/admin',
  onNavigateAdminPath,
  onExitToSite,
  onPortfolioChanged,
  onAuthenticated,
}: {
  initialPath?: string;
  onNavigateAdminPath?: (path: string) => void;
  onExitToSite: () => void;
  onPortfolioChanged: () => void;
  onAuthenticated?: () => void;
}) {
  const {
    authReady,
    isAuthenticated,
    setupRequired,
    adminLabel,
    submitting,
    authError,
    login,
    setupPassword,
    logout,
    clearError,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<AdminTab>(
    initialPath === '/admin/seo' ? 'seo' : 'overview',
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (initialPath === '/admin/seo') {
      setActiveTab('seo');
    }
  }, [initialPath]);

  // Password-only login state (never persisted anywhere)
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    const ok = setupRequired ? await setupPassword(password) : await login(password);
    if (ok) {
      setPassword('');
      setShowPassword(false);
      onAuthenticated?.();
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-7 h-7 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-600 dark:border-t-blue-400 animate-spin" />
          <p className="text-sm text-slate-600 dark:text-slate-400">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-blue-50/40 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 px-6 py-12">
        <div className="max-w-md w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm shadow-xl shadow-slate-900/5 dark:shadow-black/30 p-8 sm:p-9 space-y-7">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-blue-600/20 border border-slate-800 dark:border-blue-500/30 flex items-center justify-center text-white dark:text-blue-400">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400">
                Private Administration
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {setupRequired ? 'Set Admin Password' : 'Admin Access'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {setupRequired
                  ? 'Create a strong password (at least 8 characters) to lock and access your private dashboard.'
                  : 'Enter your administrator password to manage portfolio content and settings.'}
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="space-y-2">
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {setupRequired ? 'New admin password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authError) clearError();
                  }}
                  placeholder={setupRequired ? 'Minimum 8 characters' : 'Enter password'}
                  disabled={submitting}
                  className="w-full pl-4 pr-11 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 dark:focus:border-blue-500 transition-colors disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || password.length === 0}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-55 disabled:cursor-not-allowed text-sm font-medium shadow-sm transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && (
                <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              )}
              <span>
                {submitting
                  ? setupRequired
                    ? 'Saving password...'
                    : 'Signing in...'
                  : setupRequired
                    ? 'Save Password & Enter'
                    : 'Login'}
              </span>
            </button>
          </form>

          <div className="pt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={onExitToSite}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to public portfolio</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const actor = { uid: 'primary-admin', email: adminLabel };
  const canWrite = true;
  const activeLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label || 'Dashboard';

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
    if (onNavigateAdminPath) {
      onNavigateAdminPath(tab === 'seo' ? '/admin/seo' : '/admin');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExitToSite}
            className="text-sm font-semibold tracking-tight cursor-pointer truncate"
          >
            Aryal Sahil CMS
          </button>
          <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">Admin</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold text-slate-400">{group.heading}</p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <button
            type="button"
            onClick={onExitToSite}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Public Site</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-semibold">Aryal Sahil CMS</span>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1.5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">{group.heading}</p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium ${activeTab === item.id ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400'}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full text-left px-3 py-2 text-xs font-medium text-red-600"
              >
                Log Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
              Admin <span className="mx-1.5">/</span>{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">{activeLabel}</span>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">{adminLabel}</span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverview
              actor={actor}
              canWrite={canWrite}
              onNavigateTab={(t) => setActiveTab(t as AdminTab)}
              onPortfolioChanged={onPortfolioChanged}
            />
          )}
          {activeTab === 'pages' && (
            <PageAndNavManagerPanel actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'profile' && (
            <ProfileManagerPanel mode="profile" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />
          )}
          {activeTab === 'about' && (
            <ProfileManagerPanel mode="about" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />
          )}
          {activeTab === 'services' && (
            <ContentCrudPanel moduleKey="services" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'speakingTopics' && (
            <ContentCrudPanel moduleKey="speakingTopics" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'speakingEvents' && (
            <ContentCrudPanel moduleKey="speakingEvents" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'pricingPackages' && (
            <ContentCrudPanel moduleKey="pricingPackages" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'clients' && (
            <ContentCrudPanel moduleKey="clients" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'testimonials' && (
            <ContentCrudPanel moduleKey="testimonials" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'codingProfiles' && (
            <ContentCrudPanel moduleKey="codingProfiles" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'startups' && (
            <ContentCrudPanel moduleKey="startups" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'teamMembers' && (
            <ContentCrudPanel moduleKey="teamMembers" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'experiences' && (
            <ContentCrudPanel moduleKey="experiences" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'education' && (
            <EducationManagerPanel actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'projects' && (
            <ContentCrudPanel moduleKey="projects" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'certifications' && (
            <ContentCrudPanel moduleKey="certifications" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'skills' && (
            <ContentCrudPanel moduleKey="skills" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'community' && (
            <ContentCrudPanel moduleKey="communityActivities" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'blog' && (
            <ContentCrudPanel moduleKey="blogPosts" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'categories' && (
            <ContentCrudPanel moduleKey="blogCategories" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'messages' && <ContactMessagesPanel actor={actor} canWrite={canWrite} />}
          {activeTab === 'media' && <MediaLibraryPanel actor={actor} canWrite={canWrite} />}
          {activeTab === 'websiteAssets' && (
            <WebsiteAssetsPanel onNavigateTab={(t) => selectTab(t as AdminTab)} />
          )}
          {activeTab === 'branding' && (
            <BrandingPanel canWrite={canWrite} onSaved={onPortfolioChanged} />
          )}
          {activeTab === 'socialLinks' && (
            <SocialLinksPanel actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'uploadSettings' && <UploadSettingsPanel canWrite={canWrite} />}
          {activeTab === 'seo' && (
            <SeoDashboardPanel actor={actor} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'settings' && (
            <SettingsAndSeoPanel mode="settings" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />
          )}
          {activeTab === 'maintenance' && (
            <MaintenancePanel onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'health' && <SystemHealthPanel />}
          {activeTab === 'notifications' && <NotificationsPanel actor={actor} canWrite={canWrite} />}
          {activeTab === 'audit' && <AuditLogsPanel />}
          {activeTab === 'security' && <AdminSecurityPanel />}
        </main>
      </div>
    </div>
  );
}
