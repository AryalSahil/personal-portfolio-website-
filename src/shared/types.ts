export type AdminRole = 'super_admin' | 'editor' | 'viewer';
export type ContentStatus = 'draft' | 'published' | 'unpublished' | 'archived';
export type RoleType = 'ambassador' | 'community' | 'volunteer' | 'education' | 'engineering';
export type EmploymentType =
  | 'Full-time'
  | 'Part-time'
  | 'Contract'
  | 'Internship'
  | 'Freelance'
  | 'Self-employed'
  | 'Temporary'
  | 'Apprenticeship'
  | 'Volunteer'
  | 'Trainee'
  | 'Other';
export type WorkplaceType = 'Remote' | 'Hybrid' | 'On-site';
export type SkillCategory = 'languages' | 'frontend' | 'backend' | 'databases' | 'cloud' | 'tools';
export type SkillProficiency = 'core' | 'proficient' | 'familiar';
export type MediaCategory =
  | 'profile'
  | 'project'
  | 'certificate'
  | 'blog'
  | 'service'
  | 'speaker'
  | 'client'
  | 'startup'
  | 'team'
  | 'logo'
  | 'icon'
  | 'banner'
  | 'document'
  | 'general';
export type MediaStorageType = 'local_server' | 'external_url';
export type MessageStatus = 'new' | 'read' | 'replied' | 'archived';
export type NotificationCategory = 'contact' | 'content' | 'upload' | 'auth' | 'security' | 'system';
export type NotificationSeverity = 'info' | 'warning' | 'error';
export type ServiceAvailability = 'available' | 'limited' | 'waitlist' | 'unavailable';
export type SpeakingEventStatus = 'upcoming' | 'completed' | 'cancelled';
export type StartupStage = 'idea' | 'research' | 'development' | 'beta' | 'launched' | 'paused';
export type NavGroupKey = 'primary' | 'dropdown_work' | 'dropdown_credentials' | 'footer';

export type TimestampValue = { toDate: () => Date; seconds: number; nanoseconds: number } | string | Date | null;

export interface SocialLinks {
  github?: string;
  linkedin?: string;
  x?: string;
  email?: string;
  website?: string;
}

