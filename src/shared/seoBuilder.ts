import type {
  Profile,
  WebsiteSettings,
  IdentityProfileLink,
  BlogPost,
  Project,
  SpeakingEvent,
  ClientItem,
  EducationItem,
  ProgramShowcaseConfig,
  ProgramShowcaseKey,
} from './types.ts';

export const DEFAULT_PROGRAM_SHOWCASES: Record<ProgramShowcaseKey, ProgramShowcaseConfig> = {
  googleProductExpert: {
    key: 'googleProductExpert',
    slug: '/google-product-expert',
    programName: 'Google Product Experts Program',
    designation: 'Google Product Expert',
    headline: 'Google Product Expert — Community Contributions & Support',
    summary:
      'As a volunteer participant in the Google Product Experts Program, Aryal Sahil helps everyday users and students troubleshoot issues accurately, navigate product features clearly, and share constructive feedback across official Google help communities.',
    nonEmploymentNote:
      'Note: The Google Product Experts Program is a volunteer community recognition program, not employment with Google LLC. Views and content shared here are personal.',
    expertiseAreas: [
      'Troubleshooting and step-by-step product guidance',
      'Clear, reproducible issue documentation in help communities',
      'Practical tips for everyday productivity and account safety',
    ],
    highlights: [
      'Add verified milestones, recommended answers, or community recognitions from /admin/seo.',
    ],
    contributions: [],
    badgeImageUrl: '',
    profileUrl: '',
    profileLinkLabel: 'View Google Product Expert Profile',
    verifiedLabel: 'Volunteer Community Programme Participant',
    seoTitle: 'Aryal Sahil — Google Product Expert | Community Contributions',
    seoDescription:
      "Explore Aryal Sahil's verified participation in the Google Product Experts Program, areas of community contribution, and public support resources.",
  },
  microsoftStudentAmbassador: {
    key: 'microsoftStudentAmbassador',
    slug: '/microsoft-student-ambassador',
    programName: 'Microsoft Learn Student Ambassadors',
    designation: 'Microsoft Student Ambassador',
    headline: 'Microsoft Student Ambassador — Learning, Building & Community',
    summary:
      'Through the Microsoft Student Ambassador program, Aryal Sahil collaborates with fellow students, explores modern web and cloud technologies, and encourages hands-on software development through peer learning and shared technical resources.',
    nonEmploymentNote:
      'Note: The Microsoft Student Ambassador program is a global student community program, not employment with Microsoft Corporation. All opinions and projects are personal.',
    expertiseAreas: [
      'Student-led technical learning and peer collaboration',
      'Web engineering, GitHub workflows, and cloud fundamentals',
      'Sharing beginner-friendly developer resources on campus',
    ],
    highlights: [
      'Add workshops, learning milestones, or official ambassador profile links from /admin/seo.',
    ],
    contributions: [],
    badgeImageUrl: '',
    profileUrl: '',
    profileLinkLabel: 'View Microsoft Student Ambassador Profile',
    verifiedLabel: 'Student Community Programme Participant',
    seoTitle: 'Aryal Sahil — Microsoft Student Ambassador | Community & Tech',
    seoDescription:
      "Discover Aryal Sahil's Microsoft Student Ambassador activities, technology interests, student learning initiatives, and community contributions.",
  },
};

