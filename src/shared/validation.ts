import { z } from 'zod';

const safeUrlSchema = z
  .string()
  .max(600)
  .refine(
    (val) => {
      if (!val || val.trim() === '') return true;
      if (val.startsWith('/')) return !val.startsWith('//');
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with https://, http://, or a safe relative path /' }
  );

const slugSchema = z
  .string()
  .min(1, 'Slug is required')
  .max(160)
  .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens');

export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120) || 'item';
}

export function sanitizeHref(url: string | undefined | null): string | undefined {
  if (!url || !url.trim()) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('mailto:')) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : undefined;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(200),
  subject: z.string().trim().min(2, 'Please enter a subject').max(180),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(4000),
  website: z.string().max(120).optional().default(''), // honeypot
  elapsedMs: z.number().min(0).optional(),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  tagline: z.string().trim().min(1).max(200),
  shortBio: z.string().trim().min(1).max(600),
  aboutIntro: z.string().trim().max(4000).default(''),
  educationInstitution: z.string().trim().min(1).max(200),
  educationDegree: z.string().trim().min(1).max(160),
  expectedGraduation: z.string().trim().max(20).default(''),
  location: z.string().trim().min(1).max(120),
  avatarUrl: safeUrlSchema.default(''),
  heroImageUrl: safeUrlSchema.default(''),
  resumeUrl: safeUrlSchema.default(''),
  careerObjectives: z.string().trim().max(2000).default(''),
  technicalInterests: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  currentRoles: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  socialLinks: z
    .object({
      github: safeUrlSchema.optional().default(''),
      linkedin: safeUrlSchema.optional().default(''),
      x: safeUrlSchema.optional().default(''),
      email: z.string().trim().max(200).optional().default(''),
      website: safeUrlSchema.optional().default(''),
    })
    .default({ github: '', linkedin: '', x: '', email: '', website: '' }),
});

export const contentStatusSchema = z.enum(['draft', 'published', 'unpublished', 'archived']);

export const experienceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  organization: z.string().trim().min(1).max(160),
  roleType: z.enum(['ambassador', 'community', 'volunteer', 'education', 'engineering']),
  location: z.string().trim().max(120).default(''),
  startDate: z.string().trim().max(40).default(''),
  endDate: z.string().trim().max(40).default(''),
  isCurrent: z.boolean().default(false),
  description: z.string().trim().min(1).max(2500),
  highlights: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
  verificationUrl: safeUrlSchema.default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const projectSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: slugSchema,
  summary: z.string().trim().min(1).max(400),
  description: z.string().trim().min(1).max(5000),
  category: z.string().trim().min(1).max(80),
  techStack: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  coverImageUrl: safeUrlSchema.default(''),
  galleryUrls: z.array(safeUrlSchema).max(6).default([]),
  githubUrl: safeUrlSchema.default(''),
  liveUrl: safeUrlSchema.default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const certificationSchema = z.object({
  title: z.string().trim().min(1).max(180),
  issuer: z.string().trim().min(1).max(160),
  issueDate: z.string().trim().min(1).max(40),
  credentialId: z.string().trim().max(120).default(''),
  credentialUrl: safeUrlSchema.default(''),
  mediaUrl: safeUrlSchema.default(''),
  mediaType: z.enum(['image', 'pdf']).default('image'),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const skillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(['languages', 'frontend', 'backend', 'databases', 'cloud', 'tools']),
  proficiency: z.enum(['core', 'proficient', 'familiar']).default('proficient'),
  description: z.string().trim().max(240).default(''),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const communityActivitySchema = z.object({
  title: z.string().trim().min(1).max(180),
  program: z.string().trim().min(1).max(140),
  role: z.string().trim().max(120).default(''),
  activityDate: z.string().trim().max(40).default(''),
  location: z.string().trim().max(120).default(''),
  summary: z.string().trim().min(1).max(2000),
  impactNote: z.string().trim().max(500).default(''),
  coverImageUrl: safeUrlSchema.default(''),
  externalUrl: safeUrlSchema.default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const blogCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(240).default(''),
});

export const blogPostSchema = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(200).regex(/^[a-z0-9-]+$/),
  excerpt: z.string().trim().min(1).max(400),
  content: z.string().trim().min(1).max(40000),
  categoryId: z.string().trim().max(128).default(''),
  categoryName: z.string().trim().min(1).max(80),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  coverImageUrl: safeUrlSchema.default(''),
  readTimeMinutes: z.number().int().min(1).max(120).default(5),
  seoTitle: z.string().trim().max(160).default(''),
  seoDescription: z.string().trim().max(320).default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('draft'),
  publishedAt: z.string().trim().max(40).default(''),
});

export const websiteSettingsSchema = z.object({
  siteTitle: z.string().trim().min(1).max(120),
  siteSubtitle: z.string().trim().max(200).default(''),
  metaDescription: z.string().trim().min(1).max(320),
  ogImageUrl: safeUrlSchema.default(''),
  canonicalUrl: safeUrlSchema.default(''),
  contactEmail: z.string().trim().max(200).default(''),
  showBlog: z.boolean().default(true),
  showCertifications: z.boolean().default(true),
  showCommunity: z.boolean().default(true),
  footerNote: z.string().trim().max(240).default(''),
});
