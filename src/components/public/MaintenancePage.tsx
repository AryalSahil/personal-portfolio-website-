import { useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  Clock,
  Rocket,
  Sparkles,
  Mail,
  Sun,
  Moon,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { sanitizeHref } from '../../shared/validation.ts';
import type { PublicMaintenanceInfo, SocialLinks } from '../../shared/types.ts';

function computeRemainingParts(targetIso: string | undefined, nowMs: number) {
  if (!targetIso) return null;
  const targetMs = new Date(targetIso).getTime();
  if (!Number.isFinite(targetMs) || targetMs <= nowMs) return null;
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds };
}

function MaintenanceIllustration({
  style,
  imageUrl,
  altText,
}: {
  style: PublicMaintenanceInfo['illustrationStyle'];
  imageUrl?: string;
  altText: string;
}) {
  const safeCustom = sanitizeHref(imageUrl);
  if (style === 'custom' && safeCustom) {
    return (
      <div className="mx-auto w-44 h-44 sm:w-52 sm:h-52 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80">
        <img src={safeCustom} alt={altText} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (style === 'minimal') {
    return (
      <div className="mx-auto w-16 h-16 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm">
        <Sparkles className="w-7 h-7 text-blue-600 dark:text-blue-400" />
      </div>
    );
  }

  if (style === 'clock') {
    return (
      <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-blue-200/70 dark:border-blue-500/30 animate-ping opacity-30" />
        <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xl shadow-blue-600/20">
          <Clock className="w-9 h-9" />
        </div>
      </div>
    );
  }

  if (style === 'rocket') {
    return (
      <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
        <div className="absolute inset-2 rounded-full bg-blue-500/10 blur-xl" />
        <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-900 to-blue-700 dark:from-blue-600 dark:to-indigo-600 text-white flex items-center justify-center shadow-xl">
          <Rocket className="w-9 h-9" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
      <div className="absolute inset-2 rounded-full bg-blue-500/10 blur-xl" />
      <div className="relative w-20 h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-blue-400 flex items-center justify-center shadow-xl shadow-slate-900/5 dark:shadow-black/30">
        <Wrench className="w-9 h-9" />
      </div>
    </div>
  );
}

export function MaintenancePage({
  info,
  brandName = 'Aryal Sahil',
  socialLinks,
  isPreview = false,
  onExitPreview,
  onNavigate,
  onRetry,
}: {
  info: PublicMaintenanceInfo;
  brandName?: string;
  socialLinks?: SocialLinks;
  isPreview?: boolean;
  onExitPreview?: () => void;
  onNavigate: (path: string) => void;
  onRetry?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const showTimer = Boolean(info.showCountdown && info.scheduledEndAt);

  useEffect(() => {
    if (!showTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [showTimer]);

  const remaining = useMemo(
    () => (showTimer ? computeRemainingParts(info.scheduledEndAt, nowMs) : null),
    [showTimer, info.scheduledEndAt, nowMs],
  );

  // If countdown hits zero while the visitor is waiting, automatically re-check server state
  useEffect(() => {
    if (showTimer && info.scheduledEndAt && onRetry && !isPreview) {
      const targetMs = new Date(info.scheduledEndAt).getTime();
      if (Number.isFinite(targetMs) && nowMs >= targetMs && nowMs - targetMs < 4000) {
        onRetry();
      }
    }
  }, [nowMs, showTimer, info.scheduledEndAt, onRetry, isPreview]);

  const safeLogo = sanitizeHref(info.logoUrl);
  const safeBg = sanitizeHref(info.backgroundImageUrl);
  const safeEmail = info.contactEmail?.trim();
  const formattedReopen = useMemo(() => {
    if (!info.scheduledEndAt) return '';
    const d = new Date(info.scheduledEndAt);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }, [info.scheduledEndAt]);

  const socialEntries = useMemo(() => {
    if (!socialLinks) return [];
    const list: Array<{ label: string; href: string }> = [];
    const add = (label: string, raw?: string) => {
      const href = sanitizeHref(raw);
      if (href) list.push({ label, href });
    };
    add('GitHub', socialLinks.github);
    add('LinkedIn', socialLinks.linkedin);
    add('X', socialLinks.x);
    add('Website', socialLinks.website);
    return list;
  }, [socialLinks]);

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 overflow-hidden">
      {/* Optional custom background image */}
      {safeBg ? (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-15 dark:opacity-20"
            style={{ backgroundImage: `url("${safeBg}")` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-slate-50/85 via-slate-50/92 to-slate-50 dark:from-slate-950/80 dark:via-slate-950/90 dark:to-slate-950"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.08),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.14),transparent_60%)]"
        />
      )}

      {isPreview && (
        <div className="relative z-20 bg-amber-500 text-slate-950 px-4 py-2.5 text-xs sm:text-sm font-medium flex flex-wrap items-center justify-center gap-3">
          <span>Maintenance Mode Preview — visitors will see this screen when active.</span>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950 text-white text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit Preview</span>
            </button>
          )}
        </div>
      )}

      <header className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {safeLogo ? (
            <img
              src={safeLogo}
              alt={brandName}
              className="h-9 w-9 rounded-lg object-cover border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            />
          ) : (
            <div className="h-9 w-9 rounded-lg bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center text-sm font-semibold">
              {brandName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {brandName}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-10 sm:py-16">
        <div className="page-enter max-w-2xl w-full text-center space-y-8">
          <MaintenanceIllustration
            style={info.illustrationStyle}
            imageUrl={info.illustrationUrl}
            altText={`${brandName} maintenance illustration`}
          />

          <div className="space-y-4">
            {info.announcement && (
              <p className="inline-block text-xs font-medium tracking-wide uppercase text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 px-3.5 py-1.5 rounded-full">
                {info.announcement}
              </p>
            )}
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
              {info.heading || "We'll Be Back Soon"}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
              {info.message}
            </p>
            {info.description && (
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
                {info.description}
              </p>
            )}
          </div>

          {remaining && (
            <div className="space-y-3 pt-1">
              <p className="text-xs font-medium uppercase tracking-widest text-slate-500 dark:text-slate-400">
                Estimated Time Remaining
              </p>
              <div className="grid grid-cols-4 gap-3 sm:gap-4 max-w-md mx-auto">
                {[
                  { label: 'Days', value: remaining.days },
                  { label: 'Hours', value: remaining.hours },
                  { label: 'Minutes', value: remaining.minutes },
                  { label: 'Seconds', value: remaining.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-3 py-4 shadow-sm"
                  >
                    <div className="text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {String(unit.value).padStart(2, '0')}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
              {formattedReopen && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Expected reopening: <span className="font-medium text-slate-700 dark:text-slate-200">{formattedReopen}</span>
                </p>
              )}
            </div>
          )}

          {!remaining && formattedReopen && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Expected reopening: <span className="font-medium text-slate-700 dark:text-slate-200">{formattedReopen}</span>
            </p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {safeEmail && (
              <a
                href={`mailto:${encodeURIComponent(safeEmail)}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-sm font-medium transition-colors shadow-sm"
              >
                <Mail className="w-4 h-4" />
                <span>{safeEmail}</span>
              </a>
            )}
            {onRetry && !isPreview && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Check Status</span>
              </button>
            )}
          </div>

          {info.contactNote && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{info.contactNote}</p>
          )}

          {socialEntries.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
              {socialEntries.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800/70">
        <span>© {new Date().getFullYear()} {brandName}</span>
        <button
          type="button"
          onClick={() => onNavigate('/admin')}
          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Administrator Sign In</span>
        </button>
      </footer>
    </div>
  );
}
