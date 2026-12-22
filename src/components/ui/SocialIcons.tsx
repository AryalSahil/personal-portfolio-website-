import {
  Github,
  Linkedin,
  Instagram,
  Facebook,
  Youtube,
  Globe,
  Mail,
  Link2,
  Code2,
  Award,
  MessageCircle,
  Send,
  BookOpen,
  Terminal,
  Cpu,
} from 'lucide-react';
import type { SocialLinkItem, SocialPlatformKey } from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';

function XBrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function SocialPlatformIcon({
  icon,
  className = 'w-4 h-4',
}: {
  icon: SocialPlatformKey | 'globe' | 'mail' | 'link' | 'code' | 'award' | 'message';
  className?: string;
}) {
  switch (icon) {
    case 'github':
      return <Github className={className} />;
    case 'linkedin':
      return <Linkedin className={className} />;
    case 'instagram':
      return <Instagram className={className} />;
    case 'x':
      return <XBrandIcon className={className} />;
    case 'facebook':
      return <Facebook className={className} />;
    case 'youtube':
      return <Youtube className={className} />;
    case 'discord':
    case 'whatsapp':
    case 'message':
      return <MessageCircle className={className} />;
    case 'telegram':
      return <Send className={className} />;
    case 'medium':
    case 'devto':
    case 'hashnode':
      return <BookOpen className={className} />;
    case 'stackoverflow':
    case 'leetcode':
    case 'codeforces':
    case 'hackerrank':
    case 'code':
      return <Code2 className={className} />;
    case 'kaggle':
      return <Terminal className={className} />;
    case 'google_developer':
    case 'microsoft_learn':
    case 'award':
      return <Award className={className} />;
    case 'email':
    case 'mail':
      return <Mail className={className} />;
    case 'link':
      return <Link2 className={className} />;
    case 'custom':
      return <Cpu className={className} />;
    case 'website':
    case 'globe':
    default:
      return <Globe className={className} />;
  }
}

export function SocialLinksStrip({
  links,
  placement,
  variant = 'icons',
  className = '',
}: {
  links: SocialLinkItem[];
  placement: 'header' | 'hero' | 'about' | 'contact' | 'footer';
  variant?: 'icons' | 'list' | 'compact';
  className?: string;
}) {
  const filtered = [...links]
    .filter((item) => {
      if (!item.enabled) return false;
      const safeUrl = sanitizeHref(item.url);
      if (!safeUrl) return false;
      if (placement === 'header') return item.showInHeader;
      if (placement === 'hero') return item.showInHero;
      if (placement === 'about') return item.showInAbout;
      if (placement === 'contact') return item.showInContact;
      return item.showInFooter;
    })
    .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));

  if (filtered.length === 0) return null;

  if (variant === 'list') {
    return (
      <div className={`flex flex-col gap-2 items-start ${className}`}>
        {filtered.map((item) => {
          const safeUrl = sanitizeHref(item.url)!;
          const isExternal = item.openInNewTab && !safeUrl.startsWith('mailto:');
          return (
            <a
              key={item.id || `${item.platform}-${item.url}`}
              href={safeUrl}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              aria-label={item.ariaLabel || item.label}
              title={item.ariaLabel || item.label}
              className="group inline-flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              <SocialPlatformIcon
                icon={item.icon || item.platform}
                className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-transform duration-150 group-hover:-translate-y-0.5 shrink-0"
              />
              <span>{item.label}</span>
            </a>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {filtered.map((item) => {
        const safeUrl = sanitizeHref(item.url)!;
        const isExternal = item.openInNewTab && !safeUrl.startsWith('mailto:');
        return (
          <a
            key={item.id || `${item.platform}-${item.url}`}
            href={safeUrl}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            aria-label={item.ariaLabel || item.label}
            title={item.label}
            className={`group inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-700/70 transition-all duration-150 hover:-translate-y-0.5 ${
              variant === 'compact' ? 'w-8 h-8' : 'w-9 h-9'
            }`}
          >
            <SocialPlatformIcon
              icon={item.icon || item.platform}
              className={variant === 'compact' ? 'w-3.5 h-3.5' : 'w-4 h-4'}
            />
          </a>
        );
      })}
    </div>
  );
}
