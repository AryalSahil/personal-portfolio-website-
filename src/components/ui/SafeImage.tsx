import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { sanitizeHref } from '../../shared/validation.ts';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden bg-slate-100 dark:bg-slate-900',
  fallbackLabel,
  loading = 'lazy',
}: SafeImageProps) {
  const [errored, setErrored] = useState(false);
  const safeSrc = sanitizeHref(src);

  if (!safeSrc || errored) {
    return (
      <div
        className={`${containerClassName} flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-800 text-slate-500 dark:text-slate-400 p-6 text-center`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-6 h-6 opacity-60" strokeWidth={1.5} />
        {fallbackLabel && <span className="text-xs font-medium max-w-[180px] truncate">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      <img
        src={safeSrc}
        alt={alt}
        loading={loading}
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className={className}
      />
    </div>
  );
}
