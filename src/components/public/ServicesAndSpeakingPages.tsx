import { useState, useMemo } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Layers,
  Globe,
  Layout,
  Users,
  Code2,
  Cpu,
  Mic,
  Calendar,
  MapPin,
  Video,
  ExternalLink,
} from 'lucide-react';
import { SafeImage } from '../ui/SafeImage.tsx';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import type {
  ServiceItem,
  SpeakingTopic,
  SpeakingEvent,
  Profile,
  WebsiteSettings,
  PageSetting,
} from '../../shared/types.ts';
import { sanitizeHref } from '../../shared/validation.ts';

function ServiceIcon({ name }: { name?: string }) {
  const cls = 'w-5 h-5 text-blue-600 dark:text-blue-400';
  switch (name) {
    case 'layers':
      return <Layers className={cls} />;
    case 'globe':
      return <Globe className={cls} />;
    case 'layout':
      return <Layout className={cls} />;
    case 'users':
      return <Users className={cls} />;
    case 'cpu':
      return <Cpu className={cls} />;
    default:
      return <Code2 className={cls} />;
  }
}

const AVAILABILITY_META = {
  available: { label: 'Available', cls: 'text-emerald-700 dark:text-emerald-400' },
  limited: { label: 'Limited slots', cls: 'text-amber-700 dark:text-amber-400' },
  waitlist: { label: 'Waitlist', cls: 'text-blue-700 dark:text-blue-400' },
  unavailable: { label: 'Booked', cls: 'text-slate-500 dark:text-slate-400' },
};

