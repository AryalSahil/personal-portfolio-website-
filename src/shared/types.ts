export type AdminRole = 'super_admin' | 'editor' | 'viewer';
export type ContentStatus = 'draft' | 'published' | 'unpublished' | 'archived';
export type RoleType = 'ambassador' | 'community' | 'volunteer' | 'education' | 'engineering';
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
  socialLinks: SocialLinks;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}

export interface Experience {
  id?: string;
  title: string;
  organization: string;
  roleType: RoleType;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
  highlights: string[];
  responsibilities?: string[];
  skills?: string[];
  logoUrl?: string;
  verificationUrl: string;
  isFeatured: boolean;
  status: ContentStatus;
  sortOrder: number;
  authorId?: string;
  createdAt?: TimestampValue;
  updatedAt?: TimestampValue;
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
  featuredSections: string[];
  enabled: boolean;
  isSystemProtected: boolean;
  sortOrder: number;
  updatedBy?: string;
  updatedAt?: TimestampValue;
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
  storageType: MediaStorageType;
  uploadedBy?: string;
  createdAt?: TimestampValue;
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
  canonicalUrl: string;
  contactEmail: string;
  speakerIntro?: string;
  speakerPhotoUrl?: string;
  showBlog: boolean;
  showCertifications: boolean;
  showCommunity: boolean;
  footerNote: string;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}
