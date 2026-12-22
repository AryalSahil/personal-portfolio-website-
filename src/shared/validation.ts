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
  alternateNames: z.array(z.string().trim().min(1).max(120)).max(6).optional().default([]),
  jobTitle: z.string().trim().max(160).optional().default(''),
  knowsAbout: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  verifiedAffiliations: z.array(z.string().trim().min(1).max(140)).max(10).optional().default([]),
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

const socialLinksSchema = z
  .object({
    github: safeUrlSchema.optional().default(''),
    linkedin: safeUrlSchema.optional().default(''),
    x: safeUrlSchema.optional().default(''),
    email: z.string().trim().max(200).optional().default(''),
    website: safeUrlSchema.optional().default(''),
  })
  .default({ github: '', linkedin: '', x: '', email: '', website: '' });

export const EMPLOYMENT_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Freelance',
  'Self-employed',
  'Temporary',
  'Apprenticeship',
  'Volunteer',
  'Trainee',
  'Other',
] as const;

export const WORKPLACE_TYPE_OPTIONS = ['Remote', 'Hybrid', 'On-site'] as const;

export const PUBLIC_EMPLOYMENT_FILTER_OPTIONS = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Freelance',
  'Self-employed',
  'Volunteer',
  'Other',
] as const;

export function getDisplayEmploymentType(exp: {
  employmentType?: string | null;
  customEmploymentType?: string | null;
}): string {
  const emp = (exp.employmentType || '').trim();
  if (!emp) return '';
  if (emp === 'Other') {
    return (exp.customEmploymentType || '').trim() || 'Other';
  }
  return emp;
}

export function getEmploymentFilterBucket(exp: {
  employmentType?: string | null;
}): string {
  const emp = (exp.employmentType || '').trim();
  if (!emp) return '';
  if (
    emp === 'Full-time' ||
    emp === 'Part-time' ||
    emp === 'Contract' ||
    emp === 'Internship' ||
    emp === 'Freelance' ||
    emp === 'Self-employed' ||
    emp === 'Volunteer'
  ) {
    return emp;
  }
  // Temporary, Apprenticeship, Trainee, Other map to "Other" in the condensed public filter bar
  return 'Other';
}

export const experienceBaseSchema = z.object({
  title: z.string().trim().min(1, 'Job/Position title is required').max(160),
  organization: z.string().trim().min(1, 'Company/Organization name is required').max(160),
  roleType: z
    .enum(['ambassador', 'community', 'volunteer', 'education', 'engineering'])
    .optional()
    .default('community'),
  employmentType: z.union([z.enum(EMPLOYMENT_TYPE_OPTIONS), z.literal('')]).optional().default(''),
  customEmploymentType: z
    .string()
    .trim()
    .max(80, 'Custom employment type must be 80 characters or fewer')
    .optional()
    .default(''),
  workplaceType: z.union([z.enum(WORKPLACE_TYPE_OPTIONS), z.literal('')]).optional().default(''),
  location: z.string().trim().max(120).optional().default(''),
  startDate: z.string().trim().max(40).optional().default(''),
  endDate: z.string().trim().max(40).optional().default(''),
  isCurrent: z.boolean().default(false),
  description: z.string().trim().min(1, 'Description is required').max(2500),
  highlights: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
  responsibilities: z.array(z.string().trim().min(1).max(240)).max(10).optional().default([]),
  skills: z.array(z.string().trim().min(1).max(60)).max(12).optional().default([]),
  logoUrl: safeUrlSchema.optional().default(''),
  companyWebsite: safeUrlSchema.optional().default(''),
  verificationUrl: safeUrlSchema.optional().default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const experienceSchema = experienceBaseSchema
  .superRefine((data, ctx) => {
    if (data.employmentType === 'Other' && !data.customEmploymentType.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customEmploymentType'],
        message: 'Please enter a custom employment type when "Other" is selected.',
      });
    }
  })
  .transform((data) => ({
    ...data,
    customEmploymentType: data.employmentType === 'Other' ? data.customEmploymentType.trim() : '',
    endDate: data.isCurrent ? '' : data.endDate,
  }));

const yearStringSchema = z
  .string()
  .trim()
  .max(4)
  .refine((v) => !v || /^(19|20|21)\d{2}$/.test(v), {
    message: 'Enter a valid 4-digit year (e.g. 2026)',
  })
  .optional()
  .default('');