export function resolveAbsoluteUrl(raw: string | undefined | null, baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (!raw || !raw.trim()) return '';
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${cleanBase}${trimmed}`;
  return `${cleanBase}/${trimmed}`;
}

export function collectSameAsUrls(
  profile: Profile,
  identityLinks: IdentityProfileLink[] = [],
  programShowcases?: Partial<Record<ProgramShowcaseKey, ProgramShowcaseConfig>>,
): string[] {
  const urls = new Set<string>();
  const add = (raw?: string) => {
    if (!raw || !raw.trim()) return;
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        urls.add(parsed.toString());
      }
    } catch {
      // skip invalid non-absolute URLs
    }
  };

  for (const link of identityLinks) {
    if (link.includeInSameAs !== false && link.url) {
      add(link.url);
    }
  }
  add(profile.socialLinks?.github);
  add(profile.socialLinks?.linkedin);
  add(profile.socialLinks?.x);
  add(profile.socialLinks?.website);
  add(programShowcases?.googleProductExpert?.profileUrl);
  add(programShowcases?.microsoftStudentAmbassador?.profileUrl);

  return Array.from(urls);
}

/**
 * Safely serializes JSON-LD to embed inside <script type="application/ld+json">,
 * neutralizing `<` to prevent script-tag breakout XSS.
 */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export interface StructuredDataContext {
  baseUrl: string;
  pathname: string;
  profile: Profile;
  settings: WebsiteSettings;
  identityLinks?: IdentityProfileLink[];
  programShowcases?: Partial<Record<ProgramShowcaseKey, ProgramShowcaseConfig>>;
  pageTitle?: string;
  pageDescription?: string;
  pageSchemaType?: string;
  breadcrumbs?: Array<{ name: string; path: string }>;
  blogPost?: BlogPost | null;
  project?: Project | null;
  speakingEvents?: SpeakingEvent[];
  clients?: ClientItem[];
  education?: EducationItem[];
}

export function buildStructuredDataGraph(ctx: StructuredDataContext): Record<string, unknown> {
  const cleanBase = ctx.baseUrl.replace(/\/+$/, '');
  const canonicalUrl = `${cleanBase}${ctx.pathname === '/' ? '' : ctx.pathname}`;
  const personId = `${cleanBase}/#person`;
  const websiteId = `${cleanBase}/#website`;

  const sameAs = collectSameAsUrls(ctx.profile, ctx.identityLinks, ctx.programShowcases);
  const knowsAbout = Array.from(
    new Set([
      ...(ctx.profile.knowsAbout || []),
      ...(ctx.profile.technicalInterests || []),
    ].filter(Boolean)),
  );

  const personImage = resolveAbsoluteUrl(ctx.profile.avatarUrl || ctx.settings.ogImageUrl, cleanBase);
  const affiliations: Array<Record<string, unknown>> = [];
  if (ctx.profile.verifiedAffiliations?.length) {
    for (const orgName of ctx.profile.verifiedAffiliations) {
      if (orgName.trim()) {
        affiliations.push({ '@type': 'Organization', name: orgName.trim() });
      }
    }
  }

  const personEntity: Record<string, unknown> = {
    '@type': 'Person',
    '@id': personId,
    name: ctx.profile.fullName,
    description: ctx.profile.shortBio,
    url: `${cleanBase}/`,
  };
  if (ctx.profile.alternateNames?.length) {
    personEntity.alternateName = ctx.profile.alternateNames.filter(Boolean);
  }
  if (personImage) personEntity.image = personImage;
  if (ctx.profile.jobTitle) personEntity.jobTitle = ctx.profile.jobTitle;
  if (sameAs.length > 0) personEntity.sameAs = sameAs;
  if (ctx.profile.educationInstitution) {
    personEntity.alumniOf = {
      '@type': 'CollegeOrUniversity',
      name: ctx.profile.educationInstitution,
    };
  }
  if (knowsAbout.length > 0) personEntity.knowsAbout = knowsAbout;
  if (affiliations.length > 0) personEntity.affiliation = affiliations;
  if (ctx.profile.location) {
    const parts = ctx.profile.location.split(',').map((s) => s.trim()).filter(Boolean);
    personEntity.address = {
      '@type': 'PostalAddress',
      ...(parts[0] ? { addressLocality: parts[0] } : {}),
      ...(parts[1] ? { addressRegion: parts[1] } : {}),
      addressCountry: 'IN',
    };
  }

  const graph: Array<Record<string, unknown>> = [personEntity];

  // WebSite entity
  const websiteEntity: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': websiteId,
    name: ctx.settings.siteTitle || `${ctx.profile.fullName} — Portfolio`,
    url: `${cleanBase}/`,
    description: ctx.settings.metaDescription || ctx.profile.shortBio,
    publisher: { '@id': personId },
    inLanguage: 'en',
  };
  graph.push(websiteEntity);

  // Page-specific Schema
  if (
    ctx.pathname === '/about' ||
    ctx.pathname === '/google-product-expert' ||
    ctx.pathname === '/microsoft-student-ambassador' ||
    ctx.pageSchemaType === 'ProfilePage'
  ) {
    graph.push({
      '@type': 'ProfilePage',
      '@id': `${canonicalUrl}#profilepage`,
      url: canonicalUrl,
      name: ctx.pageTitle || `${ctx.profile.fullName} — Profile`,
      description: ctx.pageDescription || ctx.profile.shortBio,
      isPartOf: { '@id': websiteId },
      mainEntity: { '@id': personId },
    });
  } else if (ctx.pathname.startsWith('/blog/') && ctx.blogPost) {
    const post = ctx.blogPost;
    const postImg = resolveAbsoluteUrl(post.coverImageUrl || ctx.settings.ogImageUrl, cleanBase);
    const articleEntity: Record<string, unknown> = {
      '@type': 'BlogPosting',
      '@id': `${canonicalUrl}#article`,
      headline: post.title,
      description: post.seoDescription || post.excerpt,
      url: canonicalUrl,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      author: { '@id': personId },
      publisher: { '@id': personId },
      isPartOf: { '@id': websiteId },
      inLanguage: 'en',
    };
    if (postImg) articleEntity.image = [postImg];
    if (post.publishedAt) articleEntity.datePublished = post.publishedAt;
    if (typeof post.updatedAt === 'string' && post.updatedAt) {
      articleEntity.dateModified = post.updatedAt.slice(0, 10);
    } else if (post.publishedAt) {
      articleEntity.dateModified = post.publishedAt;
    }
    if (post.categoryName) articleEntity.articleSection = post.categoryName;
    if (post.tags?.length) articleEntity.keywords = post.tags.join(', ');
    graph.push(articleEntity);
  } else if (ctx.pathname.startsWith('/projects/') && ctx.project) {
    const proj = ctx.project;
    const projImg = resolveAbsoluteUrl(proj.coverImageUrl || ctx.settings.ogImageUrl, cleanBase);
    const creativeWork: Record<string, unknown> = {
      '@type': 'SoftwareSourceCode',
      '@id': `${canonicalUrl}#project`,
      name: proj.title,
      description: proj.summary,
      url: canonicalUrl,
      author: { '@id': personId },
      isPartOf: { '@id': websiteId },
    };
    if (projImg) creativeWork.image = projImg;
    if (proj.githubUrl && /^https?:\/\//i.test(proj.githubUrl)) {
      creativeWork.codeRepository = proj.githubUrl;
    }
    if (proj.techStack?.length) {
      creativeWork.programmingLanguage = proj.techStack;
    }
    graph.push(creativeWork);
  } else if (ctx.pathname === '/speaking' && ctx.speakingEvents?.length) {
    for (const evt of ctx.speakingEvents) {
      if (evt.status !== 'published' || !evt.title || !evt.eventDate) continue;
      const d = new Date(evt.eventDate);
      if (Number.isNaN(d.getTime())) continue;
      const eventNode: Record<string, unknown> = {
        '@type': 'Event',
        name: evt.title,
        description: evt.summary || evt.topic || evt.title,
        startDate: d.toISOString(),
        performer: { '@id': personId },
      };
      if (evt.location) {
        eventNode.location = evt.location.toLowerCase().includes('online')
          ? { '@type': 'VirtualLocation', url: evt.eventUrl || canonicalUrl }
          : { '@type': 'Place', name: evt.location };
      }
      if (evt.organizer) {
        eventNode.organizer = { '@type': 'Organization', name: evt.organizer };
      }
      if (evt.eventStatus === 'cancelled') {
        eventNode.eventStatus = 'https://schema.org/EventCancelled';
      } else {
        eventNode.eventStatus = 'https://schema.org/EventScheduled';
      }
      graph.push(eventNode);
    }
  } else if (ctx.pathname === '/clients' && ctx.clients?.length) {
    for (const client of ctx.clients) {
      if (client.status !== 'published' || !client.name || !client.websiteUrl) continue;
      if (!/^https?:\/\//i.test(client.websiteUrl)) continue;
      graph.push({
        '@type': 'Organization',
        name: client.name,
        url: client.websiteUrl,
        ...(client.description ? { description: client.description } : {}),
      });
    }
  } else if (ctx.pathname === '/education' && ctx.education?.length) {
    graph.push({
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: ctx.pageTitle || `Education — ${ctx.profile.fullName}`,
      description: ctx.pageDescription || ctx.settings.metaDescription,
      isPartOf: { '@id': websiteId },
      about: { '@id': personId },
    });
    const seenInst = new Set<string>();
    for (const edu of ctx.education) {
      if (edu.status !== 'published' || !edu.institutionName.trim()) continue;
      const instKey = edu.institutionName.trim().toLowerCase();
      if (seenInst.has(instKey)) continue;
      seenInst.add(instKey);
      const instNode: Record<string, unknown> = {
        '@type': 'EducationalOrganization',
        name: edu.institutionName.trim(),
      };
      if (edu.institutionWebsite && /^https?:\/\//i.test(edu.institutionWebsite)) {
        instNode.url = edu.institutionWebsite.trim();
      }
      if (edu.institutionLogo) {
        const absLogo = resolveAbsoluteUrl(edu.institutionLogo, cleanBase);
        if (absLogo) instNode.logo = absLogo;
      }
      if (edu.city || edu.state || edu.country) {
        instNode.address = {
          '@type': 'PostalAddress',
          ...(edu.city ? { addressLocality: edu.city } : {}),
          ...(edu.state ? { addressRegion: edu.state } : {}),
          ...(edu.country ? { addressCountry: edu.country } : {}),
        };
      }
      graph.push(instNode);
    }
  } else if (ctx.pathname !== '/') {
    graph.push({
      '@type': ctx.pageSchemaType || 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: ctx.pageTitle || ctx.settings.siteTitle,
      description: ctx.pageDescription || ctx.settings.metaDescription,
      isPartOf: { '@id': websiteId },
      about: { '@id': personId },
    });
  }

  // BreadcrumbList (internal pages)
  if (ctx.breadcrumbs && ctx.breadcrumbs.length >= 2) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: ctx.breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: `${cleanBase}${b.path === '/' ? '/' : b.path}`,
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
