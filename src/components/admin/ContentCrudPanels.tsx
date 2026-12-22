import { useEffect, useState, useMemo, useCallback, type FormEvent } from 'react';
import { Plus, Search, Pencil, Trash2, Star, Eye, EyeOff, Archive, ExternalLink, Copy, Check, ArrowUp, ArrowDown } from 'lucide-react';
import {
  fetchAdminCollection,
  createContentDoc,
  updateContentDoc,
  updateContentStatus,
  deleteContentDoc,
  createPreviewLink,
  reorderContentDocs,
} from '../../lib/dataService.ts';
import { subscribePortfolioSync } from '../../lib/liveSync.ts';
import {
  experienceSchema,
  projectSchema,
  certificationSchema,
  skillSchema,
  communityActivitySchema,
  blogPostSchema,
  blogCategorySchema,
  serviceSchema,
  speakingTopicSchema,
  speakingEventSchema,
  pricingPackageSchema,
  clientSchema,
  testimonialSchema,
  codingProfileSchema,
  startupSchema,
  teamMemberSchema,
  EMPLOYMENT_TYPE_OPTIONS,
  WORKPLACE_TYPE_OPTIONS,
  getDisplayEmploymentType,
  toSlug,
} from '../../shared/validation.ts';
import type { ContentStatus, MediaCategory } from '../../shared/types.ts';
import { MarkdownText } from '../public/MarkdownText.tsx';
import { AdminModal, Field, inputClass, PaginationBar, StatusText } from './AdminFormPrimitives.tsx';
import { SmartMediaField } from './SmartMediaField.tsx';

export type CrudModuleKey =
  | 'experiences'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'communityActivities'
  | 'blogPosts'
  | 'blogCategories'
  | 'services'
  | 'speakingTopics'
  | 'speakingEvents'
  | 'pricingPackages'
  | 'clients'
  | 'testimonials'
  | 'codingProfiles'
  | 'startups'
  | 'teamMembers';

interface FieldSpec {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'number' | 'lines' | 'csv';
  options?: string[];
  optionLabels?: Record<string, string>;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  visibleWhen?: (values: Record<string, unknown>) => boolean;
  disabledWhen?: (values: Record<string, unknown>) => boolean;
}

interface ModuleConfig {
  collection: CrudModuleKey;
  title: string;
  singular: string;
  subtitle: string;
  hasStatus: boolean;
  hasFeatured: boolean;
  primaryField: string;
  secondaryField: string;
  defaults: Record<string, unknown>;
  fields: FieldSpec[];
  validate: (raw: Record<string, unknown>) => { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
}

function splitLines(v: unknown, max: number): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean).slice(0, max);
  return String(v || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, max);
}

function splitCsv(v: unknown, max: number): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean).slice(0, max);
  return String(v || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, max);
}

function buildSocialLinks(raw: Record<string, unknown>) {
  return {
    github: String(raw.socialGithub || '').trim(),
    linkedin: String(raw.socialLinkedin || '').trim(),
    x: String(raw.socialX || '').trim(),
    website: String(raw.socialWebsite || '').trim(),
    email: String(raw.socialEmail || '').trim(),
  };
}