const monthStringSchema = z
  .string()
  .trim()
  .max(2)
  .refine((v) => !v || /^(0[1-9]|1[0-2])$/.test(v), {
    message: 'Select a valid month (01–12)',
  })
  .optional()
  .default('');

export const educationDocumentSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1, 'Document title is required').max(160),
  url: safeUrlSchema.refine((v) => v.trim().length > 0, {
    message: 'Document URL is required',
  }),
  mimeType: z.string().trim().max(120).optional().default(''),
  issueDate: z.string().trim().max(40).optional().default(''),
  verificationUrl: safeUrlSchema.optional().default(''),
  isPublic: z.boolean().default(false),
});

export const educationBaseSchema = z.object({
  institutionName: z.string().trim().min(1, 'Institution name is required').max(200),
  institutionType: z.string().trim().max(80).optional().default(''),
  institutionLogo: safeUrlSchema.optional().default(''),
  institutionWebsite: safeUrlSchema.optional().default(''),
  department: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  country: z.string().trim().max(80).optional().default(''),
  location: z.string().trim().max(200).optional().default(''),
  educationLevel: z.enum([
    'Primary Education',
    'Secondary Education',
    'Higher Secondary Education',
    'Diploma',
    'Undergraduate',
    'Postgraduate',
    'Doctorate / PhD',
    'Professional Certification',
    'Other',
  ]),
  customEducationLevel: z.string().trim().max(80).optional().default(''),
  degree: z.string().trim().min(1, 'Degree or qualification name is required').max(200),
  qualificationTitle: z.string().trim().max(180).optional().default(''),
  fieldOfStudy: z.string().trim().max(160).optional().default(''),
  specialization: z.string().trim().max(160).optional().default(''),
  courseDuration: z.string().trim().max(60).optional().default(''),
  startMonth: monthStringSchema,
  startYear: yearStringSchema,
  endMonth: monthStringSchema,
  endYear: yearStringSchema,
  expectedGraduationMonth: monthStringSchema,
  expectedGraduationYear: yearStringSchema,
  isCurrentlyStudying: z.boolean().default(false),
  educationStatus: z
    .enum([
      'Currently Studying',
      'Graduated',
      'Completed',
      'Discontinued',
      'On Hold',
      'Other',
    ])
    .default('Completed'),
  customStatus: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(3000).optional().default(''),
  coursework: z.array(z.string().trim().min(1).max(120)).max(24).optional().default([]),
  subjects: z.array(z.string().trim().min(1).max(120)).max(24).optional().default([]),
  achievements: z.array(z.string().trim().min(1).max(240)).max(15).optional().default([]),
  awards: z.array(z.string().trim().min(1).max(200)).max(15).optional().default([]),
  activities: z.array(z.string().trim().min(1).max(200)).max(15).optional().default([]),
  projects: z.array(z.string().trim().min(1).max(240)).max(15).optional().default([]),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  highlights: z.array(z.string().trim().min(1).max(240)).max(12).optional().default([]),
  linkedCertificateIds: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  documents: z.array(educationDocumentSchema).max(12).optional().default([]),
  seoTitle: z.string().trim().max(160).optional().default(''),
  seoDescription: z.string().trim().max(300).optional().default(''),
  sortOrder: z.number().int().min(0).max(9999).default(10),
  status: contentStatusSchema.default('published'),
});

export const educationSchema = educationBaseSchema
  .superRefine((data, ctx) => {
    if (data.educationLevel === 'Other' && !data.customEducationLevel.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customEducationLevel'],
        message: 'Please enter a custom education level when "Other" is selected.',
      });
    }
    if (data.educationStatus === 'Other' && !data.customStatus.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customStatus'],
        message: 'Please enter a custom status when "Other" is selected.',
      });
    }
    const sy = data.startYear ? Number.parseInt(data.startYear, 10) : null;
    const ey = data.endYear ? Number.parseInt(data.endYear, 10) : null;
    if (!data.isCurrentlyStudying && data.educationStatus !== 'Currently Studying' && sy && ey && ey < sy) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endYear'],
        message: 'End year cannot be earlier than start year.',
      });
    }
  })
  .transform((data) => {
    const studying = data.isCurrentlyStudying || data.educationStatus === 'Currently Studying';
    return {
      ...data,
      isCurrentlyStudying: studying,
      educationStatus: studying ? 'Currently Studying' : data.educationStatus,
      customEducationLevel: data.educationLevel === 'Other' ? data.customEducationLevel.trim() : '',
      customStatus: !studying && data.educationStatus === 'Other' ? data.customStatus.trim() : '',
      endMonth: studying ? '' : data.endMonth,
      endYear: studying ? '' : data.endYear,
      expectedGraduationMonth: studying ? data.expectedGraduationMonth : '',
      expectedGraduationYear: studying ? data.expectedGraduationYear : '',
      location:
        data.location.trim() ||
        [data.city, data.state, data.country].map((s) => s.trim()).filter(Boolean).join(', '),
    };
  });

