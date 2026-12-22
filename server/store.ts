import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  INITIAL_PROFILE,
  INITIAL_SETTINGS,
  INITIAL_EXPERIENCES,
  INITIAL_EDUCATION,
  INITIAL_PROJECTS,
  INITIAL_SKILLS,
  INITIAL_COMMUNITY,
  INITIAL_BLOG_CATEGORIES,
  INITIAL_BLOG_POSTS,
  INITIAL_SERVICES,
  INITIAL_SPEAKING_TOPICS,
  INITIAL_PRICING_PACKAGES,
  INITIAL_PAGE_SETTINGS,
  INITIAL_NAVIGATION_SETTINGS,
} from '../src/shared/seedData.ts';
import type {
  Profile,
  WebsiteSettings,
  Experience,
  EducationItem,
  EducationAnalyticsEventType,
  EducationAnalyticsSnapshot,
  Project,
  Certification,
  Skill,
  CommunityActivity,
  BlogCategory,
  BlogPost,
  ServiceItem,
  SpeakingTopic,
  SpeakingEvent,
  PricingPackage,
  ClientItem,
  TestimonialItem,
  CodingProfile,
  StartupItem,
  TeamMember,
  PageSetting,
  NavigationSetting,
  ContactMessage,
  MediaFile,
  NotificationItem,
  AuditLog,
  NotificationCategory,
  NotificationSeverity,
  ContentStatus,
  MaintenanceConfig,
  MaintenanceHistoryEntry,
  PublicMaintenanceInfo,
  EvaluatedMaintenanceState,
  SyncEventRecord,
  SystemErrorEntry,
  IdentityProfileLink,
  ProgramShowcaseKey,
  ProgramShowcaseConfig,
  RedirectRule,
  SeoAuditIssue,
  SeoAuditReport,
  BrandingSettings,
  UploadSettings,
  SocialLinkItem,
  MediaUsageReference,
} from '../src/shared/types.ts';
import {
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_UPLOAD_SETTINGS,
} from '../src/shared/mediaDefaults.ts';
import { LOCAL_MEDIA_URL_EXPANDED_RE } from './mediaSecurity.ts';
import {
  DEFAULT_PROGRAM_SHOWCASES,
  buildStructuredDataGraph,
  collectSameAsUrls,
} from '../src/shared/seoBuilder.ts';
import {
  DEFAULT_MAINTENANCE_CONFIG,
  evaluateMaintenanceState,
  toPublicMaintenanceInfo,
} from '../src/shared/maintenance.ts';
import { sortEducationItems } from '../src/shared/educationHelpers.ts';
import { syncBus, type SyncEventPayload, type SyncVisibility } from './syncBus.ts';

export type ManagedCollectionName =
  | 'experiences'
  | 'education'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'communityActivities'
  | 'blogCategories'
  | 'blogPosts'
  | 'services'
  | 'speakingTopics'
  | 'speakingEvents'
  | 'pricingPackages'
  | 'clients'
  | 'testimonials'
  | 'codingProfiles'
  | 'startups'
  | 'teamMembers'
  | 'pageSettings'
  | 'navigationSettings'
  | 'identityLinks'
  | 'socialLinks'
  | 'redirectRules'
  | 'contactMessages'
  | 'mediaFiles'
  | 'notifications'
  | 'auditLogs';

export type SortableCollectionName =
  | 'experiences'
  | 'education'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'communityActivities'
  | 'services'
  | 'speakingTopics'
  | 'speakingEvents'
  | 'pricingPackages'
  | 'clients'
  | 'testimonials'
  | 'codingProfiles'
  | 'startups'
  | 'teamMembers'
  | 'pageSettings'
  | 'navigationSettings'
  | 'identityLinks'
  | 'socialLinks';

const SORTABLE_COLLECTIONS = new Set<string>([
  'experiences',
  'education',
  'projects',
  'certifications',
  'skills',
  'communityActivities',
  'services',
  'speakingTopics',
  'speakingEvents',
  'pricingPackages',
  'clients',
  'testimonials',
  'codingProfiles',
  'startups',
  'teamMembers',
  'pageSettings',
  'navigationSettings',
  'identityLinks',
  'socialLinks',
]);

const ALWAYS_PUBLIC_COLLECTIONS = new Set<string>([
  'blogCategories',
  'pageSettings',
  'navigationSettings',
  'identityLinks',
  'socialLinks',
]);

interface DbMeta {
  version: number;
  updatedAt: string;
}

