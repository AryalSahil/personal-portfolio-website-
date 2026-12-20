import { Shield } from 'lucide-react';
import type { Profile, WebsiteSettings } from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';

interface SiteFooterProps {
  profile: Profile;
  settings: WebsiteSettings;
  onNavigate: (path: string) => void;
}

export function SiteFooter({ profile, settings, onNavigate }: SiteFooterProps) {
  const year = new Date().getFullYear();
  const github = sanitizeHref(profile.socialLinks?.github);
  const linkedin = sanitizeHref(profile.socialLinks?.linkedin);
  const xUrl = sanitizeHref(profile.socialLinks?.x);
  const email = profile.socialLinks?.email || settings.contactEmail;

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-200/70 dark:border-slate-800/70">
          <div className="md:col-span-5 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-base font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              {profile.fullName}
            </button>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              {profile.educationDegree} · {profile.educationInstitution}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-500">{profile.location}</p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Explore</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              <button type="button" onClick={() => onNavigate('/about')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">About</button>
              <button type="button" onClick={() => onNavigate('/projects')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Projects</button>
              <button type="button" onClick={() => onNavigate('/experience')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Experience</button>
              <button type="button" onClick={() => onNavigate('/skills')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Skills</button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">More</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              {settings.showCertifications && (
                <button type="button" onClick={() => onNavigate('/certifications')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Certifications</button>
              )}
              {settings.showCommunity && (
                <button type="button" onClick={() => onNavigate('/community')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Community</button>
              )}
              {settings.showBlog && (
                <button type="button" onClick={() => onNavigate('/blog')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Blog</button>
              )}
              <button type="button" onClick={() => onNavigate('/contact')} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer">Contact</button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Connect</p>
            <div className="flex flex-col gap-2 items-start text-sm text-slate-600 dark:text-slate-400">
              {email && (
                <a href={`mailto:${email}`} className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">Email</a>
              )}
              {github && (
                <a href={github} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">GitHub</a>
              )}
              {linkedin && (
                <a href={linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">LinkedIn</a>
              )}
              {xUrl && (
                <a href={xUrl} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">X</a>
              )}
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