export const educationAnalyticsEventSchema = z.object({
  eventType: z.enum([
    'page_view',
    'entry_view',
    'certificate_click',
    'website_click',
    'expand_toggle',
  ]),
  entryId: z.string().trim().max(128).optional().default(''),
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
  category: z.string().trim().max(80).optional().default('General'),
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

export const serviceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: slugSchema,
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(3000),
  deliverables: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
  technologies: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  imageUrl: safeUrlSchema.default(''),
  iconName: z.string().trim().max(40).default('code'),
  startingPrice: z.string().trim().max(80).default(''),
  deliveryTime: z.string().trim().max(80).default(''),
  availability: z.enum(['available', 'limited', 'waitlist', 'unavailable']).default('available'),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const speakingTopicSchema = z.object({
  title: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(2000),
  formats: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  audienceLevel: z.string().trim().max(80).default('All levels'),
  duration: z.string().trim().max(60).default('30–45 min'),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const speakingEventSchema = z.object({
  title: z.string().trim().min(1).max(180),
  organizer: z.string().trim().min(1).max(160),
  eventDate: z.string().trim().max(60).default(''),
  location: z.string().trim().max(120).default(''),
  format: z.string().trim().max(80).default('Talk'),
  audienceInfo: z.string().trim().max(160).default(''),
  topic: z.string().trim().max(160).default(''),
  summary: z.string().trim().max(2500).default(''),
  eventStatus: z.enum(['upcoming', 'completed', 'cancelled']).default('upcoming'),
  imageUrls: z.array(safeUrlSchema).max(6).default([]),
  videoUrl: safeUrlSchema.default(''),
  eventUrl: safeUrlSchema.default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('draft'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const pricingPackageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  tier: z.enum(['basic', 'professional', 'premium', 'enterprise']).default('basic'),
  price: z.string().trim().max(60).default(''),
  currency: z.string().trim().max(12).default('INR'),
  billingNote: z.string().trim().max(80).default('per project'),
  description: z.string().trim().min(1).max(1000),
  features: z.array(z.string().trim().min(1).max(200)).max(15).default([]),
  deliveryTimeline: z.string().trim().max(80).default(''),
  revisions: z.string().trim().max(60).default(''),
  isFeatured: z.boolean().default(false),
  isCustomQuote: z.boolean().default(false),
  ctaLabel: z.string().trim().max(60).default('Enquire Now'),
  status: contentStatusSchema.default('published'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const clientSchema = z.object({
  name: z.string().trim().min(1).max(160),
  logoUrl: safeUrlSchema.default(''),
  industry: z.string().trim().max(100).default(''),
  description: z.string().trim().min(1).max(2000),
  projectRef: z.string().trim().max(160).default(''),
  websiteUrl: safeUrlSchema.default(''),
  testimonialQuote: z.string().trim().max(1500).default(''),
  contactName: z.string().trim().max(120).default(''),
  contactDesignation: z.string().trim().max(120).default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('draft'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const testimonialSchema = z.object({
  clientId: z.string().trim().max(128).default(''),
  authorName: z.string().trim().min(1).max(120),
  authorDesignation: z.string().trim().max(120).default(''),
  organization: z.string().trim().max(160).default(''),
  quote: z.string().trim().min(1).max(1500),
  avatarUrl: safeUrlSchema.default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('draft'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const codingProfileSchema = z.object({
  platform: z.string().trim().min(1).max(80),
  username: z.string().trim().min(1).max(100),
  profileUrl: safeUrlSchema.refine((v) => v.trim().length > 0, { message: 'Profile URL is required' }),
  logoUrl: safeUrlSchema.default(''),
  description: z.string().trim().max(600).default(''),
  statsSummary: z.string().trim().max(240).default(''),
  contributionsLabel: z.string().trim().max(120).default(''),
  lastUpdatedLabel: z.string().trim().max(60).default(''),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('draft'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const startupSchema = z.object({
  name: z.string().trim().min(1).max(160),
  slug: slugSchema,
  logoUrl: safeUrlSchema.default(''),
  description: z.string().trim().min(1).max(3000),
  industry: z.string().trim().max(100).default(''),
  roleInfo: z.string().trim().max(160).default(''),
  productInfo: z.string().trim().max(2000).default(''),
  stage: z.enum(['idea', 'research', 'development', 'beta', 'launched', 'paused']).default('idea'),
  launchDate: z.string().trim().max(40).default(''),
  websiteUrl: safeUrlSchema.default(''),
  technologies: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  screenshotUrls: z.array(safeUrlSchema).max(6).default([]),
  socialLinks: socialLinksSchema,
  updates: z.array(z.string().trim().min(1).max(400)).max(10).default([]),
  isFeatured: z.boolean().default(false),
  status: contentStatusSchema.default('draft'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const teamMemberSchema = z.object({
  name: z.string().trim().min(1).max(140),
  designation: z.string().trim().min(1).max(140),
  groupName: z.string().trim().max(100).default('Collaborators'),
  avatarUrl: safeUrlSchema.default(''),
  bio: z.string().trim().max(1200).default(''),
  skills: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  organization: z.string().trim().max(160).default(''),
  socialLinks: socialLinksSchema,
  isActive: z.boolean().default(true),
  status: contentStatusSchema.default('draft'),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const pageSettingSchema = z.object({
  slug: z.string().trim().min(1).max(120).regex(/^\/[a-z0-9/-]*$/, 'Page slug must start with /'),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(''),
  bannerUrl: safeUrlSchema.default(''),
  seoTitle: z.string().trim().max(160).default(''),
  seoDescription: z.string().trim().max(320).default(''),
  ogImageUrl: safeUrlSchema.default(''),
  canonicalUrl: safeUrlSchema.optional().default(''),
  robotsIndex: z.boolean().optional().default(true),
  robotsFollow: z.boolean().optional().default(true),
  editorialKeywords: z.array(z.string().trim().min(1).max(60)).max(12).optional().default([]),
  schemaType: z
    .enum(['WebPage', 'ProfilePage', 'AboutPage', 'CollectionPage', 'ContactPage'])
    .optional()
    .default('WebPage'),
  featuredSections: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  enabled: z.boolean().default(true),
  isSystemProtected: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const navigationSettingSchema = z.object({
  label: z.string().trim().min(1).max(60),
  href: z.string().trim().min(1).max(120).regex(/^\/[a-z0-9/-]*$/, 'Route must start with /'),
  group: z.enum(['primary', 'dropdown_work', 'dropdown_credentials', 'footer']).default('primary'),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const websiteSettingsSchema = z.object({
  siteTitle: z.string().trim().min(1).max(120),
  siteSubtitle: z.string().trim().max(200).default(''),
  metaDescription: z.string().trim().min(1).max(320),
  ogImageUrl: safeUrlSchema.default(''),
  siteLogoUrl: safeUrlSchema.optional().default(''),
  canonicalUrl: safeUrlSchema.default(''),
  contactEmail: z.string().trim().max(200).default(''),
  googleSiteVerification: z
    .string()
    .trim()
    .max(160)
    .optional()
    .default('')
    .refine((v) => !v || /^[a-zA-Z0-9_-]{8,160}$/.test(v), {
      message: 'Verification token may only contain letters, numbers, underscores, and hyphens.',
    }),
  googleSiteVerificationFile: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default('')
    .refine((v) => !v || /^google[a-zA-Z0-9_-]{6,80}\.html$/.test(v), {
      message: 'Verification filename must match google<token>.html',
    }),
  defaultRobotsIndex: z.boolean().optional().default(true),
  defaultRobotsFollow: z.boolean().optional().default(true),
  speakerIntro: z.string().trim().max(2000).optional().default(''),
  speakerPhotoUrl: safeUrlSchema.optional().default(''),
  showBlog: z.boolean().default(true),
  showCertifications: z.boolean().default(true),
  showCommunity: z.boolean().default(true),
  footerNote: z.string().trim().max(240).default(''),
});

export const identityProfileLinkSchema = z.object({
  platform: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(100),
  url: safeUrlSchema.refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Profile link must be a valid https:// or http:// URL.' },
  ),
  description: z.string().trim().max(240).optional().default(''),
  isVerified: z.boolean().default(false),
  isPrimary: z.boolean().default(false),
  includeInSameAs: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(10),
});

export const programContributionSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(600),
  url: safeUrlSchema.optional().default(''),
  dateLabel: z.string().trim().max(60).optional().default(''),
});

export const programShowcaseSchema = z.object({
  key: z.enum(['googleProductExpert', 'microsoftStudentAmbassador']),
  slug: z.string().trim().regex(/^\/[a-z0-9-]+$/),
  programName: z.string().trim().min(1).max(120),
  designation: z.string().trim().min(1).max(140),
  headline: z.string().trim().min(1).max(200),
  summary: z.string().trim().min(1).max(2500),
  nonEmploymentNote: z.string().trim().min(1).max(400),
  expertiseAreas: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  highlights: z.array(z.string().trim().min(1).max(240)).max(15).default([]),
  contributions: z.array(programContributionSchema).max(20).default([]),
  badgeImageUrl: safeUrlSchema.default(''),
  profileUrl: safeUrlSchema.default(''),
  profileLinkLabel: z.string().trim().max(100).default('View Official Profile'),
  verifiedLabel: z.string().trim().max(120).default('Community Programme Participant'),
  seoTitle: z.string().trim().max(160).default(''),
  seoDescription: z.string().trim().max(320).default(''),
});

export const redirectRuleSchema = z.object({
  fromPath: z
    .string()
    .trim()
    .min(2)
    .max(200)
    .regex(/^\/[a-zA-Z0-9/_-]+$/, 'Source path must start with /'),
  toPath: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => {
        if (!val) return true;
        if (val.startsWith('/') && !val.startsWith('//')) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'Target must be a safe relative path / or https:// URL.' },
    ),
  statusCode: z.union([z.literal(301), z.literal(302), z.literal(410)]).default(301),
  reason: z.string().trim().max(200).optional().default(''),
  enabled: z.boolean().default(true),
});

const IPV4_RE = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\/(?:[0-9]|[1-2]\d|3[0-2]))?$/;
const IPV6_RE = /^(?:[0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}(?:\/(?:[0-9]|[1-9]\d|1[01]\d|12[0-8]))?$/;

export function isValidIpOrCidr(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return false;
  return IPV4_RE.test(trimmed) || IPV6_RE.test(trimmed);
}

const isoDatetimeOptionalSchema = z
  .string()
  .trim()
  .max(64)
  .refine(
    (val) => {
      if (!val) return true;
      return !Number.isNaN(new Date(val).getTime());
    },
    { message: 'Please enter a valid date and time.' },
  );

export const maintenanceConfigSchema = z
  .object({
    enabled: z.boolean().default(false),
    pageTitle: z.string().trim().min(1).max(120).default('Maintenance — Aryal Sahil'),
    heading: z.string().trim().min(1).max(120).default("We'll Be Back Soon"),
    message: z.string().trim().min(1).max(600).default('This portfolio is undergoing scheduled maintenance and upgrades.'),
    description: z.string().trim().max(1500).default(''),
    announcement: z.string().trim().max(300).default(''),
    reason: z.string().trim().max(200).default('Scheduled maintenance'),
    logoUrl: safeUrlSchema.default(''),
    backgroundImageUrl: safeUrlSchema.default(''),
    illustrationStyle: z.enum(['gear', 'clock', 'rocket', 'minimal', 'custom']).default('gear'),
    illustrationUrl: safeUrlSchema.default(''),
    contactEmail: z.string().trim().max(200).default(''),
    contactNote: z.string().trim().max(240).default(''),
    scheduleEnabled: z.boolean().default(false),
    scheduledStartAt: isoDatetimeOptionalSchema.default(''),
    scheduledEndAt: isoDatetimeOptionalSchema.default(''),
    autoActivate: z.boolean().default(true),
    autoDeactivate: z.boolean().default(true),
    showCountdown: z.boolean().default(true),
    allowAdminAccess: z.boolean().default(true),
    allowedIps: z
      .array(
        z
          .string()
          .trim()
          .refine(isValidIpOrCidr, { message: 'Each allowlist entry must be a valid IPv4, IPv6, or CIDR address.' }),
      )
      .max(50)
      .default([]),
  })
  .refine(
    (data) => {
      if (data.scheduledStartAt && data.scheduledEndAt) {
        return new Date(data.scheduledEndAt).getTime() > new Date(data.scheduledStartAt).getTime();
      }
      return true;
    },
    { message: 'Expected reopening time must be after the scheduled start time.', path: ['scheduledEndAt'] },
  );

export const mediaCategorySchema = z.enum([
  'profile',
  'project',
  'certificate',
  'blog',
  'service',
  'speaker',
  'client',
  'startup',
  'team',
  'logo',
  'icon',
  'banner',
  'document',
  'general',
]);

export const mediaMetadataUpdateSchema = z.object({
  originalName: z.string().trim().min(1).max(200).optional(),
  category: mediaCategorySchema.optional(),
  altText: z.string().trim().max(240).optional(),
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(600).optional(),
  aspectRatio: z.string().trim().max(32).optional(),
  objectPosition: z.string().trim().max(64).optional(),
});

export const socialPlatformSchema = z.enum([
  'linkedin',
  'github',
  'instagram',
  'x',
  'facebook',
  'youtube',
  'discord',
  'telegram',
  'whatsapp',
  'medium',
  'devto',
  'hashnode',
  'stackoverflow',
  'leetcode',
  'codeforces',
  'hackerrank',
  'kaggle',
  'google_developer',
  'microsoft_learn',
  'website',
  'email',
  'custom',
]);

export const socialLinkItemSchema = z.object({
  platform: socialPlatformSchema,
  customPlatformName: z.string().trim().max(80).optional().default(''),
  label: z.string().trim().min(1, 'Display label is required').max(80),
  url: z
    .string()
    .trim()
    .min(1, 'URL or email link is required')
    .max(600)
    .refine(
      (val) => {
        if (val.startsWith('mailto:')) {
          return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
        }
        if (val.startsWith('https://wa.me/') || val.startsWith('https://t.me/')) {
          return true;
        }
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'Enter a valid https://, http://, or mailto: URL.' },
    ),
  icon: z
    .enum([
      'linkedin',
      'github',
      'instagram',
      'x',
      'facebook',
      'youtube',
      'discord',
      'telegram',
      'whatsapp',
      'medium',
      'devto',
      'hashnode',
      'stackoverflow',
      'leetcode',
      'codeforces',
      'hackerrank',
      'kaggle',
      'google_developer',
      'microsoft_learn',
      'website',
      'email',
      'custom',
      'globe',
      'mail',
      'link',
      'code',
      'award',
      'message',
    ])
    .default('globe'),
  ariaLabel: z.string().trim().max(120).optional().default(''),
  openInNewTab: z.boolean().default(true),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(10),
  showInHeader: z.boolean().default(false),
  showInHero: z.boolean().default(true),
  showInAbout: z.boolean().default(true),
  showInContact: z.boolean().default(true),
  showInFooter: z.boolean().default(true),
});

export const brandingSettingsSchema = z.object({
  brandName: z.string().trim().min(1, 'Brand name is required').max(80),
  siteTitle: z.string().trim().min(1, 'Site title is required').max(140),
  brandDescription: z.string().trim().max(500).default(''),
  logoUrl: safeUrlSchema.default(''),
  altLogoUrl: safeUrlSchema.default(''),
  lightLogoUrl: safeUrlSchema.default(''),
  darkLogoUrl: safeUrlSchema.default(''),
  mobileLogoUrl: safeUrlSchema.default(''),
  faviconUrl: safeUrlSchema.default(''),
  appIconUrl: safeUrlSchema.default(''),
  logoWidth: z.number().int().min(16).max(320).default(36),
  logoHeight: z.number().int().min(16).max(160).default(36),
  heroImageUrl: safeUrlSchema.default(''),
  heroImagePosition: z.string().trim().max(64).default('center center'),
  bannerImageUrl: safeUrlSchema.default(''),
  backgroundImageUrl: safeUrlSchema.default(''),
  aboutImageUrl: safeUrlSchema.default(''),
  aboutImagePosition: z.string().trim().max(64).default('center center'),
  signatureImageUrl: safeUrlSchema.default(''),
});

export const ALLOWED_IMAGE_MIME_LIST = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
] as const;

export const ALLOWED_DOCUMENT_MIME_LIST = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
] as const;

export const uploadSettingsSchema = z.object({
  maxImageSizeMb: z.number().min(1).max(20).default(5),
  maxDocumentSizeMb: z.number().min(1).max(25).default(10),
  allowSvg: z.boolean().default(true),
  allowDocuments: z.boolean().default(true),
  allowedImageTypes: z.array(z.string().trim().min(1)).min(1).max(10).default([...ALLOWED_IMAGE_MIME_LIST]),
  allowedDocumentTypes: z.array(z.string().trim().min(1)).max(12).default([...ALLOWED_DOCUMENT_MIME_LIST]),
});


