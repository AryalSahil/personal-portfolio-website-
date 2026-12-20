import { useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { AdminOverview } from './AdminOverview.tsx';
import { ProfileManagerPanel, SettingsAndSeoPanel } from './ProfileAndSettingsPanels.tsx';
import { ContentCrudPanel } from './ContentCrudPanels.tsx';
import {
  ContactMessagesPanel,
  MediaLibraryPanel,
  NotificationsPanel,
  AuditLogsPanel,
  AdminUsersPanel,
} from './OperationsPanels.tsx';

type AdminTab =
  | 'overview'
  | 'profile'
  | 'about'
  | 'experiences'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'community'
  | 'blog'
  | 'categories'
  | 'messages'
  | 'media'
  | 'seo'
  | 'settings'
  | 'notifications'
  | 'audit'
  | 'admins';

const NAV_GROUPS = [
  {
    heading: 'Overview',
    items: [{ id: 'overview' as AdminTab, label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    heading: 'Portfolio Content',
    items: [
      { id: 'profile' as AdminTab, label: 'Profile', icon: User },
      { id: 'about' as AdminTab, label: 'About', icon: FileText },
      { id: 'experiences' as AdminTab, label: 'Experience', icon: Briefcase },
      { id: 'projects' as AdminTab, label: 'Projects', icon: FolderKanban },
      { id: 'certifications' as AdminTab, label: 'Certifications', icon: Award },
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
      { id: 'notifications' as AdminTab, label: 'Notifications', icon: Bell },
      { id: 'audit' as AdminTab, label: 'Audit Logs', icon: History },
    ],
  },
  {
    heading: 'System',
    items: [
      { id: 'seo' as AdminTab, label: 'SEO', icon: Globe },
      { id: 'settings' as AdminTab, label: 'Settings', icon: Settings },
      { id: 'admins' as AdminTab, label: 'Admin Roles', icon: Shield },
    ],
  },
];

export function AdminDashboard({
  onExitToSite,
  onPortfolioChanged,
}: {
  onExitToSite: () => void;
  onPortfolioChanged: () => void;
}) {
  const { user, authReady, isAuthorizedAdmin, adminRole, canWrite, isSuperAdmin, authError, signIn, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!user || !isAuthorizedAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Private Administration</p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Admin Sign In
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Access is verified server-side and restricted to authorized administrators.
            </p>
          </div>

          {authError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          {user && !isAuthorizedAdmin && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-800 dark:text-amber-300 space-y-2">
              <p>Signed in as <strong>{user.email}</strong>, which is not authorized for admin access.</p>
              <button type="button" onClick={() => void signOut()} className="underline text-xs font-medium cursor-pointer">
                Sign out and switch account
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signIn()}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:opacity-90 text-sm font-medium transition-opacity cursor-pointer"
          >
            Continue with Google
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Google Sign-In is enabled by default. Email/password authentication can be activated anytime in your Firebase Console under Authentication &gt; Sign-in method.
          </p>

          <button
            type="button"
            onClick={onExitToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to public portfolio</span>
          </button>
        </div>
      </div>
    );
  }

  const actor = { uid: user.uid, email: user.email || '' };
  const activeLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label || 'Dashboard';

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button type="button" onClick={onExitToSite} className="text-sm font-semibold tracking-tight cursor-pointer">
            Aryal Sahil CMS
          </button>
          <span className="text-[11px] font-mono text-slate-500">{adminRole}</span>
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
            onClick={() => void signOut()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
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
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1.5"><X className="w-5 h-5" /></button>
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
              <button type="button" onClick={() => void signOut()} className="w-full text-left px-3 py-2 text-xs font-medium text-red-600">Sign Out</button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
              Admin <span className="mx-1.5">/</span> <span className="font-medium text-slate-900 dark:text-slate-100">{activeLabel}</span>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">{user.email}</span>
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
            <AdminOverview actor={actor} canWrite={canWrite} onNavigateTab={(t) => setActiveTab(t as AdminTab)} onPortfolioChanged={onPortfolioChanged} />
          )}
          {activeTab === 'profile' && <ProfileManagerPanel mode="profile" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />}
          {activeTab === 'about' && <ProfileManagerPanel mode="about" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />}
          {activeTab === 'experiences' && <ContentCrudPanel moduleKey="experiences" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'projects' && <ContentCrudPanel moduleKey="projects" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'certifications' && <ContentCrudPanel moduleKey="certifications" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'skills' && <ContentCrudPanel moduleKey="skills" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'community' && <ContentCrudPanel moduleKey="communityActivities" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'blog' && <ContentCrudPanel moduleKey="blogPosts" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'categories' && <ContentCrudPanel moduleKey="blogCategories" actor={actor} canWrite={canWrite} onPortfolioChanged={onPortfolioChanged} />}
          {activeTab === 'messages' && <ContactMessagesPanel actor={actor} canWrite={canWrite} />}
          {activeTab === 'media' && <MediaLibraryPanel actor={actor} canWrite={canWrite} />}
          {activeTab === 'seo' && <SettingsAndSeoPanel mode="seo" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />}
          {activeTab === 'settings' && <SettingsAndSeoPanel mode="settings" actor={actor} canWrite={canWrite} onSaved={onPortfolioChanged} />}
          {activeTab === 'notifications' && <NotificationsPanel actor={actor} canWrite={canWrite} />}
          {activeTab === 'audit' && <AuditLogsPanel />}
          {activeTab === 'admins' && <AdminUsersPanel actor={actor} isSuperAdmin={isSuperAdmin} />}
        </main>
      </div>
    </div>
  );
}