export function ServicesPage({
  services,
  pageMeta,
  onNavigate,
}: {
  services: ServiceItem[];
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  const [category, setCategory] = useState('all');

  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))).sort(),
    [services],
  );

  const filtered = useMemo(
    () => (category === 'all' ? services : services.filter((s) => s.category === category)),
    [services, category],
  );

  const handleEnquire = (service: ServiceItem) => {
    onNavigate(`/contact?subject=${encodeURIComponent(`Service Enquiry: ${service.title}`)}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-12 page-enter">
      <div>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Services' }]} onNavigate={onNavigate} />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-b border-slate-200 dark:border-slate-800 pb-10">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
              Engineering &amp; Collaboration
            </p>
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {pageMeta?.title || 'Services'}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              {pageMeta?.description ||
                'Focused web development, portfolio architecture, frontend engineering, and student community support tailored to clear deliverables.'}
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>View Pricing Packages</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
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

      {categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg w-fit border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              category === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            All Services
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 text-center space-y-2">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">No services published yet</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add and publish services from the Admin Dashboard under Services Management to display them here immediately.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {filtered.map((srv, idx) => {
            const avail = AVAILABILITY_META[srv.availability] || AVAILABILITY_META.available;
            const reversed = idx % 2 === 1;
            return (
              <article
                key={srv.id || srv.slug}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12"
              >
                {srv.imageUrl && (
                  <div className={`lg:col-span-5 ${reversed ? 'lg:order-2' : ''}`}>
                    <SafeImage
                      src={srv.imageUrl}
                      alt={srv.title}
                      containerClassName="aspect-[4/3] lg:aspect-auto lg:h-full w-full bg-slate-100 dark:bg-slate-800"
                      className="w-full h-full object-cover"
                      fallbackLabel={srv.category}
                    />
                  </div>
                )}
                <div
                  className={`${srv.imageUrl ? 'lg:col-span-7' : 'lg:col-span-12'} p-7 sm:p-9 flex flex-col justify-between gap-6 ${
                    reversed ? 'lg:order-1' : ''
                  }`}
                >
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center">
                          <ServiceIcon name={srv.iconName} />
                        </div>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {srv.category}
                        </span>
                      </div>
                      <span className={`text-xs font-medium ${avail.cls}`}>● {avail.label}</span>
                    </div>

                    <div className="space-y-2.5">
                      <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                        {srv.title}
                      </h2>
                      <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
                        {srv.description}
                      </p>
                    </div>

                    {srv.deliverables.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Deliverables</p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {srv.deliverables.map((item, dIdx) => (
                            <li
                              key={dIdx}
                              className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300"
                            >
                              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {srv.technologies.length > 0 && (
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
                        {srv.technologies.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {srv.deliveryTime && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {srv.deliveryTime}
                        </span>
                      )}
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {srv.startingPrice ? `From ${srv.startingPrice}` : 'Quote on request'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEnquire(srv)}
                      className="px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Enquire</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SpeakingPage({
  topics,
  events,
  profile,
  settings,
  pageMeta,
  onNavigate,
}: {
  topics: SpeakingTopic[];
  events: SpeakingEvent[];
  profile: Profile;
  settings: WebsiteSettings;
  pageMeta?: PageSetting;
  onNavigate: (path: string) => void;
}) {
  const [topicCategory, setTopicCategory] = useState('all');

  const categories = useMemo(
    () => Array.from(new Set(topics.map((t) => t.category))).sort(),
    [topics],
  );

  const filteredTopics = useMemo(
    () => (topicCategory === 'all' ? topics : topics.filter((t) => t.category === topicCategory)),
    [topics, topicCategory],
  );

  const upcomingEvents = events.filter((e) => e.eventStatus === 'upcoming');
  const completedEvents = events.filter((e) => e.eventStatus === 'completed');

  return (
    <div className="max-w-6xl mx-auto px-6 py-14 space-y-16 page-enter">
      {/* Split Speaker Hero */}
      <div>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: pageMeta?.title || 'Speaking' }]} onNavigate={onNavigate} />
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-12 border-b border-slate-200 dark:border-slate-800">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-semibold tracking-widest uppercase text-blue-600 dark:text-blue-400">
              Talks · Workshops · Community Sessions
            </p>
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {pageMeta?.title || 'Speaker Portfolio'}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
              {settings.speakerIntro ||
                pageMeta?.description ||
                'Sharing practical sessions on web development, developer communities, AI workflows, and Google and Microsoft ecosystems.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/contact?subject=Speaker%20Invitation')}
                className="px-5 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Request a Speaker Invitation</span>
              </button>
              <a
                href="#topics"
                className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Browse Topics
              </a>
            </div>
          </div>
          <div className="lg:col-span-5">
            <SafeImage
              src={settings.speakerPhotoUrl || profile.avatarUrl}
              alt={`${profile.fullName} speaker portrait`}
              containerClassName="aspect-[4/4] max-w-sm lg:ml-auto w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
              className="w-full h-full object-cover"
              fallbackLabel={profile.fullName}
            />
          </div>
        </section>
      </div>

      {/* Topics Section */}
      <section id="topics" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Speaking Topics
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ready-to-deliver sessions customizable for campus events, developer meetups, and online workshops.
            </p>
          </div>
          {categories.length > 1 && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
              <button
                type="button"
                onClick={() => setTopicCategory('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  topicCategory === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTopicCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    topicCategory === cat
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredTopics.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
            No speaking topics published yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredTopics.map((topic) => (
              <article
                key={topic.id || topic.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{topic.category}</span>
                    {topic.duration && <span className="font-mono tabular-nums">{topic.duration}</span>}
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{topic.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{topic.description}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{topic.formats.join(' · ') || 'Talk'}</span>
                  <span>{topic.audienceLevel}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Upcoming Events
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Confirmed upcoming sessions and speaking appearances.
          </p>
        </div>
        {upcomingEvents.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No upcoming events scheduled yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Available for student technology communities, campus workshops, and developer sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/contact?subject=Speaker%20Invitation')}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              Invite to Speak
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {upcomingEvents.map((ev) => (
              <SpeakingEventCard key={ev.id || ev.title} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Past Engagements (only completed events appear here) */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Previous Engagements
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Only completed, verified speaking sessions appear here.
          </p>
        </div>
        {completedEvents.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-sm text-slate-500 dark:text-slate-400">
            No completed speaking engagements recorded yet. Add past events and recordings from the Admin Dashboard once sessions conclude.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {completedEvents.map((ev) => (
              <SpeakingEventCard key={ev.id || ev.title} event={ev} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SpeakingEventCard({ event }: { event: SpeakingEvent }) {
  const eventLink = sanitizeHref(event.eventUrl);
  const videoLink = sanitizeHref(event.videoUrl);
  const cover = event.imageUrls?.[0];

  return (
    <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
      {cover && (
        <SafeImage
          src={cover}
          alt={event.title}
          containerClassName="aspect-[16/9] w-full bg-slate-100 dark:bg-slate-800"
          className="w-full h-full object-cover"
        />
      )}
      <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-500 dark:text-slate-400">{event.organizer}</span>
            <span
              className={`font-medium capitalize ${
                event.eventStatus === 'upcoming'
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {event.eventStatus}
            </span>
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{event.title}</h3>
          {event.topic && <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">{event.topic}</p>}
          {event.summary && <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{event.summary}</p>}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
            {event.eventDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {event.eventDate}
              </span>
            )}
            {event.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {event.location}
              </span>
            )}
            {event.format && <span>{event.format}</span>}
          </div>
        </div>
        {(eventLink || videoLink) && (
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium">
            {eventLink && (
              <a href={eventLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Event page</span>
              </a>
            )}
            {videoLink && (
              <a href={videoLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:underline">
                <Video className="w-3.5 h-3.5" />
                <span>Watch recording</span>
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