export const CRUD_MODULES: Record<CrudModuleKey, ModuleConfig> = {
  experiences: {
    collection: 'experiences',
    title: 'Experience Management',
    singular: 'Experience',
    subtitle: 'Manage roles, employment types, workplace settings, and community involvement.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'organization',
    defaults: {
      title: '',
      organization: '',
      logoUrl: '',
      employmentType: '',
      customEmploymentType: '',
      workplaceType: '',
      location: '',
      startDate: '',
      endDate: '',
      isCurrent: false,
      description: '',
      responsibilities: '',
      skills: '',
      companyWebsite: '',
      sortOrder: 10,
      status: 'published',
      roleType: 'community',
      highlights: '',
      verificationUrl: '',
      isFeatured: false,
    },
    fields: [
      { name: 'title', label: 'Job / Position Title', type: 'text', required: true, placeholder: 'e.g. Software Developer Intern' },
      { name: 'organization', label: 'Company / Organization Name', type: 'text', required: true, placeholder: 'e.g. Acme Labs' },
      { name: 'logoUrl', label: 'Company Logo (Upload or URL)', type: 'text', hint: 'Optional company or organization logo.' },
      {
        name: 'employmentType',
        label: 'Employment Type',
        type: 'select',
        options: ['', ...EMPLOYMENT_TYPE_OPTIONS],
        optionLabels: { '': '— Not specified —' },
        hint: 'Leave unspecified if unknown for legacy records. Choose "Other" to enter a custom type.',
      },
      {
        name: 'customEmploymentType',
        label: 'Custom Employment Type',
        type: 'text',
        required: true,
        placeholder: 'e.g. Visiting Fellow, Research Scholar',
        hint: 'Required when Employment Type is set to Other.',
        visibleWhen: (values) => values.employmentType === 'Other',
      },
      {
        name: 'workplaceType',
        label: 'Workplace Location Type',
        type: 'select',
        options: ['', ...WORKPLACE_TYPE_OPTIONS],
        optionLabels: { '': '— Not specified —' },
        hint: 'Keep separate from physical location (e.g. Remote does not automatically imply Worldwide).',
      },
      {
        name: 'location',
        label: 'Physical Location',
        type: 'text',
        placeholder: 'e.g. Guwahati, Assam, India · Bengaluru, India · Worldwide',
        hint: 'Optional city, state, country, or custom location.',
      },
      { name: 'startDate', label: 'Start Date', type: 'text', placeholder: 'e.g. January 2027' },
      {
        name: 'endDate',
        label: 'End Date',
        type: 'text',
        placeholder: 'e.g. June 2027',
        hint: 'Leave blank while "Currently Working Here" is enabled.',
        disabledWhen: (values) => Boolean(values.isCurrent),
      },
      { name: 'isCurrent', label: 'Currently Working Here', type: 'checkbox' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'responsibilities', label: 'Responsibilities (one per line, max 10)', type: 'lines' },
      { name: 'skills', label: 'Skills (comma separated, max 12)', type: 'csv', placeholder: 'React, TypeScript, Node.js' },
      { name: 'companyWebsite', label: 'Company Website', type: 'text', placeholder: 'https://company.com' },
      { name: 'sortOrder', label: 'Display Order', type: 'number' },
      { name: 'status', label: 'Publication Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'roleType', label: 'Role Category (legacy grouping)', type: 'select', options: ['ambassador', 'community', 'volunteer', 'education', 'engineering'] },
      { name: 'highlights', label: 'Highlights (one per line, max 8)', type: 'lines' },
      { name: 'verificationUrl', label: 'Verification URL (optional)', type: 'text', placeholder: 'https://...' },
      { name: 'isFeatured', label: 'Feature on homepage', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = experienceSchema.safeParse({
        ...raw,
        highlights: splitLines(raw.highlights, 8),
        responsibilities: splitLines(raw.responsibilities, 10),
        skills: splitCsv(raw.skills, 12),
        sortOrder: Number(raw.sortOrder ?? 10),
        isCurrent: Boolean(raw.isCurrent),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  projects: {
    collection: 'projects',
    title: 'Project Management',
    singular: 'Project',
    subtitle: 'Create, edit, publish, feature, and manage software projects and screenshots.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'category',
    defaults: { title: '', slug: '', summary: '', description: '', category: 'Full-Stack Web', techStack: '', coverImageUrl: '', galleryUrls: '', githubUrl: '', liveUrl: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Project Title', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text', hint: 'Auto-generated from title if left blank.' },
      { name: 'category', label: 'Category', type: 'text', required: true },
      { name: 'summary', label: 'Short Summary', type: 'textarea', required: true },
      { name: 'description', label: 'Full Description (Markdown: headings, code blocks, links, quotes, images)', type: 'textarea', required: true },
      { name: 'techStack', label: 'Tech Stack (comma separated, max 12)', type: 'csv' },
      { name: 'coverImageUrl', label: 'Cover Image URL', type: 'text' },
      { name: 'galleryUrls', label: 'Gallery Screenshot URLs (one per line, max 6)', type: 'lines' },
      { name: 'githubUrl', label: 'GitHub Repository URL', type: 'text' },
      { name: 'liveUrl', label: 'Live Demo URL', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Feature on homepage', type: 'checkbox' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.title || ''));
      const p = projectSchema.safeParse({
        ...raw,
        slug,
        techStack: splitCsv(raw.techStack, 12),
        galleryUrls: splitLines(raw.galleryUrls, 6),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  certifications: {
    collection: 'certifications',
    title: 'Certificates Management',
    singular: 'Certificate',
    subtitle: 'Manage verified credentials, categories, issuing organizations, and image/PDF certificates.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'issuer',
    defaults: { title: '', issuer: '', category: 'General', issueDate: '', credentialId: '', credentialUrl: '', mediaUrl: '', mediaType: 'image', isFeatured: false, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Certificate Title', type: 'text', required: true },
      { name: 'issuer', label: 'Issuing Organization', type: 'text', required: true },
      { name: 'category', label: 'Category (e.g., Cloud, Web, AI)', type: 'text' },
      { name: 'issueDate', label: 'Issue Date (e.g., May 2026)', type: 'text', required: true },
      { name: 'credentialId', label: 'Credential ID', type: 'text' },
      { name: 'credentialUrl', label: 'Verification URL', type: 'text' },
      { name: 'mediaUrl', label: 'Certificate Image or PDF URL', type: 'text' },
      { name: 'mediaType', label: 'Media Type', type: 'select', options: ['image', 'pdf'] },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = certificationSchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  skills: {
    collection: 'skills',
    title: 'Skills Management',
    singular: 'Skill',
    subtitle: 'Organize technical skills across languages, frontend, backend, databases, cloud, and tools.',
    hasStatus: true,
    hasFeatured: false,
    primaryField: 'name',
    secondaryField: 'category',
    defaults: { name: '', category: 'languages', proficiency: 'proficient', description: '', status: 'published', sortOrder: 10 },
    fields: [
      { name: 'name', label: 'Skill Name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['languages', 'frontend', 'backend', 'databases', 'cloud', 'tools'] },
      { name: 'proficiency', label: 'Level', type: 'select', options: ['core', 'proficient', 'familiar'] },
      { name: 'description', label: 'Short Note', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
    ],
    validate: (raw) => {
      const p = skillSchema.safeParse({ ...raw, sortOrder: Number(raw.sortOrder ?? 10) });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  communityActivities: {
    collection: 'communityActivities',
    title: 'Community Activities',
    singular: 'Activity',
    subtitle: 'Manage ambassador activities, workshops, events, and volunteering records.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'program',
    defaults: { title: '', program: '', role: '', activityDate: '', location: '', summary: '', impactNote: '', coverImageUrl: '', externalUrl: '', isFeatured: false, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Activity Title', type: 'text', required: true },
      { name: 'program', label: 'Programme / Organization', type: 'text', required: true },
      { name: 'role', label: 'Your Role', type: 'text' },
      { name: 'activityDate', label: 'Date / Period', type: 'text' },
      { name: 'location', label: 'Location', type: 'text' },
      { name: 'summary', label: 'Summary', type: 'textarea', required: true },
      { name: 'impactNote', label: 'Impact Note', type: 'text' },
      { name: 'coverImageUrl', label: 'Cover Image URL', type: 'text' },
      { name: 'externalUrl', label: 'External Link', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = communityActivitySchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  blogPosts: {
    collection: 'blogPosts',
    title: 'Blog Management',
    singular: 'Article',
    subtitle: 'Draft, publish, tag, and optimize technical articles with SEO metadata.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'categoryName',
    defaults: { title: '', slug: '', excerpt: '', content: '', categoryId: '', categoryName: 'Engineering', tags: '', coverImageUrl: '', readTimeMinutes: 4, seoTitle: '', seoDescription: '', isFeatured: false, status: 'draft', publishedAt: new Date().toISOString().slice(0, 10) },
    fields: [
      { name: 'title', label: 'Article Title', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text' },
      { name: 'categoryName', label: 'Category Name', type: 'text', required: true },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', required: true },
      { name: 'content', label: 'Article Content (Markdown: headings, code blocks, links, quotes, images)', type: 'textarea', required: true },
      { name: 'tags', label: 'Tags (comma separated, max 8)', type: 'csv' },
      { name: 'coverImageUrl', label: 'Cover Image URL', type: 'text' },
      { name: 'readTimeMinutes', label: 'Read Time (minutes)', type: 'number' },
      { name: 'publishedAt', label: 'Publication Date (YYYY-MM-DD)', type: 'text' },
      { name: 'seoTitle', label: 'SEO Title (optional)', type: 'text' },
      { name: 'seoDescription', label: 'SEO Description (optional)', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'isFeatured', label: 'Featured article', type: 'checkbox' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.title || ''));
      const p = blogPostSchema.safeParse({
        ...raw,
        slug,
        tags: splitCsv(raw.tags, 8),
        readTimeMinutes: Number(raw.readTimeMinutes ?? 4),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  blogCategories: {
    collection: 'blogCategories',
    title: 'Blog Categories',
    singular: 'Category',
    subtitle: 'Manage topic categories used across the technical blog.',
    hasStatus: false,
    hasFeatured: false,
    primaryField: 'name',
    secondaryField: 'slug',
    defaults: { name: '', slug: '', description: '' },
    fields: [
      { name: 'name', label: 'Category Name', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text' },
      { name: 'description', label: 'Description', type: 'text' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.name || ''));
      const p = blogCategorySchema.safeParse({ ...raw, slug });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  services: {
    collection: 'services',
    title: 'Services Management',
    singular: 'Service',
    subtitle: 'Manage service offerings, deliverables, technologies, availability, and optional starting prices.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'category',
    defaults: { title: '', slug: '', category: 'Web Development', description: '', deliverables: '', technologies: '', imageUrl: '', iconName: 'code', startingPrice: '', deliveryTime: '', availability: 'available', isFeatured: false, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Service Title', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text', hint: 'Auto-generated from title if left blank.' },
      { name: 'category', label: 'Category', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'deliverables', label: 'Deliverables (one per line, max 12)', type: 'lines' },
      { name: 'technologies', label: 'Technologies (comma separated, max 15)', type: 'csv' },
      { name: 'imageUrl', label: 'Service Image URL (optional)', type: 'text' },
      { name: 'iconName', label: 'Icon Style', type: 'select', options: ['code', 'layers', 'globe', 'layout', 'users', 'cpu'] },
      { name: 'startingPrice', label: 'Starting Price (optional, blank = quote on request)', type: 'text' },
      { name: 'deliveryTime', label: 'Estimated Delivery Time', type: 'text' },
      { name: 'availability', label: 'Availability', type: 'select', options: ['available', 'limited', 'waitlist', 'unavailable'] },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured service', type: 'checkbox' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.title || ''));
      const p = serviceSchema.safeParse({
        ...raw,
        slug,
        deliverables: splitLines(raw.deliverables, 12),
        technologies: splitCsv(raw.technologies, 15),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  speakingTopics: {
    collection: 'speakingTopics',
    title: 'Speaking Topics',
    singular: 'Topic',
    subtitle: 'Manage talks, workshops, and session topics displayed on /speaking.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'category',
    defaults: { title: '', category: 'Web Development', description: '', formats: 'Talk, Workshop', audienceLevel: 'All levels', duration: '30–45 min', isFeatured: false, status: 'published', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Topic Title', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'formats', label: 'Formats (comma separated, e.g., Talk, Workshop)', type: 'csv' },
      { name: 'audienceLevel', label: 'Audience Level', type: 'text' },
      { name: 'duration', label: 'Typical Duration', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured topic', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = speakingTopicSchema.safeParse({
        ...raw,
        formats: splitCsv(raw.formats, 8),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  speakingEvents: {
    collection: 'speakingEvents',
    title: 'Speaking Events',
    singular: 'Event',
    subtitle: 'Add only real upcoming or completed speaking engagements. Upcoming and completed sessions are displayed separately.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'title',
    secondaryField: 'organizer',
    defaults: { title: '', organizer: '', eventDate: '', location: '', format: 'Talk', audienceInfo: '', topic: '', summary: '', eventStatus: 'upcoming', imageUrls: '', videoUrl: '', eventUrl: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'title', label: 'Event Title', type: 'text', required: true },
      { name: 'organizer', label: 'Organizer / Community', type: 'text', required: true },
      { name: 'eventStatus', label: 'Event State', type: 'select', options: ['upcoming', 'completed', 'cancelled'] },
      { name: 'eventDate', label: 'Event Date', type: 'text' },
      { name: 'location', label: 'Location / Online', type: 'text' },
      { name: 'format', label: 'Session Format', type: 'text' },
      { name: 'topic', label: 'Talk Topic', type: 'text' },
      { name: 'audienceInfo', label: 'Audience Info (optional)', type: 'text' },
      { name: 'summary', label: 'Summary', type: 'textarea' },
      { name: 'imageUrls', label: 'Event Photo URLs (one per line, max 6)', type: 'lines' },
      { name: 'videoUrl', label: 'Recording Video URL (optional)', type: 'text' },
      { name: 'eventUrl', label: 'Event Page URL (optional)', type: 'text' },
      { name: 'status', label: 'Publish Status', type: 'select', options: ['draft', 'published', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured event', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = speakingEventSchema.safeParse({
        ...raw,
        imageUrls: splitLines(raw.imageUrls, 6),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  pricingPackages: {
    collection: 'pricingPackages',
    title: 'Pricing Packages',
    singular: 'Package',
    subtitle: 'Configure transparent packages displayed on /pricing. Leave price blank to show "Quote on request".',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'name',
    secondaryField: 'tier',
    defaults: { name: '', tier: 'basic', price: '', currency: 'INR', billingNote: 'per project', description: '', features: '', deliveryTimeline: '', revisions: '', isFeatured: false, isCustomQuote: false, ctaLabel: 'Enquire Now', status: 'published', sortOrder: 10 },
    fields: [
      { name: 'name', label: 'Package Name', type: 'text', required: true },
      { name: 'tier', label: 'Tier', type: 'select', options: ['basic', 'professional', 'premium', 'enterprise'] },
      { name: 'price', label: 'Price (leave blank for Quote on request)', type: 'text' },
      { name: 'currency', label: 'Currency Code (e.g., INR, USD)', type: 'text' },
      { name: 'billingNote', label: 'Billing Note (e.g., per project)', type: 'text' },
      { name: 'description', label: 'Package Description', type: 'textarea', required: true },
      { name: 'features', label: 'Included Features (one per line, max 15)', type: 'lines' },
      { name: 'deliveryTimeline', label: 'Delivery Timeline', type: 'text' },
      { name: 'revisions', label: 'Revisions Included', type: 'text' },
      { name: 'ctaLabel', label: 'Button Label', type: 'text' },
      { name: 'isCustomQuote', label: 'Display as Enterprise / Custom Quotation banner', type: 'checkbox' },
      { name: 'isFeatured', label: 'Highlight as Recommended', type: 'checkbox' },
      { name: 'status', label: 'Status', type: 'select', options: ['published', 'draft', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
    ],
    validate: (raw) => {
      const p = pricingPackageSchema.safeParse({
        ...raw,
        features: splitLines(raw.features, 15),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
        isCustomQuote: Boolean(raw.isCustomQuote),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  clients: {
    collection: 'clients',
    title: 'Clients Management',
    singular: 'Client',
    subtitle: 'Add only verified client collaborations and partner organizations.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'name',
    secondaryField: 'industry',
    defaults: { name: '', logoUrl: '', industry: '', description: '', projectRef: '', websiteUrl: '', testimonialQuote: '', contactName: '', contactDesignation: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'name', label: 'Client / Organization Name', type: 'text', required: true },
      { name: 'industry', label: 'Industry', type: 'text' },
      { name: 'projectRef', label: 'Project Reference', type: 'text' },
      { name: 'logoUrl', label: 'Logo URL (optional)', type: 'text' },
      { name: 'description', label: 'Collaboration Description', type: 'textarea', required: true },
      { name: 'websiteUrl', label: 'Website URL (optional)', type: 'text' },
      { name: 'testimonialQuote', label: 'Inline Verified Quote (optional)', type: 'textarea' },
      { name: 'contactName', label: 'Quote Author Name (optional)', type: 'text' },
      { name: 'contactDesignation', label: 'Author Designation (optional)', type: 'text' },
      { name: 'status', label: 'Publish Status', type: 'select', options: ['draft', 'published', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured client', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = clientSchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  testimonials: {
    collection: 'testimonials',
    title: 'Testimonials',
    singular: 'Testimonial',
    subtitle: 'Manage verified quotes and feedback displayed on /clients.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'authorName',
    secondaryField: 'organization',
    defaults: { clientId: '', authorName: '', authorDesignation: '', organization: '', quote: '', avatarUrl: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'authorName', label: 'Author Name', type: 'text', required: true },
      { name: 'authorDesignation', label: 'Designation / Role', type: 'text' },
      { name: 'organization', label: 'Organization', type: 'text' },
      { name: 'quote', label: 'Verified Quote', type: 'textarea', required: true },
      { name: 'avatarUrl', label: 'Author Photo URL (optional)', type: 'text' },
      { name: 'status', label: 'Publish Status', type: 'select', options: ['draft', 'published', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured testimonial', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = testimonialSchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  codingProfiles: {
    collection: 'codingProfiles',
    title: 'Coding Profiles',
    singular: 'Coding Profile',
    subtitle: 'Add verified developer platform links and optional manually confirmed stats.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'platform',
    secondaryField: 'username',
    defaults: { platform: '', username: '', profileUrl: '', logoUrl: '', description: '', statsSummary: '', contributionsLabel: '', lastUpdatedLabel: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'platform', label: 'Platform (e.g., GitHub, LeetCode)', type: 'text', required: true },
      { name: 'username', label: 'Username / Handle', type: 'text', required: true },
      { name: 'profileUrl', label: 'Verified Profile URL', type: 'text', required: true },
      { name: 'logoUrl', label: 'Platform Logo URL (optional)', type: 'text' },
      { name: 'description', label: 'Short Description', type: 'textarea' },
      { name: 'statsSummary', label: 'Verified Stats Summary (optional)', type: 'text' },
      { name: 'contributionsLabel', label: 'Contributions Note (optional)', type: 'text' },
      { name: 'lastUpdatedLabel', label: 'Last Verified Label (e.g., Updated Dec 2026)', type: 'text' },
      { name: 'status', label: 'Publish Status', type: 'select', options: ['draft', 'published', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured profile', type: 'checkbox' },
    ],
    validate: (raw) => {
      const p = codingProfileSchema.safeParse({
        ...raw,
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  startups: {
    collection: 'startups',
    title: 'Startups & Ventures',
    singular: 'Startup',
    subtitle: 'Document real entrepreneurial initiatives, MVPs, and product experiments honestly by stage.',
    hasStatus: true,
    hasFeatured: true,
    primaryField: 'name',
    secondaryField: 'stage',
    defaults: { name: '', slug: '', logoUrl: '', description: '', industry: '', roleInfo: '', productInfo: '', stage: 'idea', launchDate: '', websiteUrl: '', technologies: '', screenshotUrls: '', updates: '', socialGithub: '', socialLinkedin: '', socialX: '', socialWebsite: '', socialEmail: '', isFeatured: false, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'name', label: 'Startup / Initiative Name', type: 'text', required: true },
      { name: 'slug', label: 'Slug (lowercase-hyphens)', type: 'text', hint: 'Auto-generated from name if left blank.' },
      { name: 'stage', label: 'Current Stage', type: 'select', options: ['idea', 'research', 'development', 'beta', 'launched', 'paused'] },
      { name: 'industry', label: 'Industry', type: 'text' },
      { name: 'roleInfo', label: 'Your Accurate Role (optional)', type: 'text' },
      { name: 'launchDate', label: 'Launch / Start Date', type: 'text' },
      { name: 'logoUrl', label: 'Logo URL (optional)', type: 'text' },
      { name: 'websiteUrl', label: 'Website URL (optional)', type: 'text' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'productInfo', label: 'Product Information', type: 'textarea' },
      { name: 'technologies', label: 'Technologies (comma separated, max 12)', type: 'csv' },
      { name: 'screenshotUrls', label: 'Screenshot URLs (one per line, max 6)', type: 'lines' },
      { name: 'updates', label: 'Progress Updates (one per line, max 10)', type: 'lines' },
      { name: 'socialGithub', label: 'GitHub URL (optional)', type: 'text' },
      { name: 'socialLinkedin', label: 'LinkedIn URL (optional)', type: 'text' },
      { name: 'socialX', label: 'X URL (optional)', type: 'text' },
      { name: 'socialWebsite', label: 'Extra Website URL (optional)', type: 'text' },
      { name: 'socialEmail', label: 'Contact Email (optional)', type: 'text' },
      { name: 'status', label: 'Publish Status', type: 'select', options: ['draft', 'published', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
      { name: 'isFeatured', label: 'Featured initiative', type: 'checkbox' },
    ],
    validate: (raw) => {
      const slug = String(raw.slug || '').trim() || toSlug(String(raw.name || ''));
      const p = startupSchema.safeParse({
        ...raw,
        slug,
        technologies: splitCsv(raw.technologies, 12),
        screenshotUrls: splitLines(raw.screenshotUrls, 6),
        updates: splitLines(raw.updates, 10),
        socialLinks: buildSocialLinks(raw),
        sortOrder: Number(raw.sortOrder ?? 10),
        isFeatured: Boolean(raw.isFeatured),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
  teamMembers: {
    collection: 'teamMembers',
    title: 'Team & Collaborators',
    singular: 'Team Member',
    subtitle: 'Manage verified collaborators, teammates, and community organizers grouped by project or team.',
    hasStatus: true,
    hasFeatured: false,
    primaryField: 'name',
    secondaryField: 'designation',
    defaults: { name: '', designation: '', groupName: 'Collaborators', organization: '', avatarUrl: '', bio: '', skills: '', socialGithub: '', socialLinkedin: '', socialX: '', socialWebsite: '', socialEmail: '', isActive: true, status: 'draft', sortOrder: 10 },
    fields: [
      { name: 'name', label: 'Full Name', type: 'text', required: true },
      { name: 'designation', label: 'Role / Designation', type: 'text', required: true },
      { name: 'groupName', label: 'Group / Team Name', type: 'text' },
      { name: 'organization', label: 'Organization / Project', type: 'text' },
      { name: 'avatarUrl', label: 'Profile Photo URL (optional)', type: 'text' },
      { name: 'bio', label: 'Short Bio', type: 'textarea' },
      { name: 'skills', label: 'Skills (comma separated, max 12)', type: 'csv' },
      { name: 'socialGithub', label: 'GitHub URL (optional)', type: 'text' },
      { name: 'socialLinkedin', label: 'LinkedIn URL (optional)', type: 'text' },
      { name: 'socialX', label: 'X URL (optional)', type: 'text' },
      { name: 'socialWebsite', label: 'Website URL (optional)', type: 'text' },
      { name: 'socialEmail', label: 'Email (optional)', type: 'text' },
      { name: 'isActive', label: 'Active member (shown publicly when published)', type: 'checkbox' },
      { name: 'status', label: 'Publish Status', type: 'select', options: ['draft', 'published', 'unpublished', 'archived'] },
      { name: 'sortOrder', label: 'Sort Order', type: 'number' },
    ],
    validate: (raw) => {
      const p = teamMemberSchema.safeParse({
        ...raw,
        skills: splitCsv(raw.skills, 12),
        socialLinks: buildSocialLinks(raw),
        isActive: Boolean(raw.isActive),
        sortOrder: Number(raw.sortOrder ?? 10),
      });
      return p.success ? { ok: true, data: p.data } : { ok: false, error: p.error.issues[0]?.message || 'Invalid input' };
    },
  },
};

export function ContentCrudPanel({
  moduleKey,
  actor,
  canWrite,
  onPortfolioChanged,
}: {
  moduleKey: CrudModuleKey;
  actor: { uid: string; email: string };
  canWrite: boolean;
  onPortfolioChanged: () => void;
}) {
  const cfg = CRUD_MODULES[moduleKey];
  const [rows, setRows] = useState<Array<Record<string, unknown> & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ id: string | null; values: Record<string, unknown> } | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [mdMode, setMdMode] = useState<'write' | 'split' | 'preview'>('split');
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [previewInfo, setPreviewInfo] = useState<{ title: string; url: string; expiresAt: string; copied?: boolean } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const pageSize = 8;
  const supportsPreview = cfg.collection === 'projects' || cfg.collection === 'blogPosts';
  const isSortable =
    cfg.collection === 'experiences' ||
    cfg.collection === 'projects' ||
    cfg.collection === 'certifications' ||
    cfg.collection === 'skills' ||
    cfg.collection === 'communityActivities' ||
    cfg.collection === 'services' ||
    cfg.collection === 'speakingTopics' ||
    cfg.collection === 'speakingEvents' ||
    cfg.collection === 'pricingPackages' ||
    cfg.collection === 'clients' ||
    cfg.collection === 'testimonials' ||
    cfg.collection === 'codingProfiles' ||
    cfg.collection === 'startups' ||
    cfg.collection === 'teamMembers';
  const canReorderNow = canWrite && isSortable && !search.trim() && statusFilter === 'all' && rows.length > 1;
  const isDirty = Boolean(editing) && canWrite && JSON.stringify(editing?.values ?? {}) !== initialSnapshot;

  const notifySuccess = useCallback((text: string) => {
    setSuccessMsg(text);
    window.setTimeout(() => {
      setSuccessMsg((prev) => (prev === text ? null : prev));
    }, 4500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCollection<Record<string, unknown> & { id: string }>(cfg.collection, undefined, 100);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load records.');
    } finally {
      setLoading(false);
    }
  }, [cfg.collection]);

  useEffect(() => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
    setSuccessMsg(null);
    setPreviewInfo(null);
    void load();
    const unsub = subscribePortfolioSync({
      includeAdminOnly: true,
      onSync: (evt) => {
        if (evt.module === 'all' || evt.module === cfg.collection || evt.module === 'system') {
          void load();
        }
      },
    });
    return () => unsub();
  }, [load, cfg.collection]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const stOk = !cfg.hasStatus || statusFilter === 'all' || row.status === statusFilter;
      const primary = String(row[cfg.primaryField] || '').toLowerCase();
      const secondary = String(row[cfg.secondaryField] || '').toLowerCase();
      const qOk = !q || primary.includes(q) || secondary.includes(q);
      return stOk && qOk;
    });
  }, [rows, search, statusFilter, cfg]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setModalError(null);
    setConfirmDiscard(false);
    const defaults = { ...cfg.defaults };
    setInitialSnapshot(JSON.stringify(defaults));
    setEditing({ id: null, values: defaults });
  };

  const openEdit = (row: Record<string, unknown> & { id: string }) => {
    setModalError(null);
    setConfirmDiscard(false);
    const values: Record<string, unknown> = { ...cfg.defaults };
    for (const field of cfg.fields) {
      const raw = row[field.name];
      if (field.type === 'lines' && Array.isArray(raw)) values[field.name] = raw.join('\n');
      else if (field.type === 'csv' && Array.isArray(raw)) values[field.name] = raw.join(', ');
      else if (raw !== undefined) values[field.name] = raw;
    }
    const social = row.socialLinks as Record<string, string> | undefined;
    if (social && typeof social === 'object') {
      if ('socialGithub' in values) values.socialGithub = social.github || '';
      if ('socialLinkedin' in values) values.socialLinkedin = social.linkedin || '';
      if ('socialX' in values) values.socialX = social.x || '';
      if ('socialWebsite' in values) values.socialWebsite = social.website || '';
      if ('socialEmail' in values) values.socialEmail = social.email || '';
    }
    setInitialSnapshot(JSON.stringify(values));
    setEditing({ id: row.id, values });
  };

  const requestCloseModal = useCallback(() => {
    if (saving) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    setEditing(null);
  }, [isDirty, saving]);

  const forceCloseModal = () => {
    setConfirmDiscard(false);
    setEditing(null);
  };

  const saveRecord = useCallback(async () => {
    if (!editing || !canWrite || saving) return;
    setModalError(null);

    const validated = cfg.validate(editing.values);
    if (!validated.ok) {
      setModalError(validated.error);
      return;
    }

    setSaving(true);
    try {
      const label = String(validated.data[cfg.primaryField] || cfg.singular);
      if (editing.id) {
        await updateContentDoc(cfg.collection, editing.id, validated.data, actor, label);
      } else {
        await createContentDoc(cfg.collection, validated.data, actor, label);
      }
      setConfirmDiscard(false);
      setEditing(null);
      notifySuccess(
        editing.id
          ? `${cfg.singular} updated and synchronized.`
          : `${cfg.singular} created and synchronized.`,
      );
      onPortfolioChanged();
      await load();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }, [editing, canWrite, saving, cfg, actor, notifySuccess, onPortfolioChanged, load]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    void saveRecord();
  };

  useEffect(() => {
    if (!editing || !canWrite) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveRecord();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        requestCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing, canWrite, saveRecord, requestCloseModal]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const handleMove = async (rowId: string, direction: -1 | 1) => {
    if (!canReorderNow || reordering) return;
    const idx = rows.findIndex((r) => r.id === rowId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= rows.length) return;

    const prevRows = rows;
    const nextRows = [...rows];
    const [moved] = nextRows.splice(idx, 1);
    nextRows.splice(targetIdx, 0, moved);
    setRows(nextRows);
    setReordering(true);
    setError(null);

    try {
      await reorderContentDocs(
        cfg.collection,
        nextRows.map((r) => r.id),
      );
      notifySuccess(`${cfg.singular} order updated and synchronized.`);
      onPortfolioChanged();
    } catch (err) {
      setRows(prevRows);
      setError(err instanceof Error ? err.message : 'Reorder failed.');
    } finally {
      setReordering(false);
    }
  };

  const setRowStatus = async (row: Record<string, unknown> & { id: string }, next: ContentStatus) => {
    if (!canWrite) return;
    setError(null);
    try {
      await updateContentStatus(cfg.collection, row.id, next, `${String(row[cfg.primaryField])} → ${next}`);
      notifySuccess(`"${String(row[cfg.primaryField])}" marked as ${next}.`);
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const toggleFeatured = async (row: Record<string, unknown> & { id: string }) => {
    if (!canWrite) return;
    const next = !row.isFeatured;
    setError(null);
    try {
      await updateContentDoc(cfg.collection, row.id, { isFeatured: next }, actor, `${String(row[cfg.primaryField])} featured=${next}`);
      notifySuccess(next ? 'Marked as featured.' : 'Removed from featured.');
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const executeDelete = async () => {
    if (!canWrite || !confirmDelete) return;
    setError(null);
    try {
      await deleteContentDoc(cfg.collection, confirmDelete.id, actor, confirmDelete.label);
      notifySuccess(`${cfg.singular} deleted and removed from the public site.`);
      setConfirmDelete(null);
      onPortfolioChanged();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setConfirmDelete(null);
    }
  };

  const mediaCategoryMap: Record<string, MediaCategory> = {
    projects: 'project',
    certifications: 'certificate',
    blogPosts: 'blog',
    communityActivities: 'general',
    services: 'service',
    speakingEvents: 'speaker',
    clients: 'client',
    testimonials: 'client',
    startups: 'startup',
    teamMembers: 'team',
  };

  const handleGeneratePreview = async (row: Record<string, unknown> & { id: string }) => {
    if (cfg.collection !== 'projects' && cfg.collection !== 'blogPosts') return;
    setError(null);
    try {
      const res = await createPreviewLink(cfg.collection, row.id);
      const fullUrl = `${window.location.origin}${res.previewPath}`;
      setPreviewInfo({
        title: String(row[cfg.primaryField] || cfg.singular),
        url: fullUrl,
        expiresAt: res.expiresAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate preview link.');
    }
  };

  const handleCopyPreview = async () => {
    if (!previewInfo) return;
    try {
      await navigator.clipboard.writeText(previewInfo.url);
      setPreviewInfo((prev) => (prev ? { ...prev, copied: true } : null));
      window.setTimeout(() => setPreviewInfo((prev) => (prev ? { ...prev, copied: false } : null)), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">{cfg.title}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{cfg.subtitle}</p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New {cfg.singular}</span>
          </button>
        )}
      </div>

      {successMsg && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {successMsg}
        </div>
      )}

      {previewInfo && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium text-blue-900 dark:text-blue-200 truncate">
              Preview ready for &ldquo;{previewInfo.title}&rdquo; (valid 30 min)
            </p>
            <p className="text-xs font-mono text-blue-700/80 dark:text-blue-300/80 truncate">{previewInfo.url}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyPreview()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 inline-flex items-center gap-1 cursor-pointer"
            >
              {previewInfo.copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{previewInfo.copied ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              href={previewInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open preview</span>
            </a>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {confirmDelete && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <p className="text-red-800 dark:text-red-200">
            Permanently delete <strong>{confirmDelete.label}</strong>? This immediately removes it from the public website.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void executeDelete()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <label className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={`Search ${cfg.title.toLowerCase()}...`}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </label>

        {cfg.hasStatus && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
            {(['all', 'published', 'draft', 'unpublished', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading {cfg.collection}...</div>
        ) : paged.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">No records found yet.</p>
            {canWrite && (
              <button type="button" onClick={openCreate} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer">
                Add first {cfg.singular.toLowerCase()}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Title</th>
                  <th className="px-5 py-3 font-medium">Detail</th>
                  {cfg.hasStatus && <th className="px-5 py-3 font-medium">Status</th>}
                  {cfg.hasFeatured && <th className="px-5 py-3 font-medium">Featured</th>}
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((row) => {
                  const fullIndex = rows.findIndex((r) => r.id === row.id);
                  const disableUp = !canReorderNow || reordering || fullIndex <= 0;
                  const disableDown = !canReorderNow || reordering || fullIndex >= rows.length - 1;
                  return (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">
                      {String(row[cfg.primaryField] || '')}
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {cfg.collection === 'experiences'
                        ? [
                            String(row.organization || ''),
                            getDisplayEmploymentType({
                              employmentType: String(row.employmentType || ''),
                              customEmploymentType: String(row.customEmploymentType || ''),
                            }),
                            String(row.workplaceType || ''),
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : String(row[cfg.secondaryField] || '')}
                    </td>
                    {cfg.hasStatus && (
                      <td className="px-5 py-3"><StatusText status={String(row.status || 'draft')} /></td>
                    )}
                    {cfg.hasFeatured && (
                      <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {row.isFeatured ? 'Yes' : 'No'}
                      </td>
                    )}
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && isSortable && (
                          <div className="inline-flex items-center mr-1">
                            <button
                              type="button"
                              disabled={disableUp}
                              onClick={() => void handleMove(row.id, -1)}
                              title={!canReorderNow ? 'Clear search/filter to reorder' : 'Move up'}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={disableDown}
                              onClick={() => void handleMove(row.id, 1)}
                              title={!canReorderNow ? 'Clear search/filter to reorder' : 'Move down'}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        {canWrite && cfg.hasFeatured && (
                          <button
                            type="button"
                            onClick={() => toggleFeatured(row)}
                            title={row.isFeatured ? 'Remove featured' : 'Mark featured'}
                            className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${row.isFeatured ? 'text-amber-500' : 'text-slate-400'}`}
                          >
                            <Star className="w-4 h-4" />
                          </button>
                        )}
                        {canWrite && cfg.hasStatus && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setRowStatus(row, row.status === 'published' ? 'unpublished' : 'published')
                              }
                              title={row.status === 'published' ? 'Unpublish' : 'Publish'}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {row.status === 'published' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            {row.status !== 'archived' && (
                              <button
                                type="button"
                                onClick={() => setRowStatus(row, 'archived')}
                                title="Archive"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                        {supportsPreview && (
                          <button
                            type="button"
                            onClick={() => void handleGeneratePreview(row)}
                            title="Generate live preview link"
                            className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          title={canWrite ? 'Edit' : 'View'}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                id: row.id,
                                label: String(row[cfg.primaryField] || cfg.singular),
                              })
                            }
                            title="Delete"
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-5 pb-4">
          <PaginationBar page={page} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} />
        </div>
      </div>

      {editing && (
        <AdminModal
          title={editing.id ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}
          wide={supportsPreview}
          onClose={requestCloseModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {confirmDiscard && (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
              >
                <p className="text-amber-900 dark:text-amber-200 font-medium">
                  You have unsaved changes. Discard them?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 cursor-pointer"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={forceCloseModal}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                  >
                    Discard changes
                  </button>
                </div>
              </div>
            )}
            {modalError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                {modalError}
              </div>
            )}
            {cfg.fields.map((field) => {
              if (field.visibleWhen && !field.visibleWhen(editing.values)) {
                return null;
              }
              const fieldDisabled = !canWrite || Boolean(field.disabledWhen?.(editing.values));
              const val = editing.values[field.name];
              if (field.type === 'checkbox') {
                return (
                  <label key={field.name} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      disabled={fieldDisabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEditing((prev) => {
                          if (!prev) return prev;
                          const nextValues = { ...prev.values, [field.name]: checked };
                          if (cfg.collection === 'experiences' && field.name === 'isCurrent' && checked) {
                            nextValues.endDate = '';
                          }
                          return { ...prev, values: nextValues };
                        });
                      }}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    <span>{field.label}</span>
                  </label>
                );
              }
              if (field.type === 'select') {
                return (
                  <Field key={field.name} label={field.label} hint={field.hint}>
                    <select
                      className={inputClass}
                      value={String(val ?? '')}
                      disabled={fieldDisabled}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setEditing((prev) => {
                          if (!prev) return prev;
                          const nextValues = { ...prev.values, [field.name]: nextVal };
                          if (cfg.collection === 'experiences' && field.name === 'employmentType' && nextVal !== 'Other') {
                            nextValues.customEmploymentType = '';
                          }
                          return { ...prev, values: nextValues };
                        });
                      }}
                    >
                      {(field.options || []).map((opt) => (
                        <option key={opt || '__empty'} value={opt}>
                          {field.optionLabels?.[opt] ?? opt}
                        </option>
                      ))}
                    </select>
                  </Field>
                );
              }
              if (field.type === 'textarea' || field.type === 'lines') {
                const isMarkdownField = supportsPreview && (field.name === 'content' || field.name === 'description');
                if (isMarkdownField) {
                  return (
                    <div key={field.name} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{field.label}</label>
                        <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-[11px] font-medium">
                          {(['write', 'split', 'preview'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMdMode(m)}
                              className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                                mdMode === m
                                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className={mdMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-2 gap-4' : ''}>
                        {mdMode !== 'preview' && (
                          <textarea
                            rows={field.name === 'content' ? 14 : 10}
                            className={`${inputClass} font-mono text-xs leading-relaxed`}
                            value={String(val ?? '')}
                            disabled={!canWrite}
                            placeholder={'## Overview\nWrite using **bold**, `code`, links, > quotes, or ```ts fenced code blocks...'}
                            onChange={(e) => setEditing({ ...editing, values: { ...editing.values, [field.name]: e.target.value } })}
                          />
                        )}
                        {mdMode !== 'write' && (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 max-h-[24rem] overflow-y-auto">
                            {String(val ?? '').trim() ? (
                              <MarkdownText content={String(val ?? '')} />
                            ) : (
                              <p className="text-xs text-slate-400 italic">Live Markdown preview appears here as you type...</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }
                return (
                  <Field key={field.name} label={field.label} hint={field.hint}>
                    <textarea
                      rows={field.name === 'content' || field.name === 'description' ? 6 : 3}
                      className={inputClass}
                      value={String(val ?? '')}
                      disabled={!canWrite}
                      onChange={(e) => setEditing({ ...editing, values: { ...editing.values, [field.name]: e.target.value } })}
                    />
                  </Field>
                );
              }
              const supportsUpload =
                field.name === 'coverImageUrl' ||
                field.name === 'mediaUrl' ||
                field.name === 'imageUrl' ||
                field.name === 'logoUrl' ||
                field.name === 'avatarUrl';
              if (supportsUpload) {
                return (
                  <SmartMediaField
                    key={field.name}
                    label={field.label}
                    value={String(val ?? '')}
                    onChange={(nextUrl) =>
                      setEditing({
                        ...editing,
                        values: { ...editing.values, [field.name]: nextUrl },
                      })
                    }
                    category={field.name === 'logoUrl' ? 'logo' : mediaCategoryMap[cfg.collection] || 'general'}
                    accept={field.name === 'mediaUrl' ? 'all' : 'image'}
                    hint={field.hint}
                    disabled={!canWrite}
                    aspectClass={
                      field.name === 'avatarUrl'
                        ? 'aspect-square max-w-[160px]'
                        : field.name === 'logoUrl'
                          ? 'aspect-[3/1] max-w-[240px]'
                          : 'aspect-[16/9]'
                    }
                    altTextDefault={String(editing.values[cfg.primaryField] || '')}
                  />
                );
              }
              return (
                <Field key={field.name} label={field.label} hint={field.hint}>
                  <input
                    type={field.type === 'number' ? 'number' : 'text'}
                    className={`${inputClass} ${fieldDisabled && field.name === 'endDate' ? 'opacity-55 cursor-not-allowed' : ''}`}
                    value={String(val ?? '')}
                    placeholder={fieldDisabled && field.name === 'endDate' ? 'Present (Currently Working Here)' : field.placeholder}
                    disabled={fieldDisabled}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        values: {
                          ...editing.values,
                          [field.name]: field.type === 'number' ? Number(e.target.value) : e.target.value,
                        },
                      })
                    }
                  />
                </Field>
              );
            })}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isDirty ? (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">Unsaved changes · </span>
                ) : null}
                <span>Press <kbd className="font-mono px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">Cmd/Ctrl+S</kbd> to save</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={requestCloseModal}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                {canWrite && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                )}
              </div>
            </div>
          </form>
        </AdminModal>
      )}
    </div>
  );
}
