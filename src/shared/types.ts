export type AdminRole = 'super_admin' | 'editor' | 'viewer';
export type ContentStatus = 'draft' | 'published' | 'unpublished' | 'archived';
export type RoleType = 'ambassador' | 'community' | 'volunteer' | 'education' | 'engineering';
export type SkillCategory = 'languages' | 'frontend' | 'backend' | 'databases' | 'cloud' | 'tools';
export type SkillProficiency = 'core' | 'proficient' | 'familiar';
export type MediaCategory = 'profile' | 'project' | 'certificate' | 'blog' | 'general';
export type MediaStorageType = 'local_server' | 'external_url';
export type MessageStatus = 'new' | 'read' | 'replied' | 'archived';
export type NotificationCategory = 'contact' | 'content' | 'upload' | 'auth' | 'security' | 'system';
export type NotificationSeverity = 'info' | 'warning' | 'error';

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
  showBlog: boolean;
  showCertifications: boolean;
  showCommunity: boolean;
  footerNote: string;
  updatedBy?: string;
  updatedAt?: TimestampValue;
}
