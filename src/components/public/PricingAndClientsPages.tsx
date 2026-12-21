import { ArrowRight, Check, ExternalLink, Quote, Globe, Sparkles } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import type {
  PricingPackage,
  ClientItem,
  TestimonialItem,
  PageSetting,
} from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';

const TIER_LABELS: Record<PricingPackage['tier'], string> = {
  basic: 'Basic',
  professional: 'Professional',
  premium: 'Premium',
  enterprise: 'Enterprise',
};

export function PricingPage({
  packages,
  pageMeta,
  onNavigate,
}: {
  packages: PricingPackage[];
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  const standardPackages = packages.filter((p) => p.tier !== 'enterprise' && !p.isCustomQuote);
  const customPackages = packages.filter((p) => p.tier === 'enterprise' || p.isCustomQuote);

  const handleEnquire = (pkg: PricingPackage) => {
    onNavigate(`/contact?subject=${encodeURIComponent(`Pricing Enquiry: ${pkg.name}`)}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-14 page-enter">
      <div>
        <Breadcrumbs
          items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Pricing' }]}
          onNavigate={onNavigate}
        />
        <div className="space-y-4 max-w-2xl border-b border-slate-200 dark:border-slate-800 pb-10">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Transparent Engagement Tiers
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {pageMeta?.title || 'Pricing & Packages'}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {pageMeta?.description ||
              'Clear scope options for websites, portfolios, full-stack applications, and custom engineering collaborations. No online checkout is required—every engagement starts with a scoping enquiry.'}
          </p>
        </div>
      </div>

      {pageMeta?.bannerUrl && (
        <SafeImage
          src={pageMeta.bannerUrl}
          alt={pageMeta.title}
          containerClassName="aspect-[21/7] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          className="w-full h-full object-cover"
        />
      )}

      {packages.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 text-center space-y-3">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No pricing packages published yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add and publish packages from the Admin Dashboard under Pricing Management, or reach out directly for a custom quote.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/contact?subject=Custom%20Project%20Enquiry')}
            className="mt-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-blue-600 text-sm font-medium cursor-pointer"
          >
            Request a Quote
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {standardPackages.length > 0 && (
            <div
              className={`grid grid-cols-1 ${
                standardPackages.length === 2
                  ? 'md:grid-cols-2'
                  : 'lg:grid-cols-3'
              } gap-6 items-stretch`}
            >
              {standardPackages.map((pkg) => {
                const featured = pkg.isFeatured || pkg.tier === 'professional';
                const priceText = pkg.price?.trim()
                  ? `${pkg.currency ? `${pkg.currency} ` : ''}${pkg.price}`
                  : 'Quote on request';
                return (
                  <article
                    key={pkg.id || pkg.name}
                    className={`rounded-2xl p-7 flex flex-col justify-between gap-7 border transition-colors ${
                      featured
                        ? 'border-blue-600 dark:border-blue-500 bg-white dark:bg-slate-900 shadow-lg shadow-blue-950/5 dark:shadow-blue-950/30 ring-1 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {TIER_LABELS[pkg.tier] || pkg.tier}
                        </span>
                        {featured && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Recommended</span>
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                          {pkg.name}
                        </h2>
                        <div className="pt-1">
                          <p className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                            {priceText}
                          </p>
                          {pkg.billingNote && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {pkg.billingNote}
                            </p>
                          )}
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed pt-2">
                          {pkg.description}
                        </p>
                      </div>

                      {pkg.features.length > 0 && (
                        <ul className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                          {pkg.features.map((feat, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                            >
                              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      {(pkg.deliveryTimeline || pkg.revisions) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          {pkg.deliveryTimeline && <span>Timeline: {pkg.deliveryTimeline}</span>}
                          {pkg.revisions && <span>Revisions: {pkg.revisions}</span>}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEnquire(pkg)}
                        className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          featured
                            ? 'bg-blue-600 text-white hover:bg-blue-500'
                            : 'bg-slate-900 text-white dark:bg-slate-800 dark:hover:bg-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <span>{pkg.ctaLabel || 'Request Quote'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {customPackages.length > 0 && (
            <div className="space-y-5">
              {customPackages.map((pkg) => (
                <article
                  key={pkg.id || pkg.name}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 dark:bg-slate-900/90 p-7 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                >
                  <div className="lg:col-span-8 space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
                      {TIER_LABELS[pkg.tier] || 'Custom'} · Tailored Scope
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                      {pkg.name}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                      {pkg.description}
                    </p>
                    {pkg.features.length > 0 && (
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                        {pkg.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-sm text-slate-200">
                            <Check className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="lg:col-span-4 flex flex-col lg:items-end gap-3">
                    <p className="text-2xl font-semibold text-white">
                      {pkg.price?.trim()
                        ? `${pkg.currency ? `${pkg.currency} ` : ''}${pkg.price}`
                        : 'Custom Quotation'}
                    </p>
                    {pkg.billingNote && (
                      <p className="text-xs text-slate-400 lg:text-right">{pkg.billingNote}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEnquire(pkg)}
                      className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{pkg.ctaLabel || 'Discuss Custom Scope'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
            Note: Final timelines and estimates are confirmed after reviewing requirements. No payment is collected on this website.
          </p>
        </div>
      )}
    </div>
  );
}

export function ClientsPage({
  clients,
  testimonials,
  pageMeta,
  onNavigate,
}: {
  clients: ClientItem[];
  testimonials: TestimonialItem[];
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-16 page-enter">
      <div>
        <Breadcrumbs
          items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Clients' }]}
          onNavigate={onNavigate}
        />
        <div className="space-y-4 max-w-2xl border-b border-slate-200 dark:border-slate-800 pb-10">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
            Verified Collaborations
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {pageMeta?.title || 'Clients & Testimonials'}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            {pageMeta?.description ||
              'Verified client collaborations, partner projects, and genuine feedback published directly through the admin dashboard.'}
          </p>
        </div>
      </div>

      {pageMeta?.bannerUrl && (
        <SafeImage
          src={pageMeta.bannerUrl}
          alt={pageMeta.title}
          containerClassName="aspect-[21/7] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          className="w-full h-full object-cover"
        />
      )}

      {/* Clients Grid */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Organizations &amp; Collaborators
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Only verified engagements are displayed here.
          </p>
        </div>

        {clients.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <p className="text-base font-medium text-slate-900 dark:text-slate-100">
              No client collaborations published yet
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Verified client organizations and project references can be added from the Admin Dashboard once collaborations conclude.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/contact?subject=Collaboration%20Enquiry')}
              className="mt-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Start a Conversation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {clients.map((client) => {
              const website = sanitizeHref(client.websiteUrl);
              const logo = sanitizeHref(client.logoUrl);
              return (
                <article
                  key={client.id || client.name}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {logo && (
                          <SafeImage
                            src={logo}
                            alt={client.name}
                            containerClassName="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shrink-0"
                            className="w-full h-full object-contain p-1.5"
                            fallbackLabel={client.name}
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {client.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {client.industry}
                            {client.projectRef ? ` · ${client.projectRef}` : ''}
                          </p>
                        </div>
                      </div>
                      {website && (
                        <a
                          href={website}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Visit ${client.name}`}
                          className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shrink-0"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>

                    {client.description && (
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {client.description}
                      </p>
                    )}

                    {client.testimonialQuote && (
                      <blockquote className="pl-4 border-l-2 border-blue-600 dark:border-blue-400 text-sm italic text-slate-700 dark:text-slate-300 space-y-1">
                        <p>&ldquo;{client.testimonialQuote}&rdquo;</p>
                        {(client.contactName || client.contactDesignation) && (
                          <footer className="not-italic text-xs text-slate-500 dark:text-slate-400">
                            — {client.contactName}
                            {client.contactDesignation ? `, ${client.contactDesignation}` : ''}
                          </footer>
                        )}
                      </blockquote>
                    )}
                  </div>

                  {website && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                      <a
                        href={website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Visit website</span>
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Testimonials Section */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Testimonials
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Verified feedback from collaborators, organizers, and project partners.
          </p>
        </div>

        {testimonials.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-sm text-slate-500 dark:text-slate-400">
            No verified testimonials published yet. Add real feedback from collaborators through the Admin Dashboard when available.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {testimonials.map((t) => (
              <article
                key={t.id || `${t.authorName}-${t.organization}`}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <Quote className="w-5 h-5 text-blue-600/70 dark:text-blue-400/70" />
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>
                <div className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  {t.avatarUrl && (
                    <SafeImage
                      src={t.avatarUrl}
                      alt={t.authorName}
                      containerClassName="w-10 h-10 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0"
                      className="w-full h-full object-cover"
                      fallbackLabel={t.authorName}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {t.authorName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {[t.authorDesignation, t.organization].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