interface PortfolioDbSchema {
  meta: DbMeta;
  profile: Profile;
  settings: WebsiteSettings;
  branding: BrandingSettings;
  uploadSettings: UploadSettings;
  experiences: Experience[];
  education: EducationItem[];
  projects: Project[];
  certifications: Certification[];
  skills: Skill[];
  communityActivities: CommunityActivity[];
  blogCategories: BlogCategory[];
  blogPosts: BlogPost[];
  services: ServiceItem[];
  speakingTopics: SpeakingTopic[];
  speakingEvents: SpeakingEvent[];
  pricingPackages: PricingPackage[];
  clients: ClientItem[];
  testimonials: TestimonialItem[];
  codingProfiles: CodingProfile[];
  startups: StartupItem[];
  teamMembers: TeamMember[];
  pageSettings: PageSetting[];
  navigationSettings: NavigationSetting[];
  identityLinks: IdentityProfileLink[];
  socialLinks: SocialLinkItem[];
  programShowcases: Record<ProgramShowcaseKey, ProgramShowcaseConfig>;
  redirectRules: RedirectRule[];
  contactMessages: ContactMessage[];
  mediaFiles: MediaFile[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  analytics: {
    views: Record<string, number>;
    education?: EducationAnalyticsSnapshot;
  };
  maintenance: MaintenanceConfig;
  maintenanceHistory: MaintenanceHistoryEntry[];
  syncEvents: SyncEventRecord[];
  systemErrors: SystemErrorEntry[];
}

export class ConflictError extends Error {
  public readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

const ADMIN_ACTOR_UID = 'primary-admin';
const ADMIN_ACTOR_LABEL = 'Administrator';
const LOCAL_MEDIA_URL_RE = LOCAL_MEDIA_URL_EXPANDED_RE;

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function buildInitialDb(): PortfolioDbSchema {
  const ts = nowIso();
  return {
    meta: { version: 1, updatedAt: ts },
    profile: {
      ...INITIAL_PROFILE,
      id: 'primary',
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    },
    settings: {
      ...INITIAL_SETTINGS,
      id: 'site',
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    },
    branding: {
      ...DEFAULT_BRANDING_SETTINGS,
      brandName: INITIAL_PROFILE.fullName,
      siteTitle: INITIAL_SETTINGS.siteTitle,
      heroImageUrl: INITIAL_PROFILE.heroImageUrl,
      aboutImageUrl: INITIAL_PROFILE.avatarUrl,
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    },
    uploadSettings: {
      ...DEFAULT_UPLOAD_SETTINGS,
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    },
    experiences: INITIAL_EXPERIENCES.map((item, idx) => ({
      ...item,
      id: `exp-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    education: INITIAL_EDUCATION.map((item, idx) => ({
      ...item,
      id: `edu-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    projects: INITIAL_PROJECTS.map((item, idx) => ({
      ...item,
      id: `proj-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    certifications: [],
    skills: INITIAL_SKILLS.map((item, idx) => ({
      ...item,
      id: `skill-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    communityActivities: INITIAL_COMMUNITY.map((item, idx) => ({
      ...item,
      id: `comm-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    blogCategories: INITIAL_BLOG_CATEGORIES.map((item, idx) => ({
      ...item,
      id: `cat-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    blogPosts: INITIAL_BLOG_POSTS.map((item, idx) => ({
      ...item,
      id: `post-starter-${idx + 1}`,
      categoryId: 'cat-starter-1',
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    services: INITIAL_SERVICES.map((item, idx) => ({
      ...item,
      id: `srv-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    speakingTopics: INITIAL_SPEAKING_TOPICS.map((item, idx) => ({
      ...item,
      id: `spkt-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    speakingEvents: [],
    pricingPackages: INITIAL_PRICING_PACKAGES.map((item, idx) => ({
      ...item,
      id: `prc-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    clients: [],
    testimonials: [],
    codingProfiles: [],
    startups: [],
    teamMembers: [],
    pageSettings: INITIAL_PAGE_SETTINGS.map((item, idx) => ({
      ...item,
      id: `pg-starter-${idx + 1}`,
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    })),
    navigationSettings: INITIAL_NAVIGATION_SETTINGS.map((item, idx) => ({
      ...item,
      id: `nav-starter-${idx + 1}`,
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    })),
    identityLinks: [],
    socialLinks: INITIAL_SETTINGS.contactEmail
      ? [
          {
            id: 'social-starter-email',
            platform: 'email',
            customPlatformName: '',
            label: 'Email',
            url: `mailto:${INITIAL_SETTINGS.contactEmail}`,
            icon: 'mail',
            ariaLabel: `Send email to ${INITIAL_PROFILE.fullName}`,
            openInNewTab: false,
            enabled: true,
            sortOrder: 10,
            showInHeader: false,
            showInHero: true,
            showInAbout: true,
            showInContact: true,
            showInFooter: true,
            createdAt: ts,
            updatedAt: ts,
          },
        ]
      : [],
    programShowcases: {
      googleProductExpert: { ...DEFAULT_PROGRAM_SHOWCASES.googleProductExpert, updatedAt: ts },
      microsoftStudentAmbassador: { ...DEFAULT_PROGRAM_SHOWCASES.microsoftStudentAmbassador, updatedAt: ts },
    },
    redirectRules: [],
    contactMessages: [],
    mediaFiles: [],
    notifications: [],
    auditLogs: [],
    analytics: { views: {} },
    maintenance: { ...DEFAULT_MAINTENANCE_CONFIG, updatedBy: ADMIN_ACTOR_UID, updatedAt: ts },
    maintenanceHistory: [],
    syncEvents: [],
    systemErrors: [],
  };
}

function sortByOrder<T extends { sortOrder?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function extractMediaFilenamesFromValue(val: unknown, out: Set<string>): void {
  if (typeof val === 'string') {
    LOCAL_MEDIA_URL_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = LOCAL_MEDIA_URL_RE.exec(val)) !== null) {
      out.add(match[1]);
    }
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) extractMediaFilenamesFromValue(item, out);
    return;
  }
  if (val && typeof val === 'object') {
    for (const v of Object.values(val)) extractMediaFilenamesFromValue(v, out);
  }
}

export class PortfolioStore {
  private readonly filePath: string;
  private readonly dataDir: string;
  private db: PortfolioDbSchema;
  private cachedPublicJson: string | null = null;
  private cachedPublicEtag: string | null = null;
  private lastLoadedMtimeMs = 0;
  private lastLoadedSize = 0;
  private lastObservedMaintenanceKey: string | null = null;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
    this.filePath = path.join(dataDir, 'portfolio-db.json');
    this.db = this.loadDb();
    this.recordFileSignature();
    const initialEval = evaluateMaintenanceState(this.db.maintenance);
    this.lastObservedMaintenanceKey = `${initialEval.active}:${initialEval.mode}`;
  }

  private loadDb(): PortfolioDbSchema {
    if (!fs.existsSync(this.filePath)) {
      const initial = buildInitialDb();
      this.writeDbAtomic(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PortfolioDbSchema>;
      const fallback = buildInitialDb();
      const loaded: PortfolioDbSchema = {
        meta:
          parsed.meta && typeof parsed.meta.version === 'number' && parsed.meta.updatedAt
            ? parsed.meta
            : { version: 1, updatedAt: nowIso() },
        profile: parsed.profile ?? fallback.profile,
        settings: parsed.settings ?? fallback.settings,
        branding: parsed.branding
          ? {
              ...DEFAULT_BRANDING_SETTINGS,
              ...parsed.branding,
              brandName: parsed.branding.brandName || (parsed.profile?.fullName ?? fallback.profile.fullName),
              siteTitle: parsed.branding.siteTitle || (parsed.settings?.siteTitle ?? fallback.settings.siteTitle),
            }
          : {
              ...DEFAULT_BRANDING_SETTINGS,
              brandName: parsed.profile?.fullName ?? fallback.profile.fullName,
              siteTitle: parsed.settings?.siteTitle ?? fallback.settings.siteTitle,
              heroImageUrl: parsed.profile?.heroImageUrl ?? fallback.profile.heroImageUrl,
              aboutImageUrl: parsed.profile?.avatarUrl ?? fallback.profile.avatarUrl,
              logoUrl: parsed.settings?.siteLogoUrl ?? '',
              updatedBy: ADMIN_ACTOR_UID,
              updatedAt: nowIso(),
            },
        uploadSettings: parsed.uploadSettings
          ? {
              ...DEFAULT_UPLOAD_SETTINGS,
              ...parsed.uploadSettings,
            }
          : { ...DEFAULT_UPLOAD_SETTINGS, updatedBy: ADMIN_ACTOR_UID, updatedAt: nowIso() },
        experiences: Array.isArray(parsed.experiences)
          ? parsed.experiences.map((exp) => ({
              ...exp,
              highlights: Array.isArray(exp.highlights) ? exp.highlights : [],
              responsibilities: Array.isArray(exp.responsibilities) ? exp.responsibilities : [],
              skills: Array.isArray(exp.skills) ? exp.skills : [],
              employmentType: exp.employmentType ?? '',
              customEmploymentType: exp.customEmploymentType ?? '',
              workplaceType: exp.workplaceType ?? '',
              companyWebsite: exp.companyWebsite ?? '',
              location: exp.location ?? '',
            }))
          : fallback.experiences,
        education: Array.isArray(parsed.education)
          ? parsed.education.map((edu) => ({
              ...edu,
              coursework: Array.isArray(edu.coursework) ? edu.coursework : [],
              subjects: Array.isArray(edu.subjects) ? edu.subjects : [],
              achievements: Array.isArray(edu.achievements) ? edu.achievements : [],
              awards: Array.isArray(edu.awards) ? edu.awards : [],
              activities: Array.isArray(edu.activities) ? edu.activities : [],
              projects: Array.isArray(edu.projects) ? edu.projects : [],
              skills: Array.isArray(edu.skills) ? edu.skills : [],
              highlights: Array.isArray(edu.highlights) ? edu.highlights : [],
              linkedCertificateIds: Array.isArray(edu.linkedCertificateIds) ? edu.linkedCertificateIds : [],
              documents: Array.isArray(edu.documents) ? edu.documents : [],
            }))
          : (() => {
              // One-time safe migration from verified profile education fields (never fabricates extra records)
              const prof = parsed.profile ?? fallback.profile;
              if (!prof.educationInstitution || !prof.educationDegree) return fallback.education;
              const locParts = (prof.location || '').split(',').map((s) => s.trim()).filter(Boolean);
              const expGrad = (prof.expectedGraduation || '').trim();
              const isYear = /^\d{4}$/.test(expGrad);
              return [
                {
                  ...INITIAL_EDUCATION[0],
                  id: 'edu-primary-1',
                  institutionName: prof.educationInstitution.replace(/,\s*Guwahati$/i, '').trim() || prof.educationInstitution,
                  degree: prof.educationDegree,
                  city: locParts[0] || '',
                  state: locParts[1] || '',
                  country: locParts[2] || '',
                  location: prof.location || '',
                  expectedGraduationYear: isYear ? expGrad : INITIAL_EDUCATION[0].expectedGraduationYear,
                  authorId: ADMIN_ACTOR_UID,
                  createdAt: nowIso(),
                  updatedAt: nowIso(),
                },
              ];
            })(),
        projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
        certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
        skills: Array.isArray(parsed.skills) ? parsed.skills : fallback.skills,
        communityActivities: Array.isArray(parsed.communityActivities)
          ? parsed.communityActivities
          : fallback.communityActivities,
        blogCategories: Array.isArray(parsed.blogCategories) ? parsed.blogCategories : fallback.blogCategories,
        blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : fallback.blogPosts,
        services: Array.isArray(parsed.services) ? parsed.services : fallback.services,
        speakingTopics: Array.isArray(parsed.speakingTopics) ? parsed.speakingTopics : fallback.speakingTopics,
        speakingEvents: Array.isArray(parsed.speakingEvents) ? parsed.speakingEvents : [],
        pricingPackages: Array.isArray(parsed.pricingPackages) ? parsed.pricingPackages : fallback.pricingPackages,
        clients: Array.isArray(parsed.clients) ? parsed.clients : [],
        testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : [],
        codingProfiles: Array.isArray(parsed.codingProfiles) ? parsed.codingProfiles : [],
        startups: Array.isArray(parsed.startups) ? parsed.startups : [],
        teamMembers: Array.isArray(parsed.teamMembers) ? parsed.teamMembers : [],
        pageSettings: Array.isArray(parsed.pageSettings) ? parsed.pageSettings : fallback.pageSettings,
        navigationSettings: Array.isArray(parsed.navigationSettings)
          ? parsed.navigationSettings
          : fallback.navigationSettings,
        identityLinks: Array.isArray(parsed.identityLinks) ? parsed.identityLinks : [],
        socialLinks: Array.isArray(parsed.socialLinks) ? parsed.socialLinks : fallback.socialLinks,
        programShowcases: {
          googleProductExpert: {
            ...DEFAULT_PROGRAM_SHOWCASES.googleProductExpert,
            ...(parsed.programShowcases?.googleProductExpert || {}),
          },
          microsoftStudentAmbassador: {
            ...DEFAULT_PROGRAM_SHOWCASES.microsoftStudentAmbassador,
            ...(parsed.programShowcases?.microsoftStudentAmbassador || {}),
          },
        },
        redirectRules: Array.isArray(parsed.redirectRules) ? parsed.redirectRules : [],
        contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
        mediaFiles: Array.isArray(parsed.mediaFiles) ? parsed.mediaFiles : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        analytics:
          parsed.analytics && typeof parsed.analytics.views === 'object' && parsed.analytics.views !== null
            ? {
                views: { ...parsed.analytics.views },
                education: parsed.analytics.education || {
                  pageViews: 0,
                  totalEntryViews: 0,
                  totalCertificateClicks: 0,
                  totalWebsiteClicks: 0,
                  totalExpandToggles: 0,
                  byEntry: {},
                },
              }
            : {
                views: {},
                education: {
                  pageViews: 0,
                  totalEntryViews: 0,
                  totalCertificateClicks: 0,
                  totalWebsiteClicks: 0,
                  totalExpandToggles: 0,
                  byEntry: {},
                },
              },
        maintenance: parsed.maintenance
          ? {
              ...DEFAULT_MAINTENANCE_CONFIG,
              ...parsed.maintenance,
              allowedIps: Array.isArray(parsed.maintenance.allowedIps) ? parsed.maintenance.allowedIps : [],
            }
          : { ...DEFAULT_MAINTENANCE_CONFIG, updatedBy: ADMIN_ACTOR_UID, updatedAt: nowIso() },
        maintenanceHistory: Array.isArray(parsed.maintenanceHistory) ? parsed.maintenanceHistory : [],
        syncEvents: Array.isArray(parsed.syncEvents) ? parsed.syncEvents : [],
        systemErrors: Array.isArray(parsed.systemErrors) ? parsed.systemErrors : [],
      };

      // Additive migration for dedicated SEO identity pages & nav links (never overwrites user-edited records)
      let migratedSeoEntries = false;
      const existingPageSlugs = new Set(loaded.pageSettings.map((p) => p.slug));
      for (const starterPage of fallback.pageSettings) {
        if (
          (starterPage.slug === '/education' ||
            starterPage.slug === '/google-product-expert' ||
            starterPage.slug === '/microsoft-student-ambassador') &&
          !existingPageSlugs.has(starterPage.slug)
        ) {
          loaded.pageSettings.push(starterPage);
          migratedSeoEntries = true;
        }
      }
      const existingNavHrefs = new Set(loaded.navigationSettings.map((n) => n.href));
      for (const starterNav of fallback.navigationSettings) {
        if (
          (starterNav.href === '/education' ||
            starterNav.href === '/google-product-expert' ||
            starterNav.href === '/microsoft-student-ambassador') &&
          !existingNavHrefs.has(starterNav.href)
        ) {
          loaded.navigationSettings.push(starterNav);
          migratedSeoEntries = true;
        }
      }
      if (
        migratedSeoEntries ||
        !parsed.meta ||
        !parsed.analytics ||
        !parsed.maintenance ||
        !Array.isArray(parsed.maintenanceHistory) ||
        !Array.isArray(parsed.syncEvents) ||
        !Array.isArray(parsed.systemErrors) ||
        !Array.isArray(parsed.education) ||
        !Array.isArray(parsed.services) ||
        !Array.isArray(parsed.speakingTopics) ||
        !Array.isArray(parsed.pricingPackages) ||
        !Array.isArray(parsed.pageSettings) ||
        !Array.isArray(parsed.navigationSettings) ||
        !Array.isArray(parsed.identityLinks) ||
        !parsed.programShowcases ||
        !Array.isArray(parsed.redirectRules) ||
        !parsed.branding ||
        !parsed.uploadSettings ||
        !Array.isArray(parsed.socialLinks)
      ) {
        this.writeDbAtomic(loaded);
      }
      return loaded;
    } catch {
      const initial = buildInitialDb();
      this.writeDbAtomic(initial);
      return initial;
    }
  }

  private writeDbAtomic(next: PortfolioDbSchema): void {
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
    this.recordFileSignature();
  }

  private recordFileSignature(): void {
    try {
      const stat = fs.statSync(this.filePath);
      this.lastLoadedMtimeMs = stat.mtimeMs;
      this.lastLoadedSize = stat.size;
    } catch {
      // ignore stat errors
    }
  }

  /**
   * Checks whether `portfolio-db.json` changed on disk (e.g., modified by another worker/process)
   * and reloads memory + invalidates cached public JSON immediately instead of serving stale data.
   */
  private reloadIfFileChanged(): void {
    try {
      const stat = fs.statSync(this.filePath);
      if (stat.mtimeMs !== this.lastLoadedMtimeMs || stat.size !== this.lastLoadedSize) {
        this.db = this.loadDb();
        this.lastLoadedMtimeMs = stat.mtimeMs;
        this.lastLoadedSize = stat.size;
        this.invalidatePublicCache();
      }
    } catch {
      // ignore transient stat errors
    }
  }

  private invalidatePublicCache(): void {
    this.cachedPublicJson = null;
    this.cachedPublicEtag = null;
  }

  /**
   * Executes a database mutation transactionally: rolls back in-memory state if atomic disk write fails.
   */
  private runTransaction<T>(
    mutator: (draft: PortfolioDbSchema) => {
      result: T;
      sync?: Omit<SyncEventPayload, 'version' | 'updatedAt'>;
    },
  ): T {
    const backup = JSON.parse(JSON.stringify(this.db)) as PortfolioDbSchema;
    try {
      const { result, sync } = mutator(this.db);
      if (sync) {
        const ts = nowIso();
        const nextVersion = (this.db.meta?.version || 0) + 1;
        this.db.meta = {
          version: nextVersion,
          updatedAt: ts,
        };
        const eventRecord: SyncEventRecord = {
          ...sync,
          version: nextVersion,
          updatedAt: ts,
        };
        if (!Array.isArray(this.db.syncEvents)) {
          this.db.syncEvents = [];
        }
        this.db.syncEvents.push(eventRecord);
        if (this.db.syncEvents.length > 100) {
          this.db.syncEvents = this.db.syncEvents.slice(-100);
        }
        this.writeDbAtomic(this.db);
        if (sync.visibility === 'public_changed') {
          this.invalidatePublicCache();
        }
        syncBus.broadcast(eventRecord);
      } else {
        this.writeDbAtomic(this.db);
      }
      return result;
    } catch (err) {
      this.db = backup;
      throw err;
    }
  }

  private pushAuditLog(
    draft: PortfolioDbSchema,
    action: string,
    module: string,
    recordId: string,
    summary: string,
  ): AuditLog {
    const entry: AuditLog = {
      id: makeId('log'),
      actorUid: ADMIN_ACTOR_UID,
      actorEmail: ADMIN_ACTOR_LABEL,
      action: action.slice(0, 80),
      module: module.slice(0, 80),
      recordId: recordId.slice(0, 128),
      summary: summary.slice(0, 600),
      createdAt: nowIso(),
    };
    draft.auditLogs.unshift(entry);
    if (draft.auditLogs.length > 300) {
      draft.auditLogs = draft.auditLogs.slice(0, 300);
    }
    return entry;
  }

  private pushNotification(
    draft: PortfolioDbSchema,
    params: {
      title: string;
      message: string;
      category: NotificationCategory;
      severity?: NotificationSeverity;
      relatedModule?: string;
      relatedId?: string;
    },
  ): NotificationItem {
    const item: NotificationItem = {
      id: makeId('notif'),
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 600),
      category: params.category,
      severity: params.severity || 'info',
      isRead: false,
      relatedModule: (params.relatedModule || params.category).slice(0, 80),
      relatedId: (params.relatedId || '').slice(0, 128),
      createdAt: nowIso(),
    };
    draft.notifications.unshift(item);
    if (draft.notifications.length > 200) {
      draft.notifications = draft.notifications.slice(0, 200);
    }
    return item;
  }

  public getMeta(): DbMeta {
    this.reloadIfFileChanged();
    return { ...this.db.meta };
  }

  public addAuditLog(action: string, module: string, recordId: string, summary: string): AuditLog {
    return this.runTransaction((draft) => {
      const entry = this.pushAuditLog(draft, action, module, recordId, summary);
      return { result: entry };
    });
  }

  public getPublicEducation(): EducationItem[] {
    this.reloadIfFileChanged();
    const published = (this.db.education || [])
      .filter((x) => x.status === 'published')
      .map((item) => ({
        ...item,
        coursework: Array.isArray(item.coursework) ? item.coursework : [],
        subjects: Array.isArray(item.subjects) ? item.subjects : [],
        achievements: Array.isArray(item.achievements) ? item.achievements : [],
        awards: Array.isArray(item.awards) ? item.awards : [],
        activities: Array.isArray(item.activities) ? item.activities : [],
        projects: Array.isArray(item.projects) ? item.projects : [],
        skills: Array.isArray(item.skills) ? item.skills : [],
        highlights: Array.isArray(item.highlights) ? item.highlights : [],
        linkedCertificateIds: Array.isArray(item.linkedCertificateIds) ? item.linkedCertificateIds : [],
        // Never expose private academic documents to public endpoints
        documents: (Array.isArray(item.documents) ? item.documents : []).filter((doc) => doc.isPublic === true),
      }));
    return sortEducationItems(published);
  }

  public getPublicPortfolioPayload(): { json: string; etag: string; version: number; updatedAt: string } {
    this.reloadIfFileChanged();
    if (this.cachedPublicJson && this.cachedPublicEtag) {
      return {
        json: this.cachedPublicJson,
        etag: this.cachedPublicEtag,
        version: this.db.meta.version,
        updatedAt: this.db.meta.updatedAt,
      };
    }

    const payload = {
      version: this.db.meta.version,
      updatedAt: this.db.meta.updatedAt,
      profile: this.db.profile,
      settings: this.db.settings,
      branding: this.db.branding,
      experiences: sortByOrder(this.db.experiences.filter((x) => x.status === 'published')),
      education: this.getPublicEducation(),
      projects: sortByOrder(this.db.projects.filter((x) => x.status === 'published')),
      certifications: sortByOrder(this.db.certifications.filter((x) => x.status === 'published')),
      skills: sortByOrder(this.db.skills.filter((x) => x.status === 'published')),
      communityActivities: sortByOrder(this.db.communityActivities.filter((x) => x.status === 'published')),
      blogCategories: this.db.blogCategories,
      blogPosts: [...this.db.blogPosts]
        .filter((x) => x.status === 'published')
        .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '')),
      services: sortByOrder(this.db.services.filter((x) => x.status === 'published')),
      speakingTopics: sortByOrder(this.db.speakingTopics.filter((x) => x.status === 'published')),
      speakingEvents: sortByOrder(this.db.speakingEvents.filter((x) => x.status === 'published')),
      pricingPackages: sortByOrder(this.db.pricingPackages.filter((x) => x.status === 'published')),
      clients: sortByOrder(this.db.clients.filter((x) => x.status === 'published')),
      testimonials: sortByOrder(this.db.testimonials.filter((x) => x.status === 'published')),
      codingProfiles: sortByOrder(this.db.codingProfiles.filter((x) => x.status === 'published')),
      startups: sortByOrder(this.db.startups.filter((x) => x.status === 'published')),
      teamMembers: sortByOrder(this.db.teamMembers.filter((x) => x.status === 'published' && x.isActive !== false)),
      pageSettings: sortByOrder(this.db.pageSettings),
      navigationSettings: sortByOrder(this.db.navigationSettings),
      identityLinks: sortByOrder(this.db.identityLinks),
      socialLinks: sortByOrder((this.db.socialLinks || []).filter((x) => x.enabled !== false)),
      programShowcases: this.db.programShowcases,
      maintenance: toPublicMaintenanceInfo(this.db.maintenance),
    };

    const json = JSON.stringify(payload);
    const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 12);
    const etag = `W/"v${this.db.meta.version}-${hash}"`;
    this.cachedPublicJson = json;
    this.cachedPublicEtag = etag;
    return { json, etag, version: this.db.meta.version, updatedAt: this.db.meta.updatedAt };
  }

  public getPublishedBlogSlugs(): string[] {
    return this.db.blogPosts
      .filter((p) => p.status === 'published' && p.slug)
      .map((p) => p.slug);
  }

  public getPublishedBlogPosts(): BlogPost[] {
    return [...this.db.blogPosts]
      .filter((p) => p.status === 'published' && p.slug)
      .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  }

  public getPublishedProjectSlugs(): string[] {
    return this.db.projects
      .filter((p) => p.status === 'published' && p.slug)
      .map((p) => p.slug);
  }

  public getViewCount(collection: 'projects' | 'blogPosts', slug: string): number {
    return this.db.analytics?.views?.[`${collection}:${slug}`] || 0;
  }

  public recordView(collection: 'projects' | 'blogPosts', slug: string): number | null {
    const list = this.db[collection] as Array<{ slug: string; status: ContentStatus }>;
    const exists = list.some((item) => item.slug === slug && item.status === 'published');
    if (!exists) return null;
    const key = `${collection}:${slug}`;
    return this.runTransaction((draft) => {
      if (!draft.analytics) draft.analytics = { views: {} };
      const next = (draft.analytics.views[key] || 0) + 1;
      draft.analytics.views[key] = next;
      return { result: next };
    });
  }

  public getEducationAnalytics(): EducationAnalyticsSnapshot {
    const existing = this.db.analytics?.education;
    return {
      pageViews: existing?.pageViews || 0,
      totalEntryViews: existing?.totalEntryViews || 0,
      totalCertificateClicks: existing?.totalCertificateClicks || 0,
      totalWebsiteClicks: existing?.totalWebsiteClicks || 0,
      totalExpandToggles: existing?.totalExpandToggles || 0,
      byEntry: existing?.byEntry ? { ...existing.byEntry } : {},
    };
  }

  public recordEducationEvent(
    eventType: EducationAnalyticsEventType,
    entryId?: string,
  ): EducationAnalyticsSnapshot | null {
    if (eventType !== 'page_view') {
      const target = (this.db.education || []).find(
        (e) => e.id === entryId && e.status === 'published',
      );
      if (!target) return null;
    }
    return this.runTransaction((draft) => {
      if (!draft.analytics) draft.analytics = { views: {} };
      if (!draft.analytics.education) {
        draft.analytics.education = {
          pageViews: 0,
          totalEntryViews: 0,
          totalCertificateClicks: 0,
          totalWebsiteClicks: 0,
          totalExpandToggles: 0,
          byEntry: {},
        };
      }
      const ed = draft.analytics.education;
      if (eventType === 'page_view') {
        ed.pageViews = (ed.pageViews || 0) + 1;
      } else if (entryId) {
        if (!ed.byEntry[entryId]) {
          ed.byEntry[entryId] = { views: 0, certificateClicks: 0, websiteClicks: 0, expandToggles: 0 };
        }
        const bucket = ed.byEntry[entryId];
        if (eventType === 'entry_view') {
          ed.totalEntryViews += 1;
          bucket.views += 1;
        } else if (eventType === 'certificate_click') {
          ed.totalCertificateClicks += 1;
          bucket.certificateClicks += 1;
        } else if (eventType === 'website_click') {
          ed.totalWebsiteClicks += 1;
          bucket.websiteClicks += 1;
        } else if (eventType === 'expand_toggle') {
          ed.totalExpandToggles += 1;
          bucket.expandToggles += 1;
        }
      }
      return { result: { ...ed, byEntry: { ...ed.byEntry } } };
    });
  }

  public isStrictlyPrivateEducationMedia(filename: string): boolean {
    if (!filename) return false;
    const targetUrl = `/api/media/file/${filename}`;
    let foundPrivate = false;
    for (const edu of this.db.education || []) {
      for (const doc of edu.documents || []) {
        if (doc.url === targetUrl || doc.url.endsWith(`/${filename}`)) {
          if (edu.status === 'published' && doc.isPublic === true) {
            return false;
          }
          foundPrivate = true;
        }
      }
    }
    if (!foundPrivate) return false;
    // If referenced publicly anywhere else (logos, projects, certificates, branding, etc.), allow it
    const publicRefs = new Set<string>();
    extractMediaFilenamesFromValue(this.db.profile, publicRefs);
    extractMediaFilenamesFromValue(this.db.settings, publicRefs);
    extractMediaFilenamesFromValue(this.db.branding, publicRefs);
    extractMediaFilenamesFromValue(this.db.experiences, publicRefs);
    extractMediaFilenamesFromValue(this.db.projects, publicRefs);
    extractMediaFilenamesFromValue(this.db.certifications.filter((c) => c.status === 'published'), publicRefs);
    extractMediaFilenamesFromValue(this.db.blogPosts.filter((b) => b.status === 'published'), publicRefs);
    for (const edu of this.db.education || []) {
      if (edu.status === 'published' && edu.institutionLogo) {
        extractMediaFilenamesFromValue(edu.institutionLogo, publicRefs);
      }
    }
    return !publicRefs.has(filename);
  }

  public getSeoMetaForPath(
    pathname: string,
    baseUrl: string,
  ): {
    title: string;
    description: string;
    ogImage: string;
    canonicalUrl: string;
    ogType: 'website' | 'article';
    robots: string;
    keywords: string;
    googleSiteVerification: string;
    jsonLd: Record<string, unknown>;
    noscriptTitle: string;
    noscriptBody: string;
    noscriptLinks: Array<{ label: string; href: string }>;
  } {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    const settings = this.db.settings;
    const profile = this.db.profile;
    const defaultTitle = settings.siteTitle || `${profile.fullName} — Portfolio`;
    const defaultDesc = settings.metaDescription || profile.shortBio;
    const defaultImg = settings.ogImageUrl || profile.avatarUrl || profile.heroImageUrl || '';
    const defaultRobots = `${settings.defaultRobotsIndex === false ? 'noindex' : 'index'}, ${settings.defaultRobotsFollow === false ? 'nofollow' : 'follow'}`;
    const googleSiteVerification = settings.googleSiteVerification || '';
    const resolveImg = (img: string) => {
      if (!img) return '';
      if (img.startsWith('http://') || img.startsWith('https://')) return img;
      return `${cleanBase}${img.startsWith('/') ? '' : '/'}${img}`;
    };

    const coreNoscriptLinks = [
      { label: 'Home', href: '/' },
      { label: 'About', href: '/about' },
      { label: 'Google Product Expert', href: '/google-product-expert' },
      { label: 'Microsoft Student Ambassador', href: '/microsoft-student-ambassador' },
      { label: 'Projects', href: '/projects' },
      { label: 'Experience', href: '/experience' },
      { label: 'Speaking', href: '/speaking' },
      { label: 'Blog', href: '/blog' },
      { label: 'Contact', href: '/contact' },
    ];

    if (normalizedPath.startsWith('/projects/')) {
      const slug = decodeURIComponent(normalizedPath.slice('/projects/'.length));
      const proj = this.db.projects.find((p) => p.slug === slug && p.status === 'published');
      if (proj) {
        const title = `${proj.title} — ${profile.fullName}`;
        const description = proj.summary;
        const canonicalUrl = `${cleanBase}/projects/${encodeURIComponent(proj.slug)}`;
        return {
          title,
          description,
          ogImage: resolveImg(proj.coverImageUrl || defaultImg),
          canonicalUrl,
          ogType: 'article',
          robots: defaultRobots,
          keywords: (proj.techStack || []).join(', '),
          googleSiteVerification,
          jsonLd: buildStructuredDataGraph({
            baseUrl: cleanBase,
            pathname: `/projects/${proj.slug}`,
            profile,
            settings,
            identityLinks: this.db.identityLinks,
            programShowcases: this.db.programShowcases,
            pageTitle: title,
            pageDescription: description,
            breadcrumbs: [
              { name: 'Home', path: '/' },
              { name: 'Projects', path: '/projects' },
              { name: proj.title, path: `/projects/${proj.slug}` },
            ],
            project: proj,
          }),
          noscriptTitle: proj.title,
          noscriptBody: proj.description || proj.summary,
          noscriptLinks: coreNoscriptLinks,
        };
      }
    }

    if (normalizedPath.startsWith('/blog/')) {
      const slug = decodeURIComponent(normalizedPath.slice('/blog/'.length));
      const post = this.db.blogPosts.find((p) => p.slug === slug && p.status === 'published');
      if (post) {
        const title = post.seoTitle || `${post.title} — ${profile.fullName}`;
        const description = post.seoDescription || post.excerpt;
        const canonicalUrl = `${cleanBase}/blog/${encodeURIComponent(post.slug)}`;
        return {
          title,
          description,
          ogImage: resolveImg(post.coverImageUrl || defaultImg),
          canonicalUrl,
          ogType: 'article',
          robots: defaultRobots,
          keywords: (post.tags || []).join(', '),
          googleSiteVerification,
          jsonLd: buildStructuredDataGraph({
            baseUrl: cleanBase,
            pathname: `/blog/${post.slug}`,
            profile,
            settings,
            identityLinks: this.db.identityLinks,
            programShowcases: this.db.programShowcases,
            pageTitle: title,
            pageDescription: description,
            breadcrumbs: [
              { name: 'Home', path: '/' },
              { name: 'Blog', path: '/blog' },
              { name: post.title, path: `/blog/${post.slug}` },
            ],
            blogPost: post,
          }),
          noscriptTitle: post.title,
          noscriptBody: post.excerpt,
          noscriptLinks: coreNoscriptLinks,
        };
      }
    }

    if (normalizedPath === '/google-product-expert' || normalizedPath === '/microsoft-student-ambassador') {
      const showcaseKey: ProgramShowcaseKey =
        normalizedPath === '/google-product-expert' ? 'googleProductExpert' : 'microsoftStudentAmbassador';
      const showcase = this.db.programShowcases[showcaseKey];
      const pageConfig = this.db.pageSettings.find((p) => p.slug === normalizedPath);
      const title = pageConfig?.seoTitle || showcase.seoTitle || `${profile.fullName} — ${showcase.designation}`;
      const description = pageConfig?.seoDescription || showcase.seoDescription || showcase.summary;
      const robots =
        pageConfig?.enabled === false || pageConfig?.robotsIndex === false || settings.defaultRobotsIndex === false
          ? 'noindex, nofollow'
          : `index, ${pageConfig?.robotsFollow === false || settings.defaultRobotsFollow === false ? 'nofollow' : 'follow'}`;
      const canonicalUrl = pageConfig?.canonicalUrl
        ? pageConfig.canonicalUrl.startsWith('http')
          ? pageConfig.canonicalUrl
          : `${cleanBase}${pageConfig.canonicalUrl}`
        : `${cleanBase}${normalizedPath}`;
      return {
        title,
        description,
        ogImage: resolveImg(pageConfig?.ogImageUrl || showcase.badgeImageUrl || defaultImg),
        canonicalUrl,
        ogType: 'website',
        robots,
        keywords: (pageConfig?.editorialKeywords || []).join(', '),
        googleSiteVerification,
        jsonLd: buildStructuredDataGraph({
          baseUrl: cleanBase,
          pathname: normalizedPath,
          profile,
          settings,
          identityLinks: this.db.identityLinks,
          programShowcases: this.db.programShowcases,
          pageTitle: title,
          pageDescription: description,
          pageSchemaType: 'ProfilePage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: showcase.designation, path: normalizedPath },
          ],
        }),
        noscriptTitle: showcase.headline,
        noscriptBody: `${showcase.summary} ${showcase.nonEmploymentNote}`,
        noscriptLinks: coreNoscriptLinks,
      };
    }

    const pageConfig = this.db.pageSettings.find((p) => p.slug === normalizedPath);
    const staticTitles: Record<string, string> = {
      '/': defaultTitle,
      '/about': `About ${profile.fullName} — BCA Student & Developer`,
      '/services': `Services — ${profile.fullName}`,
      '/experience': `Experience — ${profile.fullName}`,
      '/speaking': `Speaking & Talks — ${profile.fullName}`,
      '/pricing': `Pricing — ${profile.fullName}`,
      '/clients': `Clients — ${profile.fullName}`,
      '/certificates': `Certificates — ${profile.fullName}`,
      '/certifications': `Certificates — ${profile.fullName}`,
      '/coding-profiles': `Coding Profiles — ${profile.fullName}`,
      '/startups': `Startups & Ventures — ${profile.fullName}`,
      '/team': `Team & Collaborators — ${profile.fullName}`,
      '/projects': `Projects — ${profile.fullName}`,
      '/skills': `Technical Skills — ${profile.fullName}`,
      '/community': `Community Contributions — ${profile.fullName}`,
      '/blog': `Blog & Technical Writing — ${profile.fullName}`,
      '/contact': `Contact ${profile.fullName}`,
    };

    const resolvedTitle =
      pageConfig?.seoTitle ||
      staticTitles[normalizedPath] ||
      (pageConfig?.title && normalizedPath !== '/' ? `${pageConfig.title} — ${profile.fullName}` : '') ||
      defaultTitle;
    const resolvedDesc = pageConfig?.seoDescription || pageConfig?.description || defaultDesc;
    const resolvedImg = resolveImg(pageConfig?.ogImageUrl || pageConfig?.bannerUrl || defaultImg);
    const isNoIndex = pageConfig?.enabled === false || pageConfig?.robotsIndex === false || settings.defaultRobotsIndex === false;
    const isNoFollow = pageConfig?.robotsFollow === false || settings.defaultRobotsFollow === false;
    const robots = `${isNoIndex ? 'noindex' : 'index'}, ${isNoFollow ? 'nofollow' : 'follow'}`;
    const canonicalPath = normalizedPath === '/certifications' ? '/certificates' : normalizedPath;
    const canonicalUrl = pageConfig?.canonicalUrl
      ? pageConfig.canonicalUrl.startsWith('http')
        ? pageConfig.canonicalUrl
        : `${cleanBase}${pageConfig.canonicalUrl}`
      : `${cleanBase}${canonicalPath === '/' ? '' : canonicalPath}`;

    const breadcrumbs =
      canonicalPath !== '/'
        ? [
            { name: 'Home', path: '/' },
            { name: pageConfig?.title || canonicalPath.slice(1).replace(/-/g, ' '), path: canonicalPath },
          ]
        : undefined;

    return {
      title: resolvedTitle,
      description: resolvedDesc,
      ogImage: resolvedImg,
      canonicalUrl,
      ogType: 'website',
      robots,
      keywords: (pageConfig?.editorialKeywords || []).join(', '),
      googleSiteVerification,
      jsonLd: buildStructuredDataGraph({
        baseUrl: cleanBase,
        pathname: canonicalPath,
        profile,
        settings,
        identityLinks: this.db.identityLinks,
        programShowcases: this.db.programShowcases,
        pageTitle: resolvedTitle,
        pageDescription: resolvedDesc,
        pageSchemaType: pageConfig?.schemaType,
        breadcrumbs,
        speakingEvents: canonicalPath === '/speaking' ? this.db.speakingEvents : undefined,
        clients: canonicalPath === '/clients' ? this.db.clients : undefined,
        education: canonicalPath === '/education' ? this.db.education : undefined,
      }),
      noscriptTitle: normalizedPath === '/' ? `${profile.fullName} — ${profile.tagline}` : resolvedTitle,
      noscriptBody:
        normalizedPath === '/'
          ? `${profile.shortBio} ${profile.educationDegree ? `Education: ${profile.educationDegree}, ${profile.educationInstitution}.` : ''}`.trim()
          : resolvedDesc,
      noscriptLinks: coreNoscriptLinks,
    };
  }

  public getEnabledPageRoutes(): string[] {
    const settings = this.db.settings;
    if (settings.defaultRobotsIndex === false) return [];

    const filtered = this.db.pageSettings
      .filter((p) => {
        if (p.enabled === false) return false;
        if (p.robotsIndex === false) return false;
        if (!p.slug.startsWith('/') || p.slug.startsWith('/admin')) return false;
        if (p.slug === '/certifications') return false;
        if (p.slug === '/blog' && settings.showBlog === false) return false;
        if (p.slug === '/certificates' && settings.showCertifications === false) return false;
        if (p.slug === '/community' && settings.showCommunity === false) return false;
        return true;
      })
      .map((p) => p.slug);

    if (filtered.length > 0) return filtered;
    return [
      '/',
      '/about',
      '/education',
      '/google-product-expert',
      '/microsoft-student-ambassador',
      '/services',
      '/experience',
      '/speaking',
      '/pricing',
      '/clients',
      '/certificates',
      '/coding-profiles',
      '/startups',
      '/team',
      '/projects',
      '/blog',
      '/contact',
    ];
  }

  public reorderCollection(
    name: SortableCollectionName,
    orderedIds: string[],
  ): number {
    return this.runTransaction((draft) => {
      const list = draft[name] as unknown as Array<{ id?: string; sortOrder: number; updatedAt?: unknown }>;
      const orderMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => {
        if (typeof id === 'string') orderMap.set(id, (idx + 1) * 10);
      });
      let changed = 0;
      const ts = nowIso();
      for (const item of list) {
        if (item.id && orderMap.has(item.id)) {
          const nextOrder = orderMap.get(item.id)!;
          if (item.sortOrder !== nextOrder) {
            item.sortOrder = nextOrder;
            item.updatedAt = ts;
            changed++;
          }
        }
      }
      if (changed > 0) {
        this.pushAuditLog(draft, 'REORDER', name, 'sort-order', `Reordered ${changed} record(s) in ${name}`);
      }
      return {
        result: changed,
        sync: changed > 0 ? { module: name, action: 'update', recordId: 'sort-order', visibility: 'public_changed' } : undefined,
      };
    });
  }

  public getRecordById(
    collection: 'projects' | 'blogPosts',
    id: string,
  ): (Project | BlogPost) | null {
    const list = this.db[collection] as Array<Project | BlogPost>;
    return list.find((item) => item.id === id) ?? null;
  }

  public getRecordBySlug(
    collection: 'projects' | 'blogPosts',
    slug: string,
  ): (Project | BlogPost) | null {
    const list = this.db[collection] as Array<Project | BlogPost>;
    return list.find((item) => item.slug === slug) ?? null;
  }

  public exportSnapshot(): PortfolioDbSchema {
    return JSON.parse(JSON.stringify(this.db)) as PortfolioDbSchema;
  }

  public restoreSnapshot(snapshot: {
    profile: Omit<Profile, 'id' | 'updatedAt' | 'updatedBy'>;
    settings: Omit<WebsiteSettings, 'id' | 'updatedAt' | 'updatedBy'>;
    experiences: Experience[];
    education?: EducationItem[];
    projects: Project[];
    certifications: Certification[];
    skills: Skill[];
    communityActivities: CommunityActivity[];
    blogCategories: BlogCategory[];
    blogPosts: BlogPost[];
    services?: ServiceItem[];
    speakingTopics?: SpeakingTopic[];
    speakingEvents?: SpeakingEvent[];
    pricingPackages?: PricingPackage[];
    clients?: ClientItem[];
    testimonials?: TestimonialItem[];
    codingProfiles?: CodingProfile[];
    startups?: StartupItem[];
    teamMembers?: TeamMember[];
    pageSettings?: PageSetting[];
    navigationSettings?: NavigationSetting[];
    identityLinks?: IdentityProfileLink[];
    programShowcases?: Partial<Record<ProgramShowcaseKey, ProgramShowcaseConfig>>;
    redirectRules?: RedirectRule[];
    contactMessages?: ContactMessage[];
    mediaFiles?: MediaFile[];
  }): { version: number; updatedAt: string; counts: Record<string, number> } {
    return this.runTransaction((draft) => {
      const ts = nowIso();
      draft.profile = { ...snapshot.profile, id: 'primary', updatedBy: ADMIN_ACTOR_UID, updatedAt: ts };
      draft.settings = { ...snapshot.settings, id: 'site', updatedBy: ADMIN_ACTOR_UID, updatedAt: ts };
      draft.experiences = snapshot.experiences.map((x, idx) => ({
        ...x,
        id: x.id || makeId('expe'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
        sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
      }));
      if (Array.isArray(snapshot.education)) {
        draft.education = snapshot.education.map((x, idx) => ({
          ...x,
          id: x.id || makeId('educ'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      draft.projects = snapshot.projects.map((x, idx) => ({
        ...x,
        id: x.id || makeId('proj'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
        sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
      }));
      draft.certifications = snapshot.certifications.map((x, idx) => ({
        ...x,
        id: x.id || makeId('cert'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
        sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
      }));
      draft.skills = snapshot.skills.map((x, idx) => ({
        ...x,
        id: x.id || makeId('skil'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
        sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
      }));
      draft.communityActivities = snapshot.communityActivities.map((x, idx) => ({
        ...x,
        id: x.id || makeId('comm'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
        sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
      }));
      draft.blogCategories = snapshot.blogCategories.map((x) => ({
        ...x,
        id: x.id || makeId('blog'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
      }));
      draft.blogPosts = snapshot.blogPosts.map((x) => ({
        ...x,
        id: x.id || makeId('post'),
        authorId: x.authorId || ADMIN_ACTOR_UID,
        createdAt: x.createdAt || ts,
        updatedAt: x.updatedAt || ts,
      }));
      if (Array.isArray(snapshot.services)) {
        draft.services = snapshot.services.map((x, idx) => ({
          ...x,
          id: x.id || makeId('srv'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.speakingTopics)) {
        draft.speakingTopics = snapshot.speakingTopics.map((x, idx) => ({
          ...x,
          id: x.id || makeId('spkt'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.speakingEvents)) {
        draft.speakingEvents = snapshot.speakingEvents.map((x, idx) => ({
          ...x,
          id: x.id || makeId('spke'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.pricingPackages)) {
        draft.pricingPackages = snapshot.pricingPackages.map((x, idx) => ({
          ...x,
          id: x.id || makeId('prc'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.clients)) {
        draft.clients = snapshot.clients.map((x, idx) => ({
          ...x,
          id: x.id || makeId('cli'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.testimonials)) {
        draft.testimonials = snapshot.testimonials.map((x, idx) => ({
          ...x,
          id: x.id || makeId('test'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.codingProfiles)) {
        draft.codingProfiles = snapshot.codingProfiles.map((x, idx) => ({
          ...x,
          id: x.id || makeId('code'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.startups)) {
        draft.startups = snapshot.startups.map((x, idx) => ({
          ...x,
          id: x.id || makeId('st'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.teamMembers)) {
        draft.teamMembers = snapshot.teamMembers.map((x, idx) => ({
          ...x,
          id: x.id || makeId('team'),
          authorId: x.authorId || ADMIN_ACTOR_UID,
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.pageSettings)) {
        draft.pageSettings = snapshot.pageSettings.map((x, idx) => ({
          ...x,
          id: x.id || makeId('pg'),
          updatedBy: ADMIN_ACTOR_UID,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.navigationSettings)) {
        draft.navigationSettings = snapshot.navigationSettings.map((x, idx) => ({
          ...x,
          id: x.id || makeId('nav'),
          updatedBy: ADMIN_ACTOR_UID,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (Array.isArray(snapshot.identityLinks)) {
        draft.identityLinks = snapshot.identityLinks.map((x, idx) => ({
          ...x,
          id: x.id || makeId('idl'),
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
          sortOrder: Number.isFinite(x.sortOrder) ? x.sortOrder : (idx + 1) * 10,
        }));
      }
      if (snapshot.programShowcases && typeof snapshot.programShowcases === 'object') {
        if (snapshot.programShowcases.googleProductExpert) {
          draft.programShowcases.googleProductExpert = {
            ...DEFAULT_PROGRAM_SHOWCASES.googleProductExpert,
            ...snapshot.programShowcases.googleProductExpert,
            updatedAt: ts,
          };
        }
        if (snapshot.programShowcases.microsoftStudentAmbassador) {
          draft.programShowcases.microsoftStudentAmbassador = {
            ...DEFAULT_PROGRAM_SHOWCASES.microsoftStudentAmbassador,
            ...snapshot.programShowcases.microsoftStudentAmbassador,
            updatedAt: ts,
          };
        }
      }
      if (Array.isArray(snapshot.redirectRules)) {
        draft.redirectRules = snapshot.redirectRules.map((x) => ({
          ...x,
          id: x.id || makeId('rdr'),
          createdAt: x.createdAt || ts,
          updatedAt: x.updatedAt || ts,
        }));
      }
      if (Array.isArray(snapshot.contactMessages)) {
        draft.contactMessages = snapshot.contactMessages;
      }
      if (Array.isArray(snapshot.mediaFiles)) {
        draft.mediaFiles = snapshot.mediaFiles;
      }

      const counts = {
        experiences: draft.experiences.length,
        projects: draft.projects.length,
        certifications: draft.certifications.length,
        skills: draft.skills.length,
        communityActivities: draft.communityActivities.length,
        blogCategories: draft.blogCategories.length,
        blogPosts: draft.blogPosts.length,
        services: draft.services.length,
        speakingTopics: draft.speakingTopics.length,
        speakingEvents: draft.speakingEvents.length,
        pricingPackages: draft.pricingPackages.length,
        clients: draft.clients.length,
        testimonials: draft.testimonials.length,
        codingProfiles: draft.codingProfiles.length,
        startups: draft.startups.length,
        teamMembers: draft.teamMembers.length,
      };
      this.pushAuditLog(
        draft,
        'RESTORE_BACKUP',
        'system',
        'backup-restore',
        `Restored snapshot (${counts.projects} projects, ${counts.blogPosts} posts, ${counts.experiences} roles)`,
      );
      this.pushNotification(draft, {
        title: 'Database restored from backup',
        message: `Snapshot applied and synchronized (${counts.projects} projects, ${counts.blogPosts} posts).`,
        category: 'system',
        relatedModule: 'system',
      });

      return {
        result: {
          version: (draft.meta?.version || 0) + 1,
          updatedAt: ts,
          counts,
        },
        sync: { module: 'system', action: 'seed', recordId: 'backup-restore', visibility: 'public_changed' },
      };
    });
  }

  public getOverview() {
    const statusBreakdown = { published: 0, draft: 0, unpublished: 0, archived: 0 };
    const statusLists = [
      this.db.experiences,
      this.db.education || [],
      this.db.projects,
      this.db.certifications,
      this.db.skills,
      this.db.communityActivities,
      this.db.blogPosts,
      this.db.services,
      this.db.speakingTopics,
      this.db.speakingEvents,
      this.db.pricingPackages,
      this.db.clients,
      this.db.testimonials,
      this.db.codingProfiles,
      this.db.startups,
      this.db.teamMembers,
    ];
    for (const list of statusLists) {
      for (const item of list) {
        const st = item.status;
        if (st in statusBreakdown) statusBreakdown[st]++;
      }
    }

    const viewsMap = this.db.analytics?.views || {};
    const totalViews = Object.values(viewsMap).reduce((sum, n) => sum + (Number(n) || 0), 0);

    const topViewedProjects = this.db.projects
      .filter((p) => p.slug)
      .map((p) => ({
        id: p.id || p.slug,
        title: p.title,
        slug: p.slug,
        status: p.status,
        views: viewsMap[`projects:${p.slug}`] || 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);

    const topViewedPosts = this.db.blogPosts
      .filter((p) => p.slug)
      .map((p) => ({
        id: p.id || p.slug,
        title: p.title,
        slug: p.slug,
        status: p.status,
        views: viewsMap[`blogPosts:${p.slug}`] || 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);

    // Build 14-day inquiry trend buckets
    const inquiryBuckets = new Map<string, number>();
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      inquiryBuckets.set(d.toISOString().slice(0, 10), 0);
    }
    for (const msg of this.db.contactMessages) {
      const dayKey = String(msg.createdAt || '').slice(0, 10);
      if (inquiryBuckets.has(dayKey)) {
        inquiryBuckets.set(dayKey, (inquiryBuckets.get(dayKey) || 0) + 1);
      }
    }
    const inquiryTrend = Array.from(inquiryBuckets.entries()).map(([date, count]) => ({ date, count }));

    return {
      meta: this.getMeta(),
      counts: {
        totalProjects: this.db.projects.length,
        publishedProjects: this.db.projects.filter((p) => p.status === 'published').length,
        totalCertifications: this.db.certifications.length,
        publishedPosts: this.db.blogPosts.filter((p) => p.status === 'published').length,
        totalMessages: this.db.contactMessages.length,
        unreadMessages: this.db.contactMessages.filter((m) => m.status === 'new').length,
        unreadNotifications: this.db.notifications.filter((n) => !n.isRead).length,
        totalMedia: this.db.mediaFiles.length,
        totalEducation: (this.db.education || []).length,
        totalViews,
      },
      educationAnalytics: this.getEducationAnalytics(),
      statusBreakdown,
      inquiryTrend,
      topViewedProjects,
      topViewedPosts,
      recentAuditLogs: sortByCreatedDesc(this.db.auditLogs).slice(0, 8),
      recentNotifications: sortByCreatedDesc(this.db.notifications).slice(0, 8),
      recentMessages: sortByCreatedDesc(this.db.contactMessages).slice(0, 5),
    };
  }

  public getProfile(): Profile {
    return this.db.profile;
  }

  public saveProfile(data: Omit<Profile, 'id' | 'updatedAt' | 'updatedBy'>): Profile {
    return this.runTransaction((draft) => {
      draft.profile = {
        ...data,
        id: 'primary',
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: nowIso(),
      };
      this.pushAuditLog(draft, 'UPDATE', 'profile', 'primary', `Updated portfolio profile for ${data.fullName}`);
      this.pushNotification(draft, {
        title: 'Profile updated',
        message: `Changes synced to public website (${data.fullName}).`,
        category: 'content',
        relatedModule: 'profile',
        relatedId: 'primary',
      });
      return {
        result: draft.profile,
        sync: { module: 'profile', action: 'update', recordId: 'primary', visibility: 'public_changed' },
      };
    });
  }

  public getSettings(): WebsiteSettings {
    return this.db.settings;
  }

  public saveSettings(data: Omit<WebsiteSettings, 'id' | 'updatedAt' | 'updatedBy'>): WebsiteSettings {
    return this.runTransaction((draft) => {
      draft.settings = {
        ...data,
        id: 'site',
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: nowIso(),
      };
      this.pushAuditLog(draft, 'UPDATE', 'settings', 'site', 'Updated website SEO & visibility settings');
      this.pushNotification(draft, {
        title: 'Settings updated',
        message: 'Site title, visibility, and SEO configuration synced live.',
        category: 'system',
        relatedModule: 'settings',
        relatedId: 'site',
      });
      return {
        result: draft.settings,
        sync: { module: 'settings', action: 'update', recordId: 'site', visibility: 'public_changed' },
      };
    });
  }

  public listCollection(name: ManagedCollectionName, orderByCreated = false, maxItems = 100): unknown[] {
    this.reloadIfFileChanged();
    const items = this.db[name] as { createdAt?: unknown; sortOrder?: number; startYear?: string; startMonth?: string }[];
    const sorted = orderByCreated
      ? sortByCreatedDesc(items)
      : ['contactMessages', 'mediaFiles', 'notifications', 'auditLogs'].includes(name)
        ? sortByCreatedDesc(items)
        : name === 'education'
          ? sortEducationItems(items)
          : SORTABLE_COLLECTIONS.has(name)
            ? sortByOrder(items)
            : items;
    return sorted.slice(0, Math.min(Math.max(maxItems, 1), 300));
  }

  private assertNoDuplicate(
    draft: PortfolioDbSchema,
    name: string,
    payload: Record<string, unknown>,
    excludeId?: string,
  ): void {
    if (name === 'projects' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.projects.some((p) => p.id !== excludeId && p.slug.toLowerCase() === target)) {
        throw new ConflictError(`A project with slug "${payload.slug}" already exists.`);
      }
    }
    if (name === 'blogPosts' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.blogPosts.some((p) => p.id !== excludeId && p.slug.toLowerCase() === target)) {
        throw new ConflictError(`A blog post with slug "${payload.slug}" already exists.`);
      }
    }
    if (name === 'blogCategories') {
      const targetSlug = String(payload.slug || '').toLowerCase();
      const targetName = String(payload.name || '').toLowerCase();
      if (
        draft.blogCategories.some(
          (c) =>
            c.id !== excludeId &&
            (c.slug.toLowerCase() === targetSlug || c.name.toLowerCase() === targetName),
        )
      ) {
        throw new ConflictError(`A blog category named "${payload.name}" already exists.`);
      }
    }
    if (name === 'skills') {
      const targetName = String(payload.name || '').toLowerCase();
      const targetCat = String(payload.category || '').toLowerCase();
      if (
        draft.skills.some(
          (s) =>
            s.id !== excludeId &&
            s.name.toLowerCase() === targetName &&
            s.category.toLowerCase() === targetCat,
        )
      ) {
        throw new ConflictError(`Skill "${payload.name}" already exists in ${payload.category}.`);
      }
    }
    if (name === 'services' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.services.some((s) => s.id !== excludeId && s.slug.toLowerCase() === target)) {
        throw new ConflictError(`A service with slug "${payload.slug}" already exists.`);
      }
    }
    if (name === 'startups' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.startups.some((s) => s.id !== excludeId && s.slug.toLowerCase() === target)) {
        throw new ConflictError(`A startup with slug "${payload.slug}" already exists.`);
      }
    }
    if (name === 'pageSettings' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.pageSettings.some((p) => p.id !== excludeId && p.slug.toLowerCase() === target)) {
        throw new ConflictError(`Page settings for "${payload.slug}" already exist.`);
      }
    }
    if (name === 'redirectRules' && typeof payload.fromPath === 'string') {
      const target = payload.fromPath.toLowerCase();
      if (draft.redirectRules.some((r) => r.id !== excludeId && r.fromPath.toLowerCase() === target)) {
        throw new ConflictError(`A redirect rule for "${payload.fromPath}" already exists.`);
      }
    }
  }

  public createContent(
    name: Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
    payload: Record<string, unknown>,
    label: string,
  ): { id: string } & Record<string, unknown> {
    return this.runTransaction((draft) => {
      this.assertNoDuplicate(draft, name, payload);
      const ts = nowIso();
      const normalized = { ...payload };

      if (name === 'blogPosts') {
        const matchCat = draft.blogCategories.find(
          (c) => c.name.toLowerCase() === String(normalized.categoryName || '').toLowerCase(),
        );
        if (matchCat) {
          normalized.categoryId = matchCat.id || '';
          normalized.categoryName = matchCat.name;
        }
        if (normalized.status === 'published' && !normalized.publishedAt) {
          normalized.publishedAt = ts.slice(0, 10);
        }
      }

      const record = {
        ...normalized,
        id: makeId(name.slice(0, 4)),
        authorId: ADMIN_ACTOR_UID,
        createdAt: ts,
        updatedAt: ts,
      } as { id: string; status?: ContentStatus } & Record<string, unknown>;

      (draft[name] as unknown as Array<Record<string, unknown>>).push(record);
      this.pushAuditLog(draft, 'CREATE', name, record.id, `Created ${label}`);
      this.pushNotification(draft, {
        title: `Created in ${name}`,
        message: label,
        category: 'content',
        relatedModule: name,
        relatedId: record.id,
      });

      const visibility: SyncVisibility =
        ALWAYS_PUBLIC_COLLECTIONS.has(name) || record.status === 'published' ? 'public_changed' : 'admin_only';
      return {
        result: record,
        sync: { module: name, action: 'create', recordId: record.id, visibility },
      };
    });
  }

  public updateContent(
    name: Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
    id: string,
    payload: Record<string, unknown>,
    label: string,
    isStatusOnly = false,
  ): Record<string, unknown> | null {
    return this.runTransaction((draft) => {
      const list = draft[name] as unknown as Array<Record<string, unknown>>;
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return { result: null };

      const existing = list[idx];
      const mergedCandidate = { ...existing, ...payload };
      this.assertNoDuplicate(draft, name, mergedCandidate, id);

      if (name === 'blogPosts') {
        const matchCat = draft.blogCategories.find(
          (c) => c.name.toLowerCase() === String(mergedCandidate.categoryName || '').toLowerCase(),
        );
        if (matchCat) {
          mergedCandidate.categoryId = matchCat.id || '';
          mergedCandidate.categoryName = matchCat.name;
        }
        if (mergedCandidate.status === 'published' && !mergedCandidate.publishedAt) {
          mergedCandidate.publishedAt = nowIso().slice(0, 10);
        }
      }

      const updated: Record<string, unknown> = {
        ...mergedCandidate,
        id: existing.id,
        authorId: existing.authorId || ADMIN_ACTOR_UID,
        createdAt: existing.createdAt,
        updatedAt: nowIso(),
      };
      list[idx] = updated;

      // Maintain category -> blogPosts referential consistency
      if (name === 'blogCategories' && typeof updated.name === 'string') {
        for (const post of draft.blogPosts) {
          if (post.categoryId === id) {
            post.categoryName = updated.name;
            post.updatedAt = nowIso();
          }
        }
      }

      // Automatically preserve SEO equity with 301 redirect when a published item's slug changes
      if (
        (name === 'projects' || name === 'blogPosts') &&
        existing.status === 'published' &&
        typeof existing.slug === 'string' &&
        typeof updated.slug === 'string' &&
        existing.slug !== updated.slug
      ) {
        const prefix = name === 'projects' ? '/projects/' : '/blog/';
        const fromPath = `${prefix}${existing.slug}`;
        const toPath = `${prefix}${updated.slug}`;
        if (!Array.isArray(draft.redirectRules)) draft.redirectRules = [];
        // Update any existing rule targeting the old path to avoid redirect chains
        for (const rule of draft.redirectRules) {
          if (rule.toPath === fromPath && rule.statusCode !== 410) {
            rule.toPath = toPath;
            rule.updatedAt = nowIso();
          }
        }
        // Remove any inverse rule to prevent circular redirect loops
        draft.redirectRules = draft.redirectRules.filter((r) => !(r.fromPath === toPath && r.toPath === fromPath));
        const existingRule = draft.redirectRules.find((r) => r.fromPath === fromPath);
        if (existingRule) {
          existingRule.toPath = toPath;
          existingRule.statusCode = 301;
          existingRule.enabled = true;
          existingRule.updatedAt = nowIso();
        } else {
          draft.redirectRules.unshift({
            id: makeId('rdr'),
            fromPath,
            toPath,
            statusCode: 301,
            reason: `Auto-created when ${name === 'projects' ? 'project' : 'blog post'} slug changed`,
            enabled: true,
            createdAt: nowIso(),
            updatedAt: nowIso(),
          });
        }
      }

      const prevStatus = existing.status;
      const nextStatus = updated.status;
      const wasOrIsPublic =
        ALWAYS_PUBLIC_COLLECTIONS.has(name) || prevStatus === 'published' || nextStatus === 'published';

      this.pushAuditLog(draft, isStatusOnly ? 'STATUS' : 'UPDATE', name, id, `Updated ${label}`);
      this.pushNotification(draft, {
        title: `Updated in ${name}`,
        message: label,
        category: 'content',
        relatedModule: name,
        relatedId: id,
      });

      return {
        result: updated,
        sync: {
          module: name,
          action: isStatusOnly ? 'status' : 'update',
          recordId: id,
          visibility: wasOrIsPublic ? 'public_changed' : 'admin_only',
        },
      };
    });
  }

  public deleteContent(
    name: Exclude<ManagedCollectionName, 'auditLogs'>,
    id: string,
    label: string,
  ): { deleted: boolean; removedItem?: Record<string, unknown> } {
    return this.runTransaction<{ deleted: boolean; removedItem?: Record<string, unknown> }>((draft) => {
      const list = draft[name] as unknown as Array<Record<string, unknown>>;
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return { result: { deleted: false } };

      const [removedItem] = list.splice(idx, 1);
      const isPublicRecord =
        ALWAYS_PUBLIC_COLLECTIONS.has(name) ||
        (name !== 'contactMessages' &&
          name !== 'notifications' &&
          name !== 'mediaFiles' &&
          removedItem.status === 'published');

      this.pushAuditLog(draft, 'DELETE', name, id, `Deleted ${label}`);

      return {
        result: { deleted: true, removedItem },
        sync: {
          module: name,
          action: 'delete',
          recordId: id,
          visibility: isPublicRecord ? 'public_changed' : 'admin_only',
        },
      };
    });
  }

  public createContactMessage(input: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): ContactMessage {
    return this.runTransaction((draft) => {
      const ts = nowIso();
      const record: ContactMessage = {
        id: makeId('msg'),
        name: input.name,
        email: input.email,
        subject: input.subject,
        message: input.message,
        status: 'new',
        adminNote: '',
        createdAt: ts,
        updatedAt: ts,
      };
      draft.contactMessages.unshift(record);
      this.pushNotification(draft, {
        title: `New message from ${record.name}`,
        message: `Subject: ${record.subject}`,
        category: 'contact',
        severity: 'info',
        relatedModule: 'contact',
        relatedId: record.id,
      });
      return {
        result: record,
        sync: { module: 'contactMessages', action: 'create', recordId: record.id!, visibility: 'admin_only' },
      };
    });
  }

  public updateContactMessage(
    id: string,
    updates: { status: ContactMessage['status']; adminNote: string },
  ): ContactMessage | null {
    return this.runTransaction((draft) => {
      const idx = draft.contactMessages.findIndex((m) => m.id === id);
      if (idx === -1) return { result: null };
      const updated: ContactMessage = {
        ...draft.contactMessages[idx],
        status: updates.status,
        adminNote: updates.adminNote.slice(0, 1000),
        updatedAt: nowIso(),
      };
      draft.contactMessages[idx] = updated;
      this.pushAuditLog(draft, 'UPDATE', 'contactMessages', id, `Marked contact submission as ${updates.status}`);
      return {
        result: updated,
        sync: { module: 'contactMessages', action: 'update', recordId: id, visibility: 'admin_only' },
      };
    });
  }

  public markNotificationRead(id: string, isRead: boolean): NotificationItem | null {
    return this.runTransaction((draft) => {
      const idx = draft.notifications.findIndex((n) => n.id === id);
      if (idx === -1) return { result: null };
      draft.notifications[idx] = { ...draft.notifications[idx], isRead };
      return {
        result: draft.notifications[idx],
        sync: { module: 'notifications', action: 'update', recordId: id, visibility: 'admin_only' },
      };
    });
  }

  public addMediaFile(file: Omit<MediaFile, 'id' | 'createdAt' | 'uploadedBy'>): MediaFile {
    return this.runTransaction((draft) => {
      const record: MediaFile = {
        ...file,
        id: makeId('media'),
        uploadedBy: ADMIN_ACTOR_UID,
        createdAt: nowIso(),
      };
      draft.mediaFiles.unshift(record);
      this.pushAuditLog(
        draft,
        file.storageType === 'local_server' ? 'UPLOAD' : 'CREATE',
        'mediaFiles',
        record.id!,
        file.storageType === 'local_server'
          ? `Uploaded media ${record.originalName} (${record.mimeType})`
          : `Registered external media reference ${record.originalName}`,
      );
      return {
        result: record,
        sync: { module: 'mediaFiles', action: 'create', recordId: record.id!, visibility: 'admin_only' },
      };
    });
  }

  public getBrandingSettings(): BrandingSettings {
    return {
      ...DEFAULT_BRANDING_SETTINGS,
      ...(this.db.branding || {}),
    };
  }

  public saveBrandingSettings(
    data: Omit<BrandingSettings, 'updatedBy' | 'updatedAt'>,
  ): BrandingSettings {
    return this.runTransaction((draft) => {
      const ts = nowIso();
      const saved: BrandingSettings = {
        ...data,
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: ts,
      };
      draft.branding = saved;
      // Keep core site title/logo synchronized when updated in Branding
      if (saved.logoUrl) {
        draft.settings = { ...draft.settings, siteLogoUrl: saved.logoUrl, updatedAt: ts };
      }
      if (saved.siteTitle) {
        draft.settings = { ...draft.settings, siteTitle: saved.siteTitle, updatedAt: ts };
      }
      this.pushAuditLog(draft, 'UPDATE', 'branding', 'global', 'Updated global branding and appearance settings');
      this.pushNotification(draft, {
        title: 'Branding updated',
        message: 'Logos, favicon, and brand appearance synced live across the site.',
        category: 'content',
        relatedModule: 'branding',
        relatedId: 'global',
      });
      return {
        result: saved,
        sync: { module: 'branding', action: 'update', recordId: 'global', visibility: 'public_changed' },
      };
    });
  }

  public getUploadSettings(): UploadSettings {
    return {
      ...DEFAULT_UPLOAD_SETTINGS,
      ...(this.db.uploadSettings || {}),
    };
  }

  public saveUploadSettings(
    data: Omit<UploadSettings, 'updatedBy' | 'updatedAt'>,
  ): UploadSettings {
    return this.runTransaction((draft) => {
      const ts = nowIso();
      const saved: UploadSettings = {
        ...data,
        maxImageSizeMb: Math.min(Math.max(Number(data.maxImageSizeMb) || 5, 1), 20),
        maxDocumentSizeMb: Math.min(Math.max(Number(data.maxDocumentSizeMb) || 10, 1), 25),
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: ts,
      };
      draft.uploadSettings = saved;
      this.pushAuditLog(draft, 'UPDATE', 'uploadSettings', 'global', 'Updated media upload policy settings');
      return {
        result: saved,
        sync: { module: 'uploadSettings', action: 'update', recordId: 'global', visibility: 'admin_only' },
      };
    });
  }

  public getMediaFileById(id: string): MediaFile | null {
    return this.db.mediaFiles.find((m) => m.id === id) ?? null;
  }

  public updateMediaFileMetadata(
    id: string,
    updates: Partial<Pick<MediaFile, 'originalName' | 'category' | 'altText' | 'title' | 'description' | 'aspectRatio' | 'objectPosition'>>,
  ): MediaFile | null {
    return this.runTransaction((draft) => {
      const idx = draft.mediaFiles.findIndex((m) => m.id === id);
      if (idx === -1) return { result: null };
      const existing = draft.mediaFiles[idx];
      const updated: MediaFile = {
        ...existing,
        ...updates,
        updatedAt: nowIso(),
      };
      draft.mediaFiles[idx] = updated;
      this.pushAuditLog(draft, 'UPDATE', 'mediaFiles', id, `Updated metadata for ${updated.originalName}`);
      return {
        result: updated,
        sync: { module: 'mediaFiles', action: 'update', recordId: id, visibility: 'admin_only' },
      };
    });
  }

  public replaceMediaFile(
    id: string,
    replacement: {
      filename: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      url: string;
    },
  ): { updated: MediaFile; oldFilename: string | null } | null {
    return this.runTransaction((draft) => {
      const idx = draft.mediaFiles.findIndex((m) => m.id === id);
      if (idx === -1) return { result: null };
      const existing = draft.mediaFiles[idx];
      const oldUrl = existing.url;
      const oldFilename = existing.storageType === 'local_server' ? existing.filename : null;
      const updated: MediaFile = {
        ...existing,
        filename: replacement.filename,
        originalName: replacement.originalName,
        mimeType: replacement.mimeType,
        sizeBytes: replacement.sizeBytes,
        url: replacement.url,
        storageType: 'local_server',
        updatedAt: nowIso(),
      };
      draft.mediaFiles[idx] = updated;

      // Update any exact string references across the DB so replacing keeps live pages intact
      const replaceUrlDeep = (obj: unknown): unknown => {
        if (typeof obj === 'string') {
          return obj === oldUrl ? replacement.url : obj;
        }
        if (Array.isArray(obj)) {
          return obj.map(replaceUrlDeep);
        }
        if (obj && typeof obj === 'object') {
          const out: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(obj)) {
            out[k] = replaceUrlDeep(v);
          }
          return out;
        }
        return obj;
      };

      if (oldUrl && oldUrl !== replacement.url) {
        draft.profile = replaceUrlDeep(draft.profile) as Profile;
        draft.settings = replaceUrlDeep(draft.settings) as WebsiteSettings;
        draft.branding = replaceUrlDeep(draft.branding) as BrandingSettings;
        draft.experiences = replaceUrlDeep(draft.experiences) as Experience[];
        draft.projects = replaceUrlDeep(draft.projects) as Project[];
        draft.certifications = replaceUrlDeep(draft.certifications) as Certification[];
        draft.communityActivities = replaceUrlDeep(draft.communityActivities) as CommunityActivity[];
        draft.blogPosts = replaceUrlDeep(draft.blogPosts) as BlogPost[];
        draft.services = replaceUrlDeep(draft.services) as ServiceItem[];
        draft.speakingEvents = replaceUrlDeep(draft.speakingEvents) as SpeakingEvent[];
        draft.clients = replaceUrlDeep(draft.clients) as ClientItem[];
        draft.testimonials = replaceUrlDeep(draft.testimonials) as TestimonialItem[];
        draft.codingProfiles = replaceUrlDeep(draft.codingProfiles) as CodingProfile[];
        draft.startups = replaceUrlDeep(draft.startups) as StartupItem[];
        draft.teamMembers = replaceUrlDeep(draft.teamMembers) as TeamMember[];
        draft.pageSettings = replaceUrlDeep(draft.pageSettings) as PageSetting[];
        draft.programShowcases = replaceUrlDeep(draft.programShowcases) as Record<ProgramShowcaseKey, ProgramShowcaseConfig>;
        draft.maintenance = replaceUrlDeep(draft.maintenance) as MaintenanceConfig;
      }

      this.pushAuditLog(draft, 'REPLACE', 'mediaFiles', id, `Replaced media file ${existing.originalName} with ${replacement.originalName}`);
      return {
        result: { updated, oldFilename },
        sync: { module: 'mediaFiles', action: 'update', recordId: id, visibility: 'public_changed' },
      };
    });
  }

  public getMediaUsage(mediaUrlOrFilename: string): MediaUsageReference[] {
    if (!mediaUrlOrFilename) return [];
    const needles = new Set<string>([mediaUrlOrFilename]);
    const match = mediaUrlOrFilename.match(/\/api\/media\/file\/([^/?#]+)/);
    if (match?.[1]) {
      needles.add(match[1]);
      needles.add(`/api/media/file/${match[1]}`);
    }

    const refs: MediaUsageReference[] = [];
    const scanObj = (obj: unknown, module: string, id: string, label: string, fieldPrefix = '') => {
      if (typeof obj === 'string') {
        for (const n of needles) {
          if (n && obj.includes(n)) {
            refs.push({ module, id, label, field: fieldPrefix || 'url' });
            return;
          }
        }
        return;
      }
      if (Array.isArray(obj)) {
        obj.forEach((item, idx) => scanObj(item, module, id, label, `${fieldPrefix}[${idx}]`));
        return;
      }
      if (obj && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
          scanObj(v, module, id, label, fieldPrefix ? `${fieldPrefix}.${k}` : k);
        }
      }
    };

    scanObj(this.db.profile, 'profile', 'primary', 'Profile');
    scanObj(this.db.settings, 'settings', 'site', 'Website Settings');
    scanObj(this.db.branding, 'branding', 'global', 'Branding & Appearance');
    scanObj(this.db.maintenance, 'maintenance', 'site', 'Maintenance Mode');
    scanObj(this.db.programShowcases, 'programShowcases', 'showcases', 'Program Showcases');

    const collections: Array<{ name: string; labelField: string; items: unknown[] }> = [
      { name: 'experiences', labelField: 'title', items: this.db.experiences },
      { name: 'education', labelField: 'institutionName', items: this.db.education || [] },
      { name: 'projects', labelField: 'title', items: this.db.projects },
      { name: 'certifications', labelField: 'title', items: this.db.certifications },
      { name: 'communityActivities', labelField: 'title', items: this.db.communityActivities },
      { name: 'blogPosts', labelField: 'title', items: this.db.blogPosts },
      { name: 'services', labelField: 'title', items: this.db.services },
      { name: 'speakingEvents', labelField: 'title', items: this.db.speakingEvents },
      { name: 'clients', labelField: 'name', items: this.db.clients },
      { name: 'testimonials', labelField: 'authorName', items: this.db.testimonials },
      { name: 'codingProfiles', labelField: 'platform', items: this.db.codingProfiles },
      { name: 'startups', labelField: 'name', items: this.db.startups },
      { name: 'teamMembers', labelField: 'name', items: this.db.teamMembers },
      { name: 'pageSettings', labelField: 'title', items: this.db.pageSettings },
    ];

    for (const col of collections) {
      for (const raw of col.items) {
        const rec = raw as Record<string, unknown>;
        scanObj(rec, col.name, String(rec.id || ''), String(rec[col.labelField] || col.name));
      }
    }

    return refs;
  }

  public getReferencedLocalMediaFilenames(): Set<string> {
    const refs = new Set<string>();
    extractMediaFilenamesFromValue(this.db.profile, refs);
    extractMediaFilenamesFromValue(this.db.settings, refs);
    extractMediaFilenamesFromValue(this.db.branding, refs);
    extractMediaFilenamesFromValue(this.db.experiences, refs);
    extractMediaFilenamesFromValue(this.db.education || [], refs);
    extractMediaFilenamesFromValue(this.db.projects, refs);
    extractMediaFilenamesFromValue(this.db.certifications, refs);
    extractMediaFilenamesFromValue(this.db.communityActivities, refs);
    extractMediaFilenamesFromValue(this.db.blogPosts, refs);
    extractMediaFilenamesFromValue(this.db.services, refs);
    extractMediaFilenamesFromValue(this.db.speakingEvents, refs);
    extractMediaFilenamesFromValue(this.db.clients, refs);
    extractMediaFilenamesFromValue(this.db.testimonials, refs);
    extractMediaFilenamesFromValue(this.db.codingProfiles, refs);
    extractMediaFilenamesFromValue(this.db.startups, refs);
    extractMediaFilenamesFromValue(this.db.teamMembers, refs);
    extractMediaFilenamesFromValue(this.db.pageSettings, refs);
    extractMediaFilenamesFromValue(this.db.programShowcases, refs);
    extractMediaFilenamesFromValue(this.db.maintenance, refs);
    return refs;
  }

  public cleanupOrphanedMedia(uploadDir: string, resolveSafePath: (name: string) => string | null): {
    removedRecords: number;
    removedFiles: number;
  } {
    const referenced = this.getReferencedLocalMediaFilenames();
    let removedFiles = 0;
    let removedRecords = 0;

    return this.runTransaction((draft) => {
      // Remove unreferenced local_server metadata records
      const keepMedia: MediaFile[] = [];
      for (const m of draft.mediaFiles) {
        if (m.storageType === 'local_server' && !referenced.has(m.filename)) {
          const fp = resolveSafePath(m.filename);
          if (fp && fs.existsSync(fp)) {
            try {
              fs.unlinkSync(fp);
              removedFiles++;
            } catch {
              keepMedia.push(m);
              continue;
            }
          }
          removedRecords++;
        } else {
          keepMedia.push(m);
        }
      }
      draft.mediaFiles = keepMedia;

      // Remove unreferenced stray files inside uploadDir
      const tracked = new Set(draft.mediaFiles.filter((m) => m.storageType === 'local_server').map((m) => m.filename));
      if (fs.existsSync(uploadDir)) {
        for (const entry of fs.readdirSync(uploadDir)) {
          if (!referenced.has(entry) && !tracked.has(entry)) {
            const fp = resolveSafePath(entry);
            if (fp && fs.existsSync(fp)) {
              try {
                fs.unlinkSync(fp);
                removedFiles++;
              } catch {
                // ignore locked/unremovable file
              }
            }
          }
        }
      }

      if (removedFiles > 0 || removedRecords > 0) {
        this.pushAuditLog(
          draft,
          'MEDIA_CLEANUP',
          'mediaFiles',
          'orphans',
          `Cleaned up ${removedFiles} orphaned file(s) and ${removedRecords} metadata record(s)`,
        );
      }

      return {
        result: { removedRecords, removedFiles },
        sync: { module: 'mediaFiles', action: 'media_cleanup', recordId: 'orphans', visibility: 'admin_only' },
      };
    });
  }

  public seedStarterContent(): number {
    return this.runTransaction((draft) => {
      const fresh = buildInitialDb();
      draft.profile = fresh.profile;
      draft.settings = fresh.settings;
      draft.experiences = fresh.experiences;
      draft.projects = fresh.projects;
      draft.skills = fresh.skills;
      draft.communityActivities = fresh.communityActivities;
      draft.blogCategories = fresh.blogCategories;
      draft.blogPosts = fresh.blogPosts;
      draft.services = fresh.services;
      draft.speakingTopics = fresh.speakingTopics;
      draft.pricingPackages = fresh.pricingPackages;
      draft.pageSettings = fresh.pageSettings;
      draft.navigationSettings = fresh.navigationSettings;
      const count =
        2 +
        fresh.experiences.length +
        fresh.projects.length +
        fresh.skills.length +
        fresh.communityActivities.length +
        fresh.blogCategories.length +
        fresh.blogPosts.length +
        fresh.services.length +
        fresh.speakingTopics.length +
        fresh.pricingPackages.length +
        fresh.pageSettings.length +
        fresh.navigationSettings.length;
      this.pushAuditLog(draft, 'SEED', 'system', 'starter-content', `Initialized ${count} starter portfolio records`);
      this.pushNotification(draft, {
        title: 'Starter content initialized',
        message: `${count} authentic profile and portfolio records synced live.`,
        category: 'system',
        relatedModule: 'system',
      });
      return {
        result: count,
        sync: { module: 'system', action: 'seed', recordId: 'starter-content', visibility: 'public_changed' },
      };
    });
  }

  // --- Maintenance Mode ---

  public getMaintenanceConfig(): MaintenanceConfig {
    return {
      ...DEFAULT_MAINTENANCE_CONFIG,
      ...this.db.maintenance,
      allowedIps: Array.isArray(this.db.maintenance?.allowedIps) ? [...this.db.maintenance.allowedIps] : [],
    };
  }

  public getMaintenanceHistory(limit = 50): MaintenanceHistoryEntry[] {
    const items = Array.isArray(this.db.maintenanceHistory) ? this.db.maintenanceHistory : [];
    return items.slice(0, Math.min(Math.max(limit, 1), 100));
  }

  public getEvaluatedMaintenanceState(nowMs: number = Date.now()): EvaluatedMaintenanceState {
    const state = evaluateMaintenanceState(this.db.maintenance, nowMs);
    const key = `${state.active}:${state.mode}`;
    if (this.lastObservedMaintenanceKey !== null && this.lastObservedMaintenanceKey !== key) {
      // Scheduled window crossed a boundary since the last observed request — record it cleanly
      this.lastObservedMaintenanceKey = key;
      try {
        this.runTransaction((draft) => {
          const ts = nowIso();
          const action: MaintenanceHistoryEntry['action'] = state.active
            ? 'scheduled_activated'
            : 'scheduled_deactivated';
          const summary = state.active
            ? `Scheduled maintenance activated automatically (${state.reason || 'scheduled window'}).`
            : 'Scheduled maintenance ended automatically; public website restored.';
          draft.maintenanceHistory.unshift({
            id: makeId('mh'),
            action,
            summary,
            actor: 'Scheduler',
            createdAt: ts,
          });
          if (draft.maintenanceHistory.length > 100) {
            draft.maintenanceHistory = draft.maintenanceHistory.slice(0, 100);
          }
          this.pushAuditLog(draft, action.toUpperCase(), 'maintenance', 'site', summary);
          this.pushNotification(draft, {
            title: state.active ? 'Scheduled maintenance started' : 'Scheduled maintenance ended',
            message: summary,
            category: 'system',
            severity: state.active ? 'warning' : 'info',
            relatedModule: 'maintenance',
            relatedId: 'site',
          });
          return {
            result: null,
            sync: { module: 'maintenance', action: 'status', recordId: 'site', visibility: 'public_changed' },
          };
        });
      } catch {
        // Non-fatal on read-only serverless edge
      }
    } else if (this.lastObservedMaintenanceKey === null) {
      this.lastObservedMaintenanceKey = key;
    }
    return state;
  }

  public getPublicMaintenanceInfo(nowMs: number = Date.now()): PublicMaintenanceInfo {
    this.getEvaluatedMaintenanceState(nowMs);
    return toPublicMaintenanceInfo(this.db.maintenance, nowMs);
  }

  public saveMaintenanceConfig(
    data: Omit<MaintenanceConfig, 'updatedBy' | 'updatedAt'>,
    actorLabel: string = ADMIN_ACTOR_LABEL,
  ): { config: MaintenanceConfig; state: EvaluatedMaintenanceState; history: MaintenanceHistoryEntry[] } {
    return this.runTransaction((draft) => {
      const prev = draft.maintenance ?? DEFAULT_MAINTENANCE_CONFIG;
      const ts = nowIso();
      const next: MaintenanceConfig = {
        ...data,
        allowedIps: Array.from(new Set((data.allowedIps || []).map((ip) => ip.trim()).filter(Boolean))),
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: ts,
      };
      draft.maintenance = next;

      let action: MaintenanceHistoryEntry['action'] = 'updated';
      let summary = 'Updated maintenance page settings and schedule.';
      let severity: NotificationSeverity = 'info';

      if (!prev.enabled && next.enabled) {
        action = 'enabled';
        summary = `Maintenance mode ENABLED immediately (${next.reason || 'manual toggle'}).`;
        severity = 'warning';
      } else if (prev.enabled && !next.enabled) {
        action = 'disabled';
        summary = 'Maintenance mode DISABLED; public website restored immediately.';
        severity = 'info';
      } else if (prev.scheduleEnabled !== next.scheduleEnabled || prev.scheduledStartAt !== next.scheduledStartAt || prev.scheduledEndAt !== next.scheduledEndAt) {
        summary = next.scheduleEnabled
          ? `Updated maintenance schedule (${next.scheduledStartAt || 'unset'} → ${next.scheduledEndAt || 'open-ended'}).`
          : 'Disabled scheduled maintenance window.';
      }

      if (!Array.isArray(draft.maintenanceHistory)) draft.maintenanceHistory = [];
      draft.maintenanceHistory.unshift({
        id: makeId('mh'),
        action,
        summary,
        actor: actorLabel,
        createdAt: ts,
      });
      if (draft.maintenanceHistory.length > 100) {
        draft.maintenanceHistory = draft.maintenanceHistory.slice(0, 100);
      }

      this.pushAuditLog(draft, `MAINTENANCE_${action.toUpperCase()}`, 'maintenance', 'site', summary);
      this.pushNotification(draft, {
        title:
          action === 'enabled'
            ? 'Maintenance mode enabled'
            : action === 'disabled'
              ? 'Maintenance mode disabled'
              : 'Maintenance settings updated',
        message: summary,
        category: 'system',
        severity,
        relatedModule: 'maintenance',
        relatedId: 'site',
      });

      const evaluated = evaluateMaintenanceState(next);
      this.lastObservedMaintenanceKey = `${evaluated.active}:${evaluated.mode}`;

      return {
        result: {
          config: next,
          state: evaluated,
          history: draft.maintenanceHistory.slice(0, 50),
        },
        sync: {
          module: 'maintenance',
          action: action === 'updated' ? 'update' : 'status',
          recordId: 'site',
          visibility: 'public_changed',
        },
      };
    });
  }

  // --- Sync Catch-Up Log (Serverless-Compatible) ---

  public getSyncEventsSince(sinceVersion: number, includeAdminOnly: boolean): SyncEventRecord[] {
    this.reloadIfFileChanged();
    const events = Array.isArray(this.db.syncEvents) ? this.db.syncEvents : [];
    return events.filter(
      (evt) => evt.version > sinceVersion && (includeAdminOnly || evt.visibility === 'public_changed'),
    );
  }

  public getLastSyncEvent(includeAdminOnly = true): SyncEventRecord | null {
    const events = Array.isArray(this.db.syncEvents) ? this.db.syncEvents : [];
    for (let i = events.length - 1; i >= 0; i--) {
      if (includeAdminOnly || events[i].visibility === 'public_changed') {
        return events[i];
      }
    }
    return null;
  }

  // --- System Error Ring Buffer & Health Metrics ---

  public recordSystemError(entry: Omit<SystemErrorEntry, 'id' | 'createdAt'>): void {
    try {
      this.runTransaction((draft) => {
        if (!Array.isArray(draft.systemErrors)) draft.systemErrors = [];
        draft.systemErrors.unshift({
          id: makeId('err'),
          source: entry.source,
          path: String(entry.path || '').slice(0, 180),
          statusCode: Number(entry.statusCode) || 500,
          message: String(entry.message || 'Unknown error').slice(0, 400),
          createdAt: nowIso(),
        });
        if (draft.systemErrors.length > 50) {
          draft.systemErrors = draft.systemErrors.slice(0, 50);
        }
        return { result: null };
      });
    } catch {
      // Never crash error middleware if disk write fails
    }
  }

  public getSystemErrors(): SystemErrorEntry[] {
    return Array.isArray(this.db.systemErrors) ? [...this.db.systemErrors] : [];
  }

  public clearSystemErrors(): void {
    this.runTransaction((draft) => {
      draft.systemErrors = [];
      this.pushAuditLog(draft, 'CLEAR_ERRORS', 'system', 'health', 'Cleared resolved system error log');
      return { result: null };
    });
  }

  public getDatabaseHealth(): {
    ok: boolean;
    engine: string;
    version: number;
    lastUpdatedAt: string;
    writable: boolean;
    recordCount: number;
    sizeBytes: number;
    persistedEventCount: number;
  } {
    let writable = false;
    let sizeBytes = 0;
    try {
      fs.accessSync(this.dataDir, fs.constants.R_OK | fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }
    try {
      if (fs.existsSync(this.filePath)) {
        sizeBytes = fs.statSync(this.filePath).size;
      }
    } catch {
      sizeBytes = 0;
    }

    const recordCount =
      this.db.experiences.length +
      this.db.projects.length +
      this.db.certifications.length +
      this.db.skills.length +
      this.db.communityActivities.length +
      this.db.blogCategories.length +
      this.db.blogPosts.length +
      this.db.services.length +
      this.db.speakingTopics.length +
      this.db.speakingEvents.length +
      this.db.pricingPackages.length +
      this.db.clients.length +
      this.db.testimonials.length +
      this.db.codingProfiles.length +
      this.db.startups.length +
      this.db.teamMembers.length +
      this.db.pageSettings.length +
      this.db.navigationSettings.length +
      this.db.contactMessages.length +
      this.db.mediaFiles.length;

    return {
      ok: writable && Boolean(this.db.meta),
      engine: 'Atomic JSON Store (portfolio-db.json)',
      version: this.db.meta?.version || 0,
      lastUpdatedAt: this.db.meta?.updatedAt || '',
      writable,
      recordCount,
      sizeBytes,
      persistedEventCount: Array.isArray(this.db.syncEvents) ? this.db.syncEvents.length : 0,
    };
  }

  // --- SEO Program Showcases, Redirects & Technical Audit ---

  public getProgramShowcases(): Record<ProgramShowcaseKey, ProgramShowcaseConfig> {
    return {
      googleProductExpert: {
        ...DEFAULT_PROGRAM_SHOWCASES.googleProductExpert,
        ...(this.db.programShowcases?.googleProductExpert || {}),
      },
      microsoftStudentAmbassador: {
        ...DEFAULT_PROGRAM_SHOWCASES.microsoftStudentAmbassador,
        ...(this.db.programShowcases?.microsoftStudentAmbassador || {}),
      },
    };
  }

  public saveProgramShowcase(
    key: ProgramShowcaseKey,
    data: ProgramShowcaseConfig,
  ): ProgramShowcaseConfig {
    return this.runTransaction((draft) => {
      const ts = nowIso();
      if (!draft.programShowcases) {
        draft.programShowcases = {
          googleProductExpert: { ...DEFAULT_PROGRAM_SHOWCASES.googleProductExpert },
          microsoftStudentAmbassador: { ...DEFAULT_PROGRAM_SHOWCASES.microsoftStudentAmbassador },
        };
      }
      const saved: ProgramShowcaseConfig = {
        ...data,
        key,
        slug: key === 'googleProductExpert' ? '/google-product-expert' : '/microsoft-student-ambassador',
        updatedAt: ts,
      };
      draft.programShowcases[key] = saved;
      this.pushAuditLog(draft, 'UPDATE', 'programShowcases', key, `Updated ${saved.designation} showcase page`);
      this.pushNotification(draft, {
        title: `${saved.designation} page updated`,
        message: 'Program showcase and structured data synced live.',
        category: 'content',
        relatedModule: 'seo',
        relatedId: key,
      });
      return {
        result: saved,
        sync: { module: 'programShowcases', action: 'update', recordId: key, visibility: 'public_changed' },
      };
    });
  }

  public getActiveRedirect(pathname: string): RedirectRule | null {
    const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    const rules = Array.isArray(this.db.redirectRules) ? this.db.redirectRules : [];
    return (
      rules.find((r) => r.enabled !== false && r.fromPath.replace(/\/+$/, '') === normalized) ?? null
    );
  }

  public getSeoAuditReport(baseUrl: string): SeoAuditReport {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const settings = this.db.settings;
    const profile = this.db.profile;
    const issues: SeoAuditIssue[] = [];

    const enabledPages = this.db.pageSettings.filter((p) => p.enabled !== false && p.slug !== '/certifications');
    const indexablePages = enabledPages.filter((p) => p.robotsIndex !== false && settings.defaultRobotsIndex !== false);
    const publishedProjects = this.db.projects.filter((p) => p.status === 'published');
    const publishedPosts = this.db.blogPosts.filter((p) => p.status === 'published');

    const titleMap = new Map<string, string[]>();
    const descMap = new Map<string, string[]>();
    let missingTitles = 0;
    let missingDescriptions = 0;
    let missingCanonicals = 0;
    let missingSocialImages = 0;

    const recordTitleDesc = (route: string, title: string, desc: string, ogImg: string) => {
      if (!title.trim()) {
        missingTitles++;
        issues.push({ severity: 'error', category: 'Metadata', path: route, message: 'Missing SEO title.' });
      } else {
        const key = title.trim().toLowerCase();
        titleMap.set(key, [...(titleMap.get(key) || []), route]);
        if (title.trim().length > 68) {
          issues.push({
            severity: 'warning',
            category: 'Metadata',
            path: route,
            message: `Title is ${title.trim().length} characters (recommended <= 65 for clean search snippets).`,
          });
        }
      }
      if (!desc.trim()) {
        missingDescriptions++;
        issues.push({ severity: 'error', category: 'Metadata', path: route, message: 'Missing meta description.' });
      } else {
        const key = desc.trim().toLowerCase();
        descMap.set(key, [...(descMap.get(key) || []), route]);
        if (desc.trim().length < 70 || desc.trim().length > 170) {
          issues.push({
            severity: 'info',
            category: 'Metadata',
            path: route,
            message: `Description length is ${desc.trim().length} chars (ideal ~120–160 chars).`,
          });
        }
      }
      if (!ogImg.trim()) {
        missingSocialImages++;
        issues.push({
          severity: 'warning',
          category: 'Social',
          path: route,
          message: 'No page-specific or default OpenGraph social image configured.',
        });
      }
    };

    for (const p of enabledPages) {
      const seoMeta = this.getSeoMetaForPath(p.slug, cleanBase);
      recordTitleDesc(p.slug, p.seoTitle || seoMeta.title, p.seoDescription || p.description || settings.metaDescription, p.ogImageUrl || settings.ogImageUrl);
      if (!seoMeta.canonicalUrl) missingCanonicals++;
    }
    for (const proj of publishedProjects) {
      const route = `/projects/${proj.slug}`;
      recordTitleDesc(route, `${proj.title} — ${profile.fullName}`, proj.summary, proj.coverImageUrl || settings.ogImageUrl);
    }
    for (const post of publishedPosts) {
      const route = `/blog/${post.slug}`;
      recordTitleDesc(route, post.seoTitle || `${post.title} — ${profile.fullName}`, post.seoDescription || post.excerpt, post.coverImageUrl || settings.ogImageUrl);
    }

    let duplicateTitles = 0;
    for (const [, routes] of titleMap) {
      if (routes.length > 1) {
        duplicateTitles += routes.length - 1;
        issues.push({
          severity: 'warning',
          category: 'Duplicates',
          path: routes.join(', '),
          message: `Duplicate SEO title shared across ${routes.length} routes.`,
        });
      }
    }

    let duplicateDescriptions = 0;
    for (const [, routes] of descMap) {
      if (routes.length > 1) {
        duplicateDescriptions += routes.length - 1;
        issues.push({
          severity: 'warning',
          category: 'Duplicates',
          path: routes.join(', '),
          message: `Duplicate meta description shared across ${routes.length} routes.`,
        });
      }
    }

    if (!settings.canonicalUrl) {
      issues.push({
        severity: 'warning',
        category: 'Technical',
        path: 'Global Settings',
        message: 'Set your production Canonical Base URL (e.g., https://aryalsahil.com) once deployed on a custom domain.',
      });
    }
    if (!settings.googleSiteVerification && !settings.googleSiteVerificationFile) {
      issues.push({
        severity: 'info',
        category: 'Search Console',
        path: 'Global Settings',
        message: 'No Google Search Console verification token configured yet.',
      });
    }
    const sameAsUrls = collectSameAsUrls(profile, this.db.identityLinks, this.db.programShowcases);
    if (sameAsUrls.length === 0) {
      issues.push({
        severity: 'warning',
        category: 'Identity & sameAs',
        path: '/admin/seo',
        message: 'Add verified external identity URLs (GitHub, LinkedIn, Google Product Expert, Microsoft Student Ambassador) to strengthen Person sameAs links.',
      });
    }
    const showcases = this.getProgramShowcases();
    if (!showcases.googleProductExpert.profileUrl) {
      issues.push({
        severity: 'info',
        category: 'Program Pages',
        path: '/google-product-expert',
        message: 'Add your official Google Product Expert profile URL when available.',
      });
    }
    if (!showcases.microsoftStudentAmbassador.profileUrl) {
      issues.push({
        severity: 'info',
        category: 'Program Pages',
        path: '/microsoft-student-ambassador',
        message: 'Add your official Microsoft Student Ambassador profile URL when available.',
      });
    }

    // Validate structured data serialization
    let structuredDataValid = true;
    try {
      const sampleGraph = this.getSeoMetaForPath('/', cleanBase).jsonLd;
      const serialized = JSON.stringify(sampleGraph);
      const reparsed = JSON.parse(serialized) as { '@graph'?: unknown[] };
      structuredDataValid = Array.isArray(reparsed['@graph']) && reparsed['@graph'].length >= 2;
    } catch {
      structuredDataValid = false;
      issues.push({
        severity: 'error',
        category: 'Structured Data',
        path: '/',
        message: 'JSON-LD structured data failed validation.',
      });
    }

    // Check sitemap URLs
    const baseRoutes = this.getEnabledPageRoutes();
    const projectRoutes = settings.defaultRobotsIndex === false ? [] : publishedProjects.map((p) => `/projects/${p.slug}`);
    const blogRoutes = settings.defaultRobotsIndex === false || settings.showBlog === false ? [] : publishedPosts.map((p) => `/blog/${p.slug}`);
    const sitemapUrls = Array.from(new Set([...baseRoutes, ...projectRoutes, ...blogRoutes])).map(
      (route) => `${cleanBase}${route}`,
    );

    if (this.db.maintenance?.enabled) {
      issues.push({
        severity: 'warning',
        category: 'Indexing',
        path: 'Site-wide',
        message: 'Maintenance mode is currently active (public routes return HTTP 503 with noindex).',
      });
    }

    return {
      checkedAt: nowIso(),
      canonicalBaseUrl: cleanBase,
      summary: {
        totalPublicPages: enabledPages.length,
        indexablePages: indexablePages.length,
        publishedProjects: publishedProjects.length,
        publishedPosts: publishedPosts.length,
        missingTitles,
        missingDescriptions,
        missingCanonicals,
        missingSocialImages,
        duplicateTitles,
        duplicateDescriptions,
        verifiedSameAsCount: sameAsUrls.length,
        activeRedirects: (this.db.redirectRules || []).filter((r) => r.enabled !== false).length,
        sitemapUrlCount: sitemapUrls.length,
        structuredDataValid,
        robotsConfigured: true,
        searchConsoleMetaConfigured: Boolean(settings.googleSiteVerification),
        searchConsoleFileConfigured: Boolean(settings.googleSiteVerificationFile),
      },
      sitemapUrls,
      issues,
    };
  }
}