export interface AdminUser {
  id?: string;
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  addedBy: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface Profile {
  id?: string;
  fullName: string;
  tagline: string;
  shortBio: string;
  aboutIntro: string;
  educationInstitution: string;
  educationDegree: string;
  expectedGraduation: string;
  location: string;
  avatarUrl: string;
  heroImageUrl: string;
  resumeUrl: string;
  careerObjectives: string;
  technicalInterests: string[];
  currentRoles: string[];
  alternateNames?: string[];
  jobTitle?: string;
  knowsAbout?: string[];
  verifiedAffiliations?: string[];
  socialLinks: SocialLinks;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}

export interface Experience {
  id?: string;
  title: string;
  organization: string;
  roleType: RoleType;
  employmentType?: EmploymentType | '';
  customEmploymentType?: string;
  workplaceType?: WorkplaceType | '';
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
  highlights: string[];
  responsibilities?: string[];
  skills?: string[];
  logoUrl?: string;
  companyWebsite?: string;
  verificationUrl: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export type EducationLevel =
  | 'Primary Education'
  | 'Secondary Education'
  | 'Higher Secondary Education'
  | 'Diploma'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Doctorate / PhD'
  | 'Professional Certification'
  | 'Other';

export type EducationStatus =
  | 'Currently Studying'
  | 'Graduated'
  | 'Completed'
  | 'Discontinued'
  | 'On Hold'
  | 'Other';

export interface EducationDocument {
  id: string;
  title: string;
  url: string;
  mimeType?: string;
  issueDate?: string;
  verificationUrl?: string;
  isPublic: boolean;
}

export interface EducationItem {
  id?: string;
  // Institution
  institutionName: string;
  institutionType?: string;
  institutionLogo?: string;
  institutionWebsite?: string;
  department?: string;
  city?: string;
  state?: string;
  country?: string;
  location?: string;
  // Qualification
  educationLevel: EducationLevel;
  customEducationLevel?: string;
  degree: string;
  qualificationTitle?: string;
  fieldOfStudy?: string;
  specialization?: string;
  courseDuration?: string;
  // Dates & Status
  startMonth?: string;
  startYear?: string;
  endMonth?: string;
  endYear?: string;
  expectedGraduationMonth?: string;
  expectedGraduationYear?: string;
  isCurrentlyStudying: boolean;
  educationStatus: EducationStatus;
  customStatus?: string;
  // Academic Details
  description: string;
  coursework?: string[];
  subjects?: string[];
  achievements?: string[];
  awards?: string[];
  activities?: string[];
  projects?: string[];
  skills?: string[];
  highlights?: string[];
  // Certificates & Documents
  linkedCertificateIds?: string[];
  documents?: EducationDocument[];
  // SEO & Publication
  seoTitle?: string;
  seoDescription?: string;
  sortOrder: number;
  status: ContentStatus;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export type EducationAnalyticsEventType =
  | 'page_view'
  | 'entry_view'
  | 'certificate_click'
  | 'website_click'
  | 'expand_toggle';

export interface EducationAnalyticsSnapshot {
  pageViews: number;
  totalEntryViews: number;
  totalCertificateClicks: number;
  totalWebsiteClicks: number;
  totalExpandToggles: number;
  byEntry: Record<
    string,
    {
      views: number;
      certificateClicks: number;
      websiteClicks: number;
      expandToggles: number;
    }
  >;
}

export interface Project {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  techStack: string[];
  coverImageUrl: string;
  galleryUrls: string[];
  githubUrl: string;
  liveUrl: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface Certification {
  id?: string;
  title: string;
  issuer: string;
  issueDate: string;
  credentialId: string;
  credentialUrl: string;
  mediaUrl: string;
  mediaType: 'image' | 'pdf';
  category?: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface Skill {
  id?: string;
  name: string;
  category: SkillCategory;
  proficiency: SkillProficiency;
  description: string;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface CommunityActivity {
  id?: string;
  title: string;
  program: string;
  role: string;
  activityDate: string;
  location: string;
  summary: string;
  impactNote: string;
  coverImageUrl: string;
  externalUrl: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface BlogCategory {
  id?: string;
  name: string;
  slug: string;
  description: string;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface BlogPost {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  categoryId: string;
  categoryName: string;
  tags: string[];
  coverImageUrl: string;
  readTimeMinutes: number;
  seoTitle: string;
  seoDescription: string;
  isFeatured: boolean;
  status: ContentStatus;
  publishedAt: string;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface ServiceItem {
  id?: string;
  title: string;
  slug: string;
  category: string;
  description: string;
  deliverables: string[];
  technologies: string[];
  imageUrl: string;
  iconName: string;
  startingPrice: string;
  deliveryTime: string;
  availability: ServiceAvailability;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface SpeakingTopic {
  id?: string;
  title: string;
  category: string;
  description: string;
  formats: string[];
  audienceLevel: string;
  duration: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface SpeakingEvent {
  id?: string;
  title: string;
  organizer: string;
  eventDate: string;
  location: string;
  format: string;
  audienceInfo: string;
  topic: string;
  summary: string;
  eventStatus: SpeakingEventStatus;
  imageUrls: string[];
  videoUrl: string;
  eventUrl: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface PricingFeature {
  label: string;
  included: boolean;
}

export interface PricingPackage {
  id?: string;
  name: string;
  tier: 'basic' | 'professional' | 'premium' | 'enterprise';
  price: string;
  currency: string;
  billingNote: string;
  description: string;
  features: string[];
  deliveryTimeline: string;
  revisions: string;
  isFeatured: boolean;
  isCustomQuote: boolean;
  ctaLabel: string;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface ClientItem {
  id?: string;
  name: string;
  logoUrl: string;
  industry: string;
  description: string;
  projectRef: string;
  websiteUrl: string;
  testimonialQuote: string;
  contactName: string;
  contactDesignation: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface TestimonialItem {
  id?: string;
  clientId: string;
  authorName: string;
  authorDesignation: string;
  organization: string;
  quote: string;
  avatarUrl: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface CodingProfile {
  id?: string;
  platform: string;
  username: string;
  profileUrl: string;
  logoUrl: string;
  description: string;
  statsSummary: string;
  contributionsLabel: string;
  lastUpdatedLabel: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface StartupItem {
  id?: string;
  name: string;
  slug: string;
  logoUrl: string;
  description: string;
  industry: string;
  roleInfo: string;
  productInfo: string;
  stage: StartupStage;
  launchDate: string;
  websiteUrl: string;
  technologies: string[];
  screenshotUrls: string[];
  socialLinks: SocialLinks;
  updates: string[];
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface TeamMember {
  id?: string;
  name: string;
  designation: string;
  groupName: string;
  avatarUrl: string;
  bio: string;
  skills: string[];
  organization: string;
  socialLinks: SocialLinks;
  isActive: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface PageSetting {
  id?: string;
  slug: string;
  title: string;
  description: string;
  bannerUrl: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string;
  canonicalUrl?: string;
  robotsIndex?: boolean;
  robotsFollow?: boolean;
  editorialKeywords?: string[];
  schemaType?: PageSchemaType;
  featuredSections: string[];
  enabled: boolean;
  isSystemProtected: boolean;
  sortOrder: number;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}

export type PageSchemaType =
  | 'WebPage'
  | 'ProfilePage'
  | 'AboutPage'
  | 'CollectionPage'
  | 'ContactPage';

export interface IdentityProfileLink {
  id?: string;
  platform: string;
  label: string;
  url: string;
  description: string;
  isVerified: boolean;
  isPrimary: boolean;
  includeInSameAs: boolean;
  sortOrder: number;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export type ProgramShowcaseKey = 'googleProductExpert' | 'microsoftStudentAmbassador';

export interface ProgramContributionItem {
  title: string;
  description: string;
  url?: string;
  dateLabel?: string;
}

export interface ProgramShowcaseConfig {
  key: ProgramShowcaseKey;
  slug: string;
  programName: string;
  designation: string;
  headline: string;
  summary: string;
  nonEmploymentNote: string;
  expertiseAreas: string[];
  highlights: string[];
  contributions: ProgramContributionItem[];
  badgeImageUrl: string;
  profileUrl: string;
  profileLinkLabel: string;
  verifiedLabel: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt?: string;
}

export interface RedirectRule {
  id?: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302 | 410;
  reason: string;
  enabled: boolean;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface SeoAuditIssue {
  severity: 'error' | 'warning' | 'info';
  category: string;
  path: string;
  message: string;
}

export interface SeoAuditReport {
  checkedAt: string;
  canonicalBaseUrl: string;
  summary: {
    totalPublicPages: number;
    indexablePages: number;
    publishedProjects: number;
    publishedPosts: number;
    missingTitles: number;
    missingDescriptions: number;
    missingCanonicals: number;
    missingSocialImages: number;
    duplicateTitles: number;
    duplicateDescriptions: number;
    verifiedSameAsCount: number;
    activeRedirects: number;
    sitemapUrlCount: number;
    structuredDataValid: boolean;
    robotsConfigured: boolean;
    searchConsoleMetaConfigured: boolean;
    searchConsoleFileConfigured: boolean;
  };
  sitemapUrls: string[];
  issues: SeoAuditIssue[];
}

export interface NavigationSetting {
  id?: string;
  label: string;
  href: string;
  group: NavGroupKey;
  enabled: boolean;
  sortOrder: number;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}

export interface ContactMessage {
  id?: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: MessageStatus;
  adminNote: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface MediaFile {
  id?: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  category: MediaCategory;
  altText: string;
  title?: string;
  description?: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  objectPosition?: string;
  storageType: MediaStorageType;
  uploadedBy?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface MediaUsageReference {
  module: string;
  id: string;
  label: string;
  field: string;
}

export type SocialPlatformKey =
  | 'linkedin'
  | 'github'
  | 'instagram'
  | 'x'
  | 'facebook'
  | 'youtube'
  | 'discord'
  | 'telegram'
  | 'whatsapp'
  | 'medium'
  | 'devto'
  | 'hashnode'
  | 'stackoverflow'
  | 'leetcode'
  | 'codeforces'
  | 'hackerrank'
  | 'kaggle'
  | 'google_developer'
  | 'microsoft_learn'
  | 'website'
  | 'email'
  | 'custom';

export interface SocialLinkItem {
  id?: string;
  platform: SocialPlatformKey;
  customPlatformName?: string;
  label: string;
  url: string;
  icon: SocialPlatformKey | 'globe' | 'mail' | 'link' | 'code' | 'award' | 'message';
  ariaLabel?: string;
  openInNewTab: boolean;
  enabled: boolean;
  sortOrder: number;
  showInHeader: boolean;
  showInHero: boolean;
  showInAbout: boolean;
  showInContact: boolean;
  showInFooter: boolean;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
}

export interface BrandingSettings {
  brandName: string;
  siteTitle: string;
  brandDescription: string;
  logoUrl: string;
  altLogoUrl: string;
  lightLogoUrl: string;
  darkLogoUrl: string;
  mobileLogoUrl: string;
  faviconUrl: string;
  appIconUrl: string;
  logoWidth: number;
  logoHeight: number;
  heroImageUrl: string;
  heroImagePosition: string;
  bannerImageUrl: string;
  backgroundImageUrl: string;
  aboutImageUrl: string;
  aboutImagePosition: string;
  signatureImageUrl: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface UploadSettings {
  maxImageSizeMb: number;
  maxDocumentSizeMb: number;
  allowSvg: boolean;
  allowDocuments: boolean;
  allowedImageTypes: string[];
  allowedDocumentTypes: string[];
  updatedBy?: string;
  updatedAt?: string;
}

export interface NotificationItem {
  id?: string;
  title: string;
  message: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  isRead: boolean;
  relatedModule: string;
  relatedId: string;
  createdAt?: TimestampValue;
}

export interface AuditLog {
  id?: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  module: string;
  recordId: string;
  summary: string;
  createdAt?: TimestampValue;
}

export interface WebsiteSettings {
  id?: string;
  siteTitle: string;
  siteSubtitle: string;
  metaDescription: string;
  ogImageUrl: string;
  siteLogoUrl?: string;
  canonicalUrl: string;
  contactEmail: string;
  googleSiteVerification?: string;
  googleSiteVerificationFile?: string;
  defaultRobotsIndex?: boolean;
  defaultRobotsFollow?: boolean;
  speakerIntro?: string;
  speakerPhotoUrl?: string;
  showBlog: boolean;
  showCertifications: boolean;
  showCommunity: boolean;
  footerNote: string;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}

export type MaintenanceIllustrationStyle = 'gear' | 'clock' | 'rocket' | 'minimal' | 'custom';

export interface MaintenanceConfig {
  enabled: boolean;
  pageTitle: string;
  heading: string;
  message: string;
  description: string;
  announcement: string;
  reason: string;
  logoUrl: string;
  backgroundImageUrl: string;
  illustrationStyle: MaintenanceIllustrationStyle;
  illustrationUrl: string;
  contactEmail: string;
  contactNote: string;
  scheduleEnabled: boolean;
  scheduledStartAt: string;
  scheduledEndAt: string;
  autoActivate: boolean;
  autoDeactivate: boolean;
  showCountdown: boolean;
  allowAdminAccess: boolean;
  allowedIps: string[];
  updatedBy?: string;
  updatedAt?: string;
}

export interface EvaluatedMaintenanceState {
  active: boolean;
  mode: 'off' | 'manual' | 'scheduled';
  reason: string;
  startsAt: string | null;
  endsAt: string | null;
  retryAfterSeconds: number | null;
}

export interface PublicMaintenanceInfo {
  active: boolean;
  mode: 'off' | 'manual' | 'scheduled';
  pageTitle: string;
  heading: string;
  message: string;
  description: string;
  announcement: string;
  reason: string;
  logoUrl: string;
  backgroundImageUrl: string;
  illustrationStyle: MaintenanceIllustrationStyle;
  illustrationUrl: string;
  contactEmail: string;
  contactNote: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  showCountdown: boolean;
  retryAfterSeconds: number | null;
  updatedAt?: string;
}

export interface MaintenanceHistoryEntry {
  id: string;
  action: 'enabled' | 'disabled' | 'scheduled_activated' | 'scheduled_deactivated' | 'updated';
  summary: string;
  actor: string;
  createdAt: string;
}

export interface SyncEventRecord {
  version: number;
  module: string;
  action: 'create' | 'update' | 'delete' | 'status' | 'seed' | 'media_cleanup';
  recordId: string;
  visibility: 'public_changed' | 'admin_only';
  updatedAt: string;
}

export interface SystemErrorEntry {
  id: string;
  source: 'api' | 'sync' | 'storage' | 'maintenance' | 'server';
  path: string;
  statusCode: number;
  message: string;
  createdAt: string;
}

export interface SystemHealthSnapshot {
  checkedAt: string;
  runtimeMode: 'persistent' | 'serverless';
  storageWarning: string | null;
  api: { ok: boolean; uptimeSeconds: number; nodeVersion: string };
  database: {
    ok: boolean;
    engine: string;
    version: number;
    lastUpdatedAt: string;
    writable: boolean;
    recordCount: number;
    sizeBytes: number;
  };
  storage: {
    ok: boolean;
    writable: boolean;
    trackedFiles: number;
    diskFiles: number;
    totalBytes: number;
    warning: string | null;
  };
  realtime: {
    ok: boolean;
    transport: string;
    connectedSseClients: number;
    latestVersion: number;
    persistedEventCount: number;
    lastSyncEvent: SyncEventRecord | null;
  };
  publicApi: {
    ok: boolean;
    etag: string;
    version: number;
    payloadBytes: number;
  };
  maintenance: {
    active: boolean;
    mode: 'off' | 'manual' | 'scheduled';
    manualEnabled: boolean;
    scheduleEnabled: boolean;
    scheduledStartAt: string;
    scheduledEndAt: string;
    allowAdminAccess: boolean;
    allowedIpCount: number;
    updatedAt?: string;
  };
  recentErrors: SystemErrorEntry[];
}

