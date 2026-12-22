import { useState, useRef, useEffect, type FormEvent } from 'react';
import { Mail, MapPin, Github, Linkedin, CheckCircle2, Send } from 'lucide-react';
import { submitContactMessage } from '../../lib/dataService.ts';
import { contactSubmissionSchema, sanitizeHref } from '../../shared/validation.ts';
import { SocialLinksStrip } from '../ui/SocialIcons.tsx';
import type { Profile, SocialLinkItem, WebsiteSettings } from '../../shared/types.ts';

export function ContactPage({
  profile,
  settings,
  socialLinks = [],
  initialSubject = '',
}: {
  profile: Profile;
  settings: WebsiteSettings;
  socialLinks?: SocialLinkItem[];
  initialSubject?: string;
}) {
  const renderedAtRef = useRef<number>(Date.now());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const urlSubject =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('subject') || ''
        : '';
    const next = initialSubject || urlSubject;
    if (next) {
      setSubject(next);
    }
  }, [initialSubject]);

  const publicEmail = profile.socialLinks?.email || settings.contactEmail;
  const github = sanitizeHref(profile.socialLinks?.github);
  const linkedin = sanitizeHref(profile.socialLinks?.linkedin);
  const hasContactSocials = socialLinks.some((s) => s.enabled && s.showInContact && sanitizeHref(s.url));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      name,
      email,
      subject,
      message,
      website,
      elapsedMs: Date.now() - renderedAtRef.current,
    };

    const parsed = contactSubmissionSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your input fields.');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage(payload);
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Get in Touch
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Reach out for software development collaborations, student community sessions, technical questions, or networking.
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-400">
            {publicEmail && (
              <a
                href={`mailto:${publicEmail}`}
                className="flex items-center gap-3 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{publicEmail}</span>
              </a>
            )}
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{profile.location}</span>
            </div>
            {hasContactSocials ? (
              <div className="pt-2">
                <SocialLinksStrip links={socialLinks} placement="contact" variant="list" />
              </div>
            ) : (
              <>
                {github && (
                  <a
                    href={github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                  >
                    <Github className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>GitHub</span>
                  </a>
                )}
                {linkedin && (
                  <a
                    href={linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                  >
                    <Linkedin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>LinkedIn</span>
                  </a>
                )}
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {sent ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 space-y-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Message received
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Thank you for reaching out. Your message has been securely saved and flagged in the admin notification centre.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  renderedAtRef.current = Date.now();
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5"
              noValidate
            >
              {/* Hidden spam honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Leave blank</label>
                <input
                  id="contact-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Your name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-subject" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  maxLength={180}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="What is this about?"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  maxLength={4000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share details about your inquiry..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Sending...' : 'Send Message'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
