import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ArrowRight,
  FolderKanban,
  BookOpen,
  Briefcase,
  FileText,
  Compass,
  Sun,
  Moon,
  Download,
  GraduationCap,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import type { PublicPortfolioData } from '../../lib/dataService.ts';
import { sanitizeHref } from '../../shared/validation.ts';

interface PaletteItem {
  id: string;
  group: 'Pages' | 'Projects' | 'Articles' | 'Experience' | 'Education' | 'Actions';
  label: string;
  subtitle?: string;
  keywords?: string;
  icon: typeof Compass;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  data: PublicPortfolioData;
  onNavigate: (path: string) => void;
}

export function CommandPalette({ open, onClose, data, onNavigate }: CommandPaletteProps) {
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const go = (path: string) => {
      onClose();
      onNavigate(path);
    };
    const isAllowed = (slug: string) => {
      const found = (data.pageSettings || []).find((p) => p.slug === slug);
      return found ? found.enabled !== false : true;
    };
    const rawPages: PaletteItem[] = [
      { id: 'pg-home', group: 'Pages', label: 'Home', subtitle: 'Overview & featured work', icon: Compass, onSelect: () => go('/') },
      { id: 'pg-about', group: 'Pages', label: 'About', subtitle: 'Background & education', icon: FileText, onSelect: () => go('/about') },
      { id: 'pg-gpe', group: 'Pages', label: 'Google Product Expert', subtitle: 'Volunteer community contributions', icon: Compass, onSelect: () => go('/google-product-expert') },
      { id: 'pg-msa', group: 'Pages', label: 'Microsoft Student Ambassador', subtitle: 'Student community & tech learning', icon: Compass, onSelect: () => go('/microsoft-student-ambassador') },
      { id: 'pg-services', group: 'Pages', label: 'Services', subtitle: 'Development & community offerings', icon: Briefcase, onSelect: () => go('/services') },
      { id: 'pg-projects', group: 'Pages', label: 'Projects', subtitle: 'All published case studies', icon: FolderKanban, onSelect: () => go('/projects') },
      { id: 'pg-experience', group: 'Pages', label: 'Experience', subtitle: 'Verified roles & leadership', icon: Briefcase, onSelect: () => go('/experience') },
      { id: 'pg-education', group: 'Pages', label: 'Education', subtitle: 'Academic qualifications & institutions', icon: GraduationCap, onSelect: () => go('/education') },
      { id: 'pg-speaking', group: 'Pages', label: 'Speaking', subtitle: 'Topics, events & invitations', icon: Compass, onSelect: () => go('/speaking') },
      { id: 'pg-pricing', group: 'Pages', label: 'Pricing', subtitle: 'Service packages & quotations', icon: FileText, onSelect: () => go('/pricing') },
      { id: 'pg-clients', group: 'Pages', label: 'Clients', subtitle: 'Collaborations & testimonials', icon: Compass, onSelect: () => go('/clients') },
      { id: 'pg-coding', group: 'Pages', label: 'Coding Profiles', subtitle: 'Developer platforms & links', icon: Compass, onSelect: () => go('/coding-profiles') },
      { id: 'pg-startups', group: 'Pages', label: 'Startups', subtitle: 'Entrepreneurship & product builds', icon: FolderKanban, onSelect: () => go('/startups') },
      { id: 'pg-team', group: 'Pages', label: 'Team', subtitle: 'Approved collaborators', icon: Compass, onSelect: () => go('/team') },
      { id: 'pg-skills', group: 'Pages', label: 'Skills', subtitle: 'Technical stack & proficiency', icon: Compass, onSelect: () => go('/skills') },
    ];
    const pages: PaletteItem[] = rawPages.filter((p) => {
      const map: Record<string, string> = {
        'pg-home': '/',
        'pg-about': '/about',
        'pg-gpe': '/google-product-expert',
        'pg-msa': '/microsoft-student-ambassador',
        'pg-services': '/services',
        'pg-projects': '/projects',
        'pg-experience': '/experience',
        'pg-education': '/education',
        'pg-speaking': '/speaking',
        'pg-pricing': '/pricing',
        'pg-clients': '/clients',
        'pg-coding': '/coding-profiles',
        'pg-startups': '/startups',
        'pg-team': '/team',
        'pg-skills': '/skills',
      };
      return isAllowed(map[p.id] || '/');
    });
    if (data.settings.showCertifications && isAllowed('/certificates')) {
      pages.push({ id: 'pg-certs', group: 'Pages', label: 'Certificates', subtitle: 'Verified credentials', icon: FileText, onSelect: () => go('/certificates') });
    }
    if (data.settings.showCommunity && isAllowed('/community')) {
      pages.push({ id: 'pg-comm', group: 'Pages', label: 'Community', subtitle: 'Ambassador & volunteering work', icon: Compass, onSelect: () => go('/community') });
    }
    if (data.settings.showBlog && isAllowed('/blog')) {
      pages.push({ id: 'pg-blog', group: 'Pages', label: 'Blog', subtitle: 'Technical writing & notes', icon: BookOpen, onSelect: () => go('/blog') });
    }
    pages.push({ id: 'pg-contact', group: 'Pages', label: 'Contact', subtitle: 'Send a direct message', icon: ArrowRight, onSelect: () => go('/contact') });

    const projects: PaletteItem[] = data.projects.map((p) => ({
      id: `proj-${p.id || p.slug}`,
      group: 'Projects',
      label: p.title,
      subtitle: `${p.category} · ${p.techStack.slice(0, 3).join(', ')}`,
      keywords: `${p.summary} ${p.techStack.join(' ')}`,
      icon: FolderKanban,
      onSelect: () => go(`/projects/${p.slug}`),
    }));

    const articles: PaletteItem[] = data.settings.showBlog
      ? data.blogPosts.map((b) => ({
          id: `post-${b.id || b.slug}`,
          group: 'Articles',
          label: b.title,
          subtitle: `${b.categoryName} · ${b.readTimeMinutes} min read`,
          keywords: `${b.excerpt} ${b.tags.join(' ')}`,
          icon: BookOpen,
          onSelect: () => go(`/blog/${b.slug}`),
        }))
      : [];

    const experiences: PaletteItem[] = data.experiences.map((e) => ({
      id: `exp-${e.id || e.title}`,
      group: 'Experience',
      label: e.title,
      subtitle: e.organization,
      keywords: e.description,
      icon: Briefcase,
      onSelect: () => go('/experience'),
    }));

    const educationItems: PaletteItem[] = (data.education || []).map((edu) => ({
      id: `edu-${edu.id || edu.degree}`,
      group: 'Education',
      label: edu.degree,
      subtitle: edu.institutionName,
      keywords: [edu.fieldOfStudy, edu.specialization, edu.location].filter(Boolean).join(' '),
      icon: GraduationCap,
      onSelect: () => go('/education'),
    }));

    const actions: PaletteItem[] = [
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        subtitle: 'Toggle display theme',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
    ];

    const resumeHref = sanitizeHref(data.profile.resumeUrl);
    if (resumeHref) {
      actions.push({
        id: 'act-resume',
        group: 'Actions',
        label: 'Download Resume / CV',
        subtitle: 'Opens resume document',
        icon: Download,
        onSelect: () => {
          onClose();
          const a = document.createElement('a');
          a.href = resumeHref;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        },
      });
    }

    return [...pages, ...projects, ...articles, ...experiences, ...educationItems, ...actions];
  }, [data, onClose, onNavigate, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q) ||
        (item.keywords || '').toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-950/25 overflow-hidden palette-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, projects, articles, or actions..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded border border-slate-200 dark:border-slate-700 text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matches found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul>
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeIndex;
                const prevGroup = idx > 0 ? filtered[idx - 1].group : null;
                return (
                  <li key={item.id}>
                    {prevGroup !== item.group && (
                      <p className="px-4 pt-3 pb-1 text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
                        {item.group}
                      </p>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-slate-50'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{item.label}</p>
                        {item.subtitle && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</p>
                        )}
                      </div>
                      {active && <ArrowRight className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Use ↑ ↓ arrows to navigate, Enter to open</span>
          <span className="font-mono">⌘K</span>
        </div>
      </div>
    </div>
  );
}
