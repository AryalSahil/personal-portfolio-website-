import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import { fetchAdminBranding, fetchAdminProfile, fetchAdminSettings } from '../../lib/dataService.ts';
import type { BrandingSettings, Profile, WebsiteSettings } from '../../shared/types.ts';
import { SafeImage } from '../ui/SafeImage.tsx';

interface AssetSlot {
  label: string;
  section: string;
  url: string;
  isDoc?: boolean;
  targetTab: string;
}

export function WebsiteAssetsPanel({ onNavigateTab }: { onNavigateTab: (tab: string) => void }) {
  const [branding, setBranding] = useState<BrandingSettings | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);

  useEffect(() => {
    void Promise.all([fetchAdminBranding(), fetchAdminProfile(), fetchAdminSettings()])
      .then(([b, p, s]) => {
        setBranding(b);
        setProfile(p);
        setSettings(s);
      })
      .catch(() => {});
  }, []);

  if (!branding || !profile || !settings) {
    return <div className="p-6 text-sm text-slate-500">Loading active website assets...</div>;
  }

  const slots: AssetSlot[] = [
    { label: 'Primary Logo', section: 'Branding', url: branding.logoUrl, targetTab: 'branding' },
    { label: 'Light-Mode Logo', section: 'Branding', url: branding.lightLogoUrl, targetTab: 'branding' },
    { label: 'Dark-Mode Logo', section: 'Branding', url: branding.darkLogoUrl, targetTab: 'branding' },
    { label: 'Mobile Logo', section: 'Branding', url: branding.mobileLogoUrl, targetTab: 'branding' },
    { label: 'Favicon', section: 'Branding', url: branding.faviconUrl, targetTab: 'branding' },
    { label: 'App / Touch Icon', section: 'Branding', url: branding.appIconUrl, targetTab: 'branding' },
    { label: 'Hero Image', section: 'Branding / Home', url: branding.heroImageUrl || profile.heroImageUrl, targetTab: 'branding' },
    { label: 'About Portrait', section: 'Branding / About', url: branding.aboutImageUrl || profile.avatarUrl, targetTab: 'branding' },
    { label: 'Profile Avatar', section: 'Profile', url: profile.avatarUrl, targetTab: 'profile' },
    { label: 'Resume / CV PDF', section: 'Profile', url: profile.resumeUrl, isDoc: true, targetTab: 'profile' },
    { label: 'OpenGraph Share Image', section: 'SEO', url: settings.ogImageUrl, targetTab: 'seo' },
    { label: 'Speaker Portrait', section: 'Settings', url: settings.speakerPhotoUrl || '', targetTab: 'settings' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Website Assets</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Consolidated view of every active logo, icon, portrait, document, and social share image across the live site.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {slots.map((slot) => (
          <div key={slot.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
            <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center overflow-hidden">
              {!slot.url ? (
                <div className="flex flex-col items-center gap-1.5 text-slate-400 text-xs">
                  <ImageIcon className="w-5 h-5 opacity-60" />
                  <span>Not set</span>
                </div>
              ) : slot.isDoc ? (
                <div className="flex flex-col items-center gap-1.5 text-blue-600 dark:text-blue-400 text-xs">
                  <FileText className="w-6 h-6" />
                  <span>Document configured</span>
                </div>
              ) : (
                <SafeImage src={slot.url} alt={slot.label} containerClassName="w-full h-full" className="w-full h-full object-contain p-2" />
              )}
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{slot.label}</p>
                <p className="text-xs text-slate-500">{slot.section}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigateTab(slot.targetTab)}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Edit in {slot.section.split(' ')[0]}
                </button>
                {slot.url && (
                  <a href={slot.url} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1">
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
