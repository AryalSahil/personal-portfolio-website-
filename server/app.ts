import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { z } from 'zod';
import {
  contactSubmissionSchema,
  profileSchema,
  websiteSettingsSchema,
  experienceBaseSchema,
  experienceSchema,
  educationBaseSchema,
  educationSchema,
  educationAnalyticsEventSchema,
  projectSchema,
  certificationSchema,
  skillSchema,
  communityActivitySchema,
  blogCategorySchema,
  blogPostSchema,
  serviceSchema,
  speakingTopicSchema,
  speakingEventSchema,
  pricingPackageSchema,
  clientSchema,
  testimonialSchema,
  codingProfileSchema,
  startupSchema,
  teamMemberSchema,
  pageSettingSchema,
  navigationSettingSchema,
  contentStatusSchema,
  maintenanceConfigSchema,
  identityProfileLinkSchema,
  programShowcaseSchema,
  redirectRuleSchema,
  brandingSettingsSchema,
  uploadSettingsSchema,
  socialLinkItemSchema,
  mediaCategorySchema,
  mediaMetadataUpdateSchema,
} from '../src/shared/validation.ts';
import {
  ALLOWED_MIME_EXTENSIONS,
  INLINE_IMAGE_EXTENSIONS,
  hasValidMagicBytes,
  isImageMimeType,
  sanitizeSvgBuffer,
  safeResolveUploadPath,
} from './mediaSecurity.ts';
import { safeJsonLdStringify } from '../src/shared/seoBuilder.ts';
import type { SystemHealthSnapshot, PublicMaintenanceInfo, ProgramShowcaseKey } from '../src/shared/types.ts';
import {
  AdminAuthManager,
  setSessionCookie,
  clearSessionCookie,
  isSameOriginRequest,
  isClientIpAllowed,
  type SessionRequest,
} from './auth.ts';
import {
  PortfolioStore,
  ConflictError,
  type ManagedCollectionName,
  type SortableCollectionName,
} from './store.ts';
import { syncBus } from './syncBus.ts';

export interface ResolvedDirs {
  dataDir: string;
  uploadDir: string;
  storageWarning: string | null;
}

function canWriteDirectory(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const probe = path.join(dirPath, `.write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probe, 'ok', 'utf8');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

export function resolveWritableDirs(rootDir: string, isServerless: boolean): ResolvedDirs {
  const preferredData = path.resolve(rootDir, process.env.DATA_DIR || '.data');
  const preferredUpload = path.resolve(rootDir, process.env.UPLOAD_DIR || 'uploads');

  if (canWriteDirectory(preferredData) && canWriteDirectory(preferredUpload)) {
    return {
      dataDir: preferredData,
      uploadDir: preferredUpload,
      storageWarning: isServerless
        ? 'Running in serverless mode: local filesystem changes may not persist across cold starts. Connect a persistent backend host (VITE_API_BASE_URL) or migrate to a hosted database.'
        : null,
    };
  }

  if (isServerless) {
    const tmpData = path.join(os.tmpdir(), 'portfolio-data');
    const tmpUpload = path.join(os.tmpdir(), 'portfolio-uploads');
    fs.mkdirSync(tmpData, { recursive: true });
    fs.mkdirSync(tmpUpload, { recursive: true });
    return {
      dataDir: tmpData,
      uploadDir: tmpUpload,
      storageWarning:
        'Read-only serverless filesystem detected. Falling back to ephemeral /tmp storage — data and uploads reset on cold starts. Deploy the API on a persistent host (e.g., Render/Railway/Cloud Run) and set VITE_API_BASE_URL, or migrate storage to a hosted database.',
    };
  }

  return {
    dataDir: preferredData,
    uploadDir: preferredUpload,
    storageWarning: 'Primary data or upload directory is not writable.',
  };
}

function loadOrCreatePreviewKey(dataDir: string): string {
  const keyPath = path.join(dataDir, 'preview.key');
  try {
    if (fs.existsSync(keyPath)) {
      const existing = fs.readFileSync(keyPath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
  } catch {
    // regenerate below
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(keyPath, generated, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // fall back to ephemeral in-memory key
  }
  return generated;
}

const backupRestoreSchema = z.object({
  profile: profileSchema,
  settings: websiteSettingsSchema,
  experiences: z.array(experienceBaseSchema.passthrough()).max(200),
  education: z.array(educationBaseSchema.passthrough()).max(100).optional(),
  projects: z.array(projectSchema.passthrough()).max(200),
  certifications: z.array(certificationSchema.passthrough()).max(200),
  skills: z.array(skillSchema.passthrough()).max(200),
  communityActivities: z.array(communityActivitySchema.passthrough()).max(200),
  blogCategories: z.array(blogCategorySchema.passthrough()).max(100),
  blogPosts: z.array(blogPostSchema.passthrough()).max(300),
  services: z.array(serviceSchema.passthrough()).max(200).optional(),
  speakingTopics: z.array(speakingTopicSchema.passthrough()).max(200).optional(),
  speakingEvents: z.array(speakingEventSchema.passthrough()).max(200).optional(),
  pricingPackages: z.array(pricingPackageSchema.passthrough()).max(100).optional(),
  clients: z.array(clientSchema.passthrough()).max(200).optional(),
  testimonials: z.array(testimonialSchema.passthrough()).max(200).optional(),
  codingProfiles: z.array(codingProfileSchema.passthrough()).max(100).optional(),
  startups: z.array(startupSchema.passthrough()).max(100).optional(),
  teamMembers: z.array(teamMemberSchema.passthrough()).max(200).optional(),
  pageSettings: z.array(pageSettingSchema.passthrough()).max(100).optional(),
  navigationSettings: z.array(navigationSettingSchema.passthrough()).max(100).optional(),
  identityLinks: z.array(identityProfileLinkSchema.passthrough()).max(100).optional(),
  programShowcases: z
    .object({
      googleProductExpert: programShowcaseSchema.optional(),
      microsoftStudentAmbassador: programShowcaseSchema.optional(),
    })
    .optional(),
  redirectRules: z.array(redirectRuleSchema.passthrough()).max(300).optional(),
  contactMessages: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
  mediaFiles: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
});

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function injectSeoMeta(
  html: string,
  meta: {
    title: string;
    description: string;
    ogImage: string;
    canonicalUrl: string;
    ogType: 'website' | 'article';
    robots?: string;
    keywords?: string;
    googleSiteVerification?: string;
    faviconUrl?: string;
    appIconUrl?: string;
    jsonLd?: Record<string, unknown>;
  },
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeUrl = escapeHtml(meta.canonicalUrl);
  const safeImg = meta.ogImage ? escapeHtml(meta.ogImage) : '';

  let next = html
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:type" content="${meta.ogType}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:description" content="${safeDesc}" />`,
    );

  if (meta.keywords) {
    const safeKw = escapeHtml(meta.keywords);
    next = next.replace(
      /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="keywords" content="${safeKw}" />`,
    );
  }

  const extraTags: string[] = [
    `<link rel="canonical" href="${safeUrl}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
  ];
  if (meta.robots) {
    extraTags.push(`<meta name="robots" content="${escapeHtml(meta.robots)}" />`);
  }
  if (meta.googleSiteVerification) {
    extraTags.push(
      `<meta name="google-site-verification" content="${escapeHtml(meta.googleSiteVerification)}" />`,
    );
  }
  if (safeImg) {
    extraTags.push(`<meta property="og:image" content="${safeImg}" />`);
    extraTags.push(`<meta name="twitter:image" content="${safeImg}" />`);
  }
  if (meta.faviconUrl) {
    extraTags.push(`<link rel="icon" href="${escapeHtml(meta.faviconUrl)}" />`);
  }
  if (meta.appIconUrl) {
    extraTags.push(`<link rel="apple-touch-icon" href="${escapeHtml(meta.appIconUrl)}" />`);
  }

  if (meta.jsonLd) {
    const serialized = safeJsonLdStringify(meta.jsonLd);
    const jsonLdTag = `<script id="portfolio-jsonld" type="application/ld+json">${serialized}</script>`;
    if (/<script\s+id="portfolio-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i.test(next)) {
      next = next.replace(
        /<script\s+id="portfolio-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
        () => jsonLdTag,
      );
    } else if (/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i.test(next)) {
      next = next.replace(
        /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
        () => jsonLdTag,
      );
    } else {
      extraTags.push(jsonLdTag);
    }
  }

  return next.replace('</head>', () => `    ${extraTags.join('\n    ')}\n  </head>`);
}

export function injectCrawlableNoscript(
  html: string,
  meta: {
    noscriptTitle?: string;
    noscriptBody?: string;
    noscriptLinks?: Array<{ label: string; href: string }>;
  },
): string {
  if (!meta.noscriptTitle && !meta.noscriptBody) return html;
  const titleHtml = meta.noscriptTitle ? `<h1>${escapeHtml(meta.noscriptTitle)}</h1>` : '';
  const bodyHtml = meta.noscriptBody ? `<p>${escapeHtml(meta.noscriptBody)}</p>` : '';
  const linksHtml =
    meta.noscriptLinks && meta.noscriptLinks.length > 0
      ? `<nav aria-label="Primary">${meta.noscriptLinks
          .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
          .join(' · ')}</nav>`
      : '';
  const noscript = `<noscript><main style="font-family:system-ui,sans-serif;max-width:720px;margin:8vh auto;padding:24px;line-height:1.6;">${titleHtml}${bodyHtml}${linksHtml}</main></noscript>`;
  return html.replace('</body>', () => `${noscript}</body>`);
}

export function injectMaintenanceNoscript(html: string, info: PublicMaintenanceInfo): string {
  const safeHeading = escapeHtml(info.heading || "We'll Be Back Soon");
  const safeMsg = escapeHtml(info.message || 'Scheduled maintenance is in progress.');
  const noscript = `<noscript><main style="font-family:system-ui,sans-serif;max-width:560px;margin:18vh auto;padding:24px;text-align:center;"><h1>${safeHeading}</h1><p>${safeMsg}</p></main></noscript>`;
  return html.replace('</body>', () => `${noscript}</body>`);
}

// ALLOWED_MIME_EXTENSIONS imported from ./mediaSecurity.ts

const READABLE_COLLECTIONS = new Set<ManagedCollectionName>([
  'experiences',
  'education',
  'projects',
  'certifications',
  'skills',
  'communityActivities',
  'blogCategories',
  'blogPosts',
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
  'redirectRules',
  'contactMessages',
  'mediaFiles',
  'notifications',
  'auditLogs',
]);

const CONTENT_SCHEMA_MAP: Record<string, z.ZodTypeAny> = {
  experiences: experienceSchema,
  education: educationSchema,
  projects: projectSchema,
  certifications: certificationSchema,
  skills: skillSchema,
  communityActivities: communityActivitySchema,
  blogCategories: blogCategorySchema,
  blogPosts: blogPostSchema,
  services: serviceSchema,
  speakingTopics: speakingTopicSchema,
  speakingEvents: speakingEventSchema,
  pricingPackages: pricingPackageSchema,
  clients: clientSchema,
  testimonials: testimonialSchema,
  codingProfiles: codingProfileSchema,
  startups: startupSchema,
  teamMembers: teamMemberSchema,
  pageSettings: pageSettingSchema,
  navigationSettings: navigationSettingSchema,
  identityLinks: identityProfileLinkSchema,
  socialLinks: socialLinkItemSchema,
  redirectRules: redirectRuleSchema,
};

const loginPasswordSchema = z.object({
  password: z.string().min(1, 'Please enter your admin password.').max(200),
});

const setupPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Admin password must be at least 8 characters long.')
    .max(128, 'Admin password cannot exceed 128 characters.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(200),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long.')
    .max(128, 'New password cannot exceed 128 characters.'),
});

const contactUpdateSchema = z.object({
  status: z.enum(['new', 'read', 'replied', 'archived']),
  adminNote: z.string().max(1000).optional().default(''),
});

const notificationUpdateSchema = z.object({
  isRead: z.boolean(),
});

const externalMediaSchema = z.object({
  originalName: z.string().trim().min(1).max(200),
  url: z
    .string()
    .trim()
    .max(600)
    .refine(
      (val) => {
        if (val.startsWith('/')) return !val.startsWith('//');
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'URL must start with https://, http://, or /' },
    ),
  mimeType: z.string().trim().min(1).max(120),
  category: mediaCategorySchema.default('general'),
  altText: z.string().trim().max(240).optional().default(''),
  title: z.string().trim().max(160).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
});

// hasValidMagicBytes imported from ./mediaSecurity.ts

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  if (process.env.VERCEL_URL) {
    try {
      origins.add(new URL(`https://${process.env.VERCEL_URL.trim()}`).origin);
    } catch {
      // ignore invalid VERCEL_URL
    }
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    try {
      origins.add(new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`).origin);
    } catch {
      // ignore invalid VERCEL_PROJECT_PRODUCTION_URL
    }
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const raw of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // ignore invalid origin
      }
    }
  }
  return origins;
}

function isSafeRecordId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function isPublicHtmlRoute(p: string): boolean {
  return (
    p === '/' ||
    /^\/(about|education|google-product-expert|microsoft-student-ambassador|services|experience|speaking|pricing|clients|certificates|certifications|coding-profiles|startups|team|projects|skills|community|blog|contact)(\/[^.]+)?$/.test(
      p,
    )
  );
}

export interface CreatePortfolioAppOptions {
  dataDir: string;
  uploadDir: string;
  isServerless?: boolean;
  storageWarning?: string | null;
}

export interface MaintenanceCheckResult {
  blocked: boolean;
  bypassedByAdmin: boolean;
  bypassedByIp: boolean;
  info: PublicMaintenanceInfo;
}

export function createPortfolioApp(options: CreatePortfolioAppOptions) {
  const {
    dataDir,
    uploadDir,
    isServerless = false,
    storageWarning = null,
  } = options;

  const MAX_UPLOAD_MB = Math.min(Math.max(Number(process.env.MAX_UPLOAD_MB || 5), 1), 10);
  const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

  try {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
  } catch {
    // Reported transparently in System Health
  }

  const authManager = new AdminAuthManager(dataDir);
  const store = new PortfolioStore(dataDir);
  const PREVIEW_KEY = process.env.PREVIEW_TOKEN_SECRET || loadOrCreatePreviewKey(dataDir);
  const PREVIEW_TTL_MS = 30 * 60 * 1000;

  function signPreviewToken(collection: 'projects' | 'blogPosts', id: string): { token: string; expiresAt: string } {
    const exp = Date.now() + PREVIEW_TTL_MS;
    const payloadB64 = Buffer.from(JSON.stringify({ c: collection, id, exp })).toString('base64url');
    const sig = crypto.createHmac('sha256', PREVIEW_KEY).update(payloadB64).digest('base64url');
    return { token: `${payloadB64}.${sig}`, expiresAt: new Date(exp).toISOString() };
  }

  function verifyPreviewToken(
    token: string,
    expectedCollection: 'projects' | 'blogPosts',
  ): { id: string } | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64) return null;
    const expectedSig = crypto.createHmac('sha256', PREVIEW_KEY).update(payloadB64).digest('base64url');
    const sigBuf = Buffer.from(sigB64);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        c?: string;
        id?: string;
        exp?: number;
      };
      if (parsed.c !== expectedCollection || typeof parsed.id !== 'string' || typeof parsed.exp !== 'number') {
        return null;
      }
      if (Date.now() > parsed.exp) return null;
      return { id: parsed.id };
    } catch {
      return null;
    }
  }

  function safeResolveUpload(filename: string): string | null {
    return safeResolveUploadPath(uploadDir, filename);
  }

  function evaluateMaintenanceForRequest(req: Request): MaintenanceCheckResult {
    const config = store.getMaintenanceConfig();
    const info = store.getPublicMaintenanceInfo();
    if (!info.active) {
      return { blocked: false, bypassedByAdmin: false, bypassedByIp: false, info };
    }
    const bypassedByAdmin = Boolean(config.allowAdminAccess && authManager.getSessionFromRequest(req));
    const bypassedByIp = isClientIpAllowed(req, config.allowedIps);
    return {
      blocked: !bypassedByAdmin && !bypassedByIp,
      bypassedByAdmin,
      bypassedByIp,
      info,
    };
  }

  function resolveCanonicalBaseUrl(req: Request): string {
    const configured = store.getSettings().canonicalUrl?.trim();
    if (configured) {
      try {
        const parsed = new URL(configured);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return configured.replace(/\/+$/, '');
        }
      } catch {
        // ignore invalid configured canonicalUrl
      }
    }
    return (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  }

  function handleRedirectRules(req: Request, res: Response): boolean {
    const rule = store.getActiveRedirect(req.path);
    if (!rule) return false;
    if (rule.statusCode === 410) {
      res
        .status(410)
        .setHeader('X-Robots-Tag', 'noindex, follow')
        .setHeader('Cache-Control', 'no-cache')
        .type('text/html; charset=utf-8')
        .send(
          '<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>410 Gone</title></head><body style="font-family:system-ui,sans-serif;max-width:520px;margin:18vh auto;padding:24px;text-align:center;"><h1>410 — Page Removed</h1><p>This page is no longer available.</p><p><a href="/">Return Home</a></p></body></html>',
        );
      return true;
    }
    if (rule.toPath && rule.toPath !== req.path) {
      res.setHeader('Cache-Control', rule.statusCode === 301 ? 'public, max-age=3600' : 'no-cache');
      res.redirect(rule.statusCode, rule.toPath);
      return true;
    }
    return false;
  }

  function applyMaintenanceHeaders(res: Response, info: PublicMaintenanceInfo): void {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (typeof info.retryAfterSeconds === 'number' && info.retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(info.retryAfterSeconds));
    }
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      // Upper hard cap; dynamic uploadSettings limits enforced per file inside route handler
      fileSize: 25 * 1024 * 1024,
      files: 10,
    },
  });

  const app = express();
  app.set('trust proxy', 1);

  // Security headers compatible with preview iframes
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
    }),
  );

  // Explicit CORS configuration with credentials enabled (never wildcard)
  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        return callback(null, { origin: false });
      }
      if (isSameOriginRequest(req, allowedOrigins)) {
        return callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Requested-With'],
        });
      }
      return callback(new Error('Origin not allowed by CORS'));
    }),
  );

  // Block direct static access to private server folders/dotfiles
  app.use((req, res, next) => {
    const reqPath = req.path.toLowerCase();
    if (reqPath.startsWith('/.data') || reqPath.startsWith('/.env') || reqPath.startsWith('/server')) {
      res.status(404).end();
      return;
    }
    next();
  });

  const jsonDefault = express.json({ limit: '200kb' });
  app.use((req, res, next) => {
    if (req.path === '/api/admin/restore') {
      next();
      return;
    }
    jsonDefault(req, res, next);
  });

  const csrfGuard = authManager.requireCsrf(allowedOrigins);
  const preAuthCsrfGuard = (req: Request, res: Response, next: NextFunction): void => {
    if (!isSameOriginRequest(req, allowedOrigins)) {
      res.status(403).json({ error: 'Cross-origin request rejected.', code: 'CSRF_ORIGIN_MISMATCH' });
      return;
    }
    const requestedWith = String(req.headers['x-requested-with'] || '');
    if (requestedWith !== 'XMLHttpRequest') {
      res.status(403).json({ error: 'Invalid request header.', code: 'CSRF_HEADER_MISSING' });
      return;
    }
    next();
  };

  // Rate limiters
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again later.' },
  });

  const authLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please wait a few minutes and try again.' },
  });

  const contactLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 6,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many contact submissions. Please wait a few minutes and try again.' },
  });

  const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Upload rate limit reached. Please try again shortly.' },
  });

  // Real-time Server-Sent Events stream (registered BEFORE rateLimit so long-lived streams aren't throttled)
  app.get('/api/portfolio/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }
    const meta = store.getMeta();
    const detach = syncBus.addClient(res, meta);
    req.on('close', detach);
    res.on('close', detach);
  });

  app.use('/api/', apiLimiter);

  // Public lightweight health check
  app.get('/api/health', (_req, res) => {
    const meta = store.getMeta();
    const maintenanceInfo = store.getPublicMaintenanceInfo();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      version: meta.version,
      updatedAt: meta.updatedAt,
      maintenanceActive: maintenanceInfo.active,
      runtimeMode: isServerless ? 'serverless' : 'persistent',
      timestamp: new Date().toISOString(),
    });
  });

  // Public maintenance mode status (strips private IP allowlist)
  app.get('/api/maintenance/status', (req, res) => {
    const check = evaluateMaintenanceForRequest(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ...check.info,
      bypassedByAdmin: check.bypassedByAdmin,
      bypassedByIp: check.bypassedByIp,
    });
  });

  // --- Password-Only Admin Authentication Routes ---

  app.get('/api/admin/auth/session', (req, res) => {
    const session = authManager.getSessionFromRequest(req);
    const credentialSource = authManager.getCredentialSource();
    const envHashInvalid = authManager.isEnvHashInvalid();
    if (!session) {
      res.json({
        authenticated: false,
        setupRequired: credentialSource === 'none',
        envConfigured: credentialSource === 'env',
        envHashInvalid,
        credentialSource,
      });
      return;
    }

    res.json({
      authenticated: true,
      setupRequired: false,
      envConfigured: credentialSource === 'env',
      envHashInvalid,
      credentialSource,
      role: session.role,
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt,
      adminLabel: 'Administrator',
    });
  });

  app.post('/api/admin/auth/setup', authLoginLimiter, preAuthCsrfGuard, async (req, res) => {
    if (!authManager.isSetupRequired()) {
      res.status(409).json({
        error: 'An admin password has already been configured.',
        code: 'ALREADY_CONFIGURED',
      });
      return;
    }
    const parsed = setupPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password.' });
      return;
    }
    try {
      await authManager.setupInitialPassword(parsed.data.password);
      const { rawToken, session, ttlMs } = authManager.createSession('setup');
      setSessionCookie(res, rawToken, ttlMs);
      store.addAuditLog('SETUP_PASSWORD', 'auth', 'primary-admin', 'Configured initial admin password');
      res.status(201).json({
        authenticated: true,
        role: session.role,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt,
        credentialSource: 'setup',
        envConfigured: false,
        adminLabel: 'Administrator',
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'ADMIN_ALREADY_CONFIGURED') {
        res.status(409).json({ error: 'An admin password has already been configured.' });
        return;
      }
      store.recordSystemError({
        source: 'api',
        path: '/api/admin/auth/setup',
        statusCode: 500,
        message: 'Could not configure admin password.',
      });
      console.error('Admin setup error:', err);
      res.status(500).json({ error: 'Could not configure admin password.' });
    }
  });

  app.post('/api/admin/auth/login', authLoginLimiter, preAuthCsrfGuard, async (req, res) => {
    const ipKey = req.ip || req.socket.remoteAddress || 'unknown';
    const lockout = authManager.getLockoutStatus(ipKey);
    if (lockout.locked) {
      const minutes = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
      res.setHeader('Retry-After', String(lockout.retryAfterSeconds));
      res.status(429).json({
        error: `Too many failed login attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        code: 'LOCKED_OUT',
        retryAfterSeconds: lockout.retryAfterSeconds,
      });
      return;
    }

    if (authManager.isSetupRequired()) {
      res.status(409).json({
        error: 'Initial admin password has not been set yet.',
        code: 'SETUP_REQUIRED',
      });
      return;
    }

    if (authManager.isEnvHashInvalid()) {
      console.warn('ADMIN_PASSWORD_HASH is set but is not a valid bcrypt or scrypt hash.');
      res.status(500).json({
        error: 'Unable to complete sign-in right now. Please check server password configuration.',
        code: 'ENV_HASH_INVALID',
      });
      return;
    }

    const parsed = loginPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter your admin password.' });
      return;
    }

    try {
      const result = await authManager.verifyPassword(parsed.data.password);
      if (!result.valid || result.source === 'none') {
        const updated = authManager.recordFailedAttempt(ipKey);
        if (updated.locked) {
          res.setHeader('Retry-After', String(updated.retryAfterSeconds));
          res.status(429).json({
            error: 'Too many failed login attempts. Login is temporarily locked for 15 minutes.',
            code: 'LOCKED_OUT',
            retryAfterSeconds: updated.retryAfterSeconds,
          });
          return;
        }
        res.status(401).json({
          error: 'Invalid password. Please try again.',
          code: 'INVALID_PASSWORD',
          remainingAttempts: updated.remainingAttempts,
        });
        return;
      }

      authManager.clearFailedAttempts(ipKey);
      const { rawToken, session, ttlMs } = authManager.createSession(result.source);
      setSessionCookie(res, rawToken, ttlMs);
      store.addAuditLog('SIGN_IN', 'auth', 'primary-admin', 'Signed in via password authentication');

      res.json({
        authenticated: true,
        role: session.role,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt,
        credentialSource: result.source,
        envConfigured: result.source === 'env',
        adminLabel: 'Administrator',
      });
    } catch (err) {
      console.error('Login verification error:', err);
      res.status(500).json({ error: 'Unable to complete sign-in right now.' });
    }
  });

  app.post('/api/admin/auth/logout', authManager.requireAdminSession, csrfGuard, (req: SessionRequest, res) => {
    authManager.destroySession(req);
    clearSessionCookie(res);
    store.addAuditLog('SIGN_OUT', 'auth', 'primary-admin', 'Signed out of admin dashboard');
    res.json({ ok: true });
  });

  app.post(
    '/api/admin/auth/change-password',
    authManager.requireAdminSession,
    csrfGuard,
    async (req: SessionRequest, res) => {
      if (authManager.getEnvPasswordHash()) {
        res.status(400).json({
          error:
            'The admin password is managed via the ADMIN_PASSWORD_HASH server secret. Update that secret to change it.',
          code: 'MANAGED_BY_ENV',
        });
        return;
      }
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
        return;
      }
      const currentCheck = await authManager.verifyPassword(parsed.data.currentPassword);
      if (!currentCheck.valid) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      await authManager.updatePassword(parsed.data.newPassword);
      authManager.destroyAllSessionsExcept(req.adminSession?.idHash);
      store.addAuditLog('CHANGE_PASSWORD', 'auth', 'primary-admin', 'Updated admin password');
      res.json({ ok: true, message: 'Password updated. Other active sessions were signed out.' });
    },
  );

  app.get('/api/admin/status', authManager.requireAdminSession, (req: SessionRequest, res) => {
    const session = req.adminSession!;
    res.json({
      ok: true,
      role: session.role,
      expiresAt: session.expiresAt,
      credentialSource: session.credentialSource,
    });
  });

  // --- Public Portfolio, Sync Catch-Up & Contact Routes ---

  app.get('/api/portfolio/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const maintenanceInfo = store.getPublicMaintenanceInfo();
    res.json({
      ...store.getMeta(),
      maintenanceActive: maintenanceInfo.active,
    });
  });

  // Serverless-safe persisted event catch-up endpoint (strips admin-only events for unauthenticated callers)
  app.get('/api/portfolio/events', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawSince = Number(req.query.since ?? 0);
    const sinceVersion = Number.isFinite(rawSince) && rawSince >= 0 ? Math.floor(rawSince) : 0;
    const isAdmin = Boolean(authManager.getSessionFromRequest(req));
    const events = store.getSyncEventsSince(sinceVersion, isAdmin);
    const meta = store.getMeta();
    res.json({
      version: meta.version,
      updatedAt: meta.updatedAt,
      events,
    });
  });

  app.get('/api/portfolio', (req, res) => {
    const check = evaluateMaintenanceForRequest(req);
    if (check.blocked) {
      applyMaintenanceHeaders(res, check.info);
      res.status(503).json({
        error: check.info.message || 'Site is currently undergoing scheduled maintenance.',
        code: 'MAINTENANCE_MODE',
        maintenance: check.info,
      });
      return;
    }

    const { json, etag, version } = store.getPublicPortfolioPayload();
    res.setHeader('ETag', etag);
    res.setHeader('X-Portfolio-Version', String(version));
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.type('application/json').send(json);
  });

  app.get('/api/education', (req, res) => {
    const check = evaluateMaintenanceForRequest(req);
    if (check.blocked) {
      applyMaintenanceHeaders(res, check.info);
      res.status(503).json({
        error: check.info.message || 'Site is currently undergoing scheduled maintenance.',
        code: 'MAINTENANCE_MODE',
        maintenance: check.info,
      });
      return;
    }

    const items = store.getPublicEducation();
    const meta = store.getMeta();
    res.setHeader('X-Portfolio-Version', String(meta.version));
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({
      education: items,
      items,
      version: meta.version,
      updatedAt: meta.updatedAt,
    });
  });

  // Private draft preview endpoint
  app.get('/api/preview/:collection/:slug', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    const collection = String(req.params.collection);
    const slug = String(req.params.slug);
    if (collection !== 'projects' && collection !== 'blogPosts') {
      res.status(404).json({ error: 'Preview not supported for this resource.' });
      return;
    }

    const token = String(req.query.token || '');
    const tokenPayload = token ? verifyPreviewToken(token, collection) : null;
    const adminSession = authManager.getSessionFromRequest(req);

    if (!tokenPayload && !adminSession) {
      res.status(401).json({ error: 'A valid preview link or admin session is required.' });
      return;
    }

    const record = tokenPayload
      ? store.getRecordById(collection, tokenPayload.id)
      : store.getRecordBySlug(collection, slug);

    if (!record) {
      res.status(404).json({ error: 'Preview record not found.' });
      return;
    }

    if (tokenPayload && record.slug !== slug) {
      res.status(403).json({ error: 'Preview token does not match this item.' });
      return;
    }

    res.json({ item: record, isPreview: true });
  });

  app.get('/api/analytics/view/:collection/:slug', (req, res) => {
    const collection = String(req.params.collection);
    const slug = String(req.params.slug);
    if (collection !== 'projects' && collection !== 'blogPosts') {
      res.status(400).json({ error: 'Unsupported resource.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ views: store.getViewCount(collection, slug) });
  });

  const viewLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.post('/api/analytics/view', viewLimiter, (req, res) => {
    const collection = String(req.body?.collection || '');
    const slug = String(req.body?.slug || '').trim();
    if ((collection !== 'projects' && collection !== 'blogPosts') || !/^[a-z0-9-]{1,200}$/.test(slug)) {
      res.status(400).json({ error: 'Invalid view target.' });
      return;
    }
    const views = store.recordView(collection, slug);
    if (views === null) {
      res.status(404).json({ error: 'Published item not found.' });
      return;
    }
    res.json({ views });
  });

  // Public Education Analytics (automatically skips authenticated admin sessions)
  app.post('/api/analytics/education-event', viewLimiter, (req, res) => {
    if (authManager.getSessionFromRequest(req)) {
      res.json({ skipped: 'admin_session' });
      return;
    }
    const parsed = educationAnalyticsEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid education analytics event.' });
      return;
    }
    const snapshot = store.recordEducationEvent(parsed.data.eventType, parsed.data.entryId || undefined);
    if (!snapshot) {
      res.status(404).json({ error: 'Published education entry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/education/analytics', authManager.requireAdminSession, (_req, res) => {
    res.json(store.getEducationAnalytics());
  });

  app.post('/api/contact', contactLimiter, (req, res) => {
    const parsed = contactSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your form details.',
      });
      return;
    }

    const { website, elapsedMs, message } = parsed.data;
    if (website && website.trim().length > 0) {
      res.status(400).json({ error: 'Submission rejected by spam filter.' });
      return;
    }
    if (typeof elapsedMs === 'number' && elapsedMs < 1500) {
      res.status(400).json({ error: 'Please take a moment before submitting your message.' });
      return;
    }
    const urlMatches = message.match(/https?:\/\//gi) || [];
    if (urlMatches.length > 5) {
      res.status(400).json({ error: 'Message contains too many links.' });
      return;
    }

    const saved = store.createContactMessage({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
    res.status(201).json({ accepted: true, id: saved.id });
  });

  // --- Protected Admin CMS Routes ---

  app.get('/api/admin/overview', authManager.requireAdminSession, (_req, res) => {
    res.json(store.getOverview());
  });

  // Admin Maintenance Mode management
  app.get('/api/admin/maintenance', authManager.requireAdminSession, (_req, res) => {
    const state = store.getEvaluatedMaintenanceState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      config: store.getMaintenanceConfig(),
      state,
      history: store.getMaintenanceHistory(50),
    });
  });

  app.put('/api/admin/maintenance', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const parsed = maintenanceConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid maintenance settings.' });
      return;
    }
    try {
      const updated = store.saveMaintenanceConfig(parsed.data, 'Administrator');
      res.json(updated);
    } catch (err) {
      store.recordSystemError({
        source: 'maintenance',
        path: '/api/admin/maintenance',
        statusCode: 500,
        message: 'Failed to save maintenance configuration.',
      });
      console.error('Maintenance update error:', err);
      res.status(500).json({ error: 'Could not save maintenance settings.' });
    }
  });

  // Admin System Health monitoring (never exposes secrets, tokens, or env values)
  app.get('/api/admin/health', authManager.requireAdminSession, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const dbHealth = store.getDatabaseHealth();
    let storageWritable = false;
    let diskFiles = 0;
    let totalBytes = 0;
    try {
      fs.accessSync(uploadDir, fs.constants.R_OK | fs.constants.W_OK);
      storageWritable = true;
    } catch {
      storageWritable = false;
    }
    try {
      if (fs.existsSync(uploadDir)) {
        for (const name of fs.readdirSync(uploadDir)) {
          const fp = path.join(uploadDir, name);
          const stat = fs.statSync(fp);
          if (stat.isFile()) {
            diskFiles++;
            totalBytes += stat.size;
          }
        }
      }
    } catch {
      // keep zero counts
    }

    const publicPayload = store.getPublicPortfolioPayload();
    const maintConfig = store.getMaintenanceConfig();
    const maintState = store.getEvaluatedMaintenanceState();
    const mediaList = store.listCollection('mediaFiles', false, 300) as Array<{ storageType?: string }>;
    const trackedFiles = mediaList.filter((m) => m.storageType === 'local_server').length;

    const snapshot: SystemHealthSnapshot = {
      checkedAt: new Date().toISOString(),
      runtimeMode: isServerless ? 'serverless' : 'persistent',
      storageWarning,
      api: {
        ok: true,
        uptimeSeconds: Math.round(process.uptime()),
        nodeVersion: process.version,
      },
      database: {
        ok: dbHealth.ok,
        engine: dbHealth.engine,
        version: dbHealth.version,
        lastUpdatedAt: dbHealth.lastUpdatedAt,
        writable: dbHealth.writable,
        recordCount: dbHealth.recordCount,
        sizeBytes: dbHealth.sizeBytes,
      },
      storage: {
        ok: storageWritable,
        writable: storageWritable,
        trackedFiles,
        diskFiles,
        totalBytes,
        warning: storageWarning,
      },
      realtime: {
        ok: true,
        transport: isServerless ? 'HTTP Version Catch-Up + BroadcastChannel' : 'SSE + Catch-Up + BroadcastChannel',
        connectedSseClients: syncBus.getClientCount(),
        latestVersion: dbHealth.version,
        persistedEventCount: dbHealth.persistedEventCount,
        lastSyncEvent: store.getLastSyncEvent(true),
      },
      publicApi: {
        ok: publicPayload.json.length > 0,
        etag: publicPayload.etag,
        version: publicPayload.version,
        payloadBytes: Buffer.byteLength(publicPayload.json, 'utf8'),
      },
      maintenance: {
        active: maintState.active,
        mode: maintState.mode,
        manualEnabled: maintConfig.enabled,
        scheduleEnabled: maintConfig.scheduleEnabled,
        scheduledStartAt: maintConfig.scheduledStartAt,
        scheduledEndAt: maintConfig.scheduledEndAt,
        allowAdminAccess: maintConfig.allowAdminAccess,
        allowedIpCount: maintConfig.allowedIps.length,
        updatedAt: maintConfig.updatedAt,
      },
      recentErrors: store.getSystemErrors(),
    };

    res.json(snapshot);
  });

  app.post('/api/admin/health/clear-errors', authManager.requireAdminSession, csrfGuard, (_req, res) => {
    store.clearSystemErrors();
    res.json({ ok: true });
  });

  app.post('/api/admin/seed', authManager.requireAdminSession, csrfGuard, (_req, res) => {
    const count = store.seedStarterContent();
    res.json({ ok: true, count });
  });

  app.post('/api/admin/preview-token', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const collection = String(req.body?.collection || '');
    const id = String(req.body?.id || '');
    if ((collection !== 'projects' && collection !== 'blogPosts') || !isSafeRecordId(id)) {
      res.status(400).json({ error: 'Invalid preview target.' });
      return;
    }
    const record = store.getRecordById(collection, id);
    if (!record) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }
    const { token, expiresAt } = signPreviewToken(collection, id);
    const routePrefix = collection === 'projects' ? '/projects' : '/blog';
    const previewPath = `${routePrefix}/${encodeURIComponent(record.slug)}?preview=${encodeURIComponent(token)}`;
    res.json({ token, previewPath, expiresAt, slug: record.slug, status: record.status });
  });

  app.get('/api/admin/backup', authManager.requireAdminSession, (_req, res) => {
    const snapshot = store.exportSnapshot();
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="portfolio-backup-${dateStamp}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify(snapshot, null, 2));
  });

  app.post(
    '/api/admin/restore',
    express.json({ limit: '2mb' }),
    authManager.requireAdminSession,
    csrfGuard,
    (req, res) => {
      const parsed = backupRestoreSchema.safeParse(req.body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        res.status(400).json({
          error: `Invalid backup file: ${firstIssue ? `${firstIssue.path.join('.')} — ${firstIssue.message}` : 'Schema mismatch.'}`,
        });
        return;
      }
      try {
        const result = store.restoreSnapshot(
          parsed.data as unknown as Parameters<typeof store.restoreSnapshot>[0],
        );
        res.json({ ok: true, ...result });
      } catch (err) {
        store.recordSystemError({
          source: 'api',
          path: '/api/admin/restore',
          statusCode: 500,
          message: 'Failed to restore database snapshot.',
        });
        console.error('Backup restore error:', err);
        res.status(500).json({ error: 'Failed to restore database snapshot.' });
      }
    },
  );

  app.get('/api/admin/profile', authManager.requireAdminSession, (_req, res) => {
    res.json(store.getProfile());
  });

  app.put('/api/admin/profile', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      return;
    }
    res.json(store.saveProfile(parsed.data));
  });

  app.get('/api/admin/settings', authManager.requireAdminSession, (_req, res) => {
    res.json(store.getSettings());
  });

  app.put('/api/admin/settings', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const parsed = websiteSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings data.' });
      return;
    }
    res.json(store.saveSettings(parsed.data));
  });

  // --- Admin Branding & Upload Settings ---

  app.get('/api/admin/branding', authManager.requireAdminSession, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(store.getBrandingSettings());
  });

  app.put('/api/admin/branding', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const parsed = brandingSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid branding data.' });
      return;
    }
    res.json(store.saveBrandingSettings(parsed.data));
  });

  app.get('/api/admin/upload-settings', authManager.requireAdminSession, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(store.getUploadSettings());
  });

  app.put('/api/admin/upload-settings', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const parsed = uploadSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid upload settings.' });
      return;
    }
    res.json(store.saveUploadSettings(parsed.data));
  });

  // --- Admin SEO Command Center Routes ---

  app.get('/api/admin/seo/audit', authManager.requireAdminSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const baseUrl = resolveCanonicalBaseUrl(req);
    res.json(store.getSeoAuditReport(baseUrl));
  });

  app.get('/api/admin/seo/program-showcases', authManager.requireAdminSession, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(store.getProgramShowcases());
  });

  app.put('/api/admin/seo/program-showcases/:key', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const key = String(req.params.key) as ProgramShowcaseKey;
    if (key !== 'googleProductExpert' && key !== 'microsoftStudentAmbassador') {
      res.status(404).json({ error: 'Unknown program showcase.' });
      return;
    }
    const parsed = programShowcaseSchema.safeParse({ ...(req.body || {}), key });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid program showcase data.' });
      return;
    }
    res.json(store.saveProgramShowcase(key, parsed.data));
  });

  app.get('/api/admin/collections/:name', authManager.requireAdminSession, (req, res) => {
    const name = String(req.params.name) as ManagedCollectionName;
    if (!READABLE_COLLECTIONS.has(name)) {
      res.status(404).json({ error: 'Unknown collection.' });
      return;
    }
    const orderByCreated = req.query.orderBy === 'createdAt';
    const limit = Number(req.query.limit || 100);
    res.json({ items: store.listCollection(name, orderByCreated, Number.isFinite(limit) ? limit : 100) });
  });

  app.post('/api/admin/collections/:name', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const name = String(req.params.name);
    const schema = CONTENT_SCHEMA_MAP[name];
    if (!schema) {
      res.status(404).json({ error: 'Collection does not support creation.' });
      return;
    }
    const parsed = schema.safeParse(req.body?.data ?? req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid record data.' });
      return;
    }
    const label = String(req.body?.label || name).slice(0, 160);
    try {
      const created = store.createContent(
        name as Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
        parsed.data as Record<string, unknown>,
        label,
      );
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof ConflictError) {
        res.status(409).json({ error: err.message, code: 'DUPLICATE_RECORD' });
        return;
      }
      throw err;
    }
  });

  app.put('/api/admin/collections/:name/:id', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const name = String(req.params.name);
    const id = String(req.params.id);
    const schema = CONTENT_SCHEMA_MAP[name];
    if (!schema || !isSafeRecordId(id)) {
      res.status(400).json({ error: 'Invalid collection or record ID.' });
      return;
    }
    const parsed = schema.safeParse(req.body?.data ?? req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid record data.' });
      return;
    }
    const label = String(req.body?.label || id).slice(0, 160);
    try {
      const updated = store.updateContent(
        name as Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
        id,
        parsed.data as Record<string, unknown>,
        label,
      );
      if (!updated) {
        res.status(404).json({ error: 'Record not found.' });
        return;
      }
      res.json(updated);
    } catch (err) {
      if (err instanceof ConflictError) {
        res.status(409).json({ error: err.message, code: 'DUPLICATE_RECORD' });
        return;
      }
      throw err;
    }
  });

  app.patch('/api/admin/collections/:name/:id/status', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const name = String(req.params.name);
    const id = String(req.params.id);
    if (
      !CONTENT_SCHEMA_MAP[name] ||
      name === 'blogCategories' ||
      name === 'pageSettings' ||
      name === 'navigationSettings' ||
      !isSafeRecordId(id)
    ) {
      res.status(400).json({ error: 'Status updates are not supported for this resource.' });
      return;
    }
    const parsedStatus = contentStatusSchema.safeParse(req.body?.status);
    if (!parsedStatus.success) {
      res.status(400).json({ error: 'Invalid publishing status.' });
      return;
    }
    const label = String(req.body?.label || `${id} → ${parsedStatus.data}`).slice(0, 160);
    const updated = store.updateContent(
      name as Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
      id,
      { status: parsedStatus.data },
      label,
      true,
    );
    if (!updated) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/admin/collections/:name/reorder', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const name = String(req.params.name);
    const sortable: SortableCollectionName[] = [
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
    ];
    if (!sortable.includes(name as SortableCollectionName)) {
      res.status(400).json({ error: 'Reordering is not supported for this collection.' });
      return;
    }
    const orderedIds = Array.isArray(req.body?.orderedIds)
      ? req.body.orderedIds.filter((x: unknown): x is string => typeof x === 'string' && isSafeRecordId(x))
      : [];
    if (orderedIds.length === 0) {
      res.status(400).json({ error: 'No valid IDs provided.' });
      return;
    }
    const changed = store.reorderCollection(name as SortableCollectionName, orderedIds);
    res.json({ ok: true, changed });
  });

  app.delete('/api/admin/collections/:name/:id', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const name = String(req.params.name) as ManagedCollectionName;
    const id = String(req.params.id);
    if (!READABLE_COLLECTIONS.has(name) || name === 'auditLogs' || !isSafeRecordId(id)) {
      res.status(400).json({ error: 'Deletion not allowed for this resource.' });
      return;
    }
    if (name === 'pageSettings') {
      const existingPages = store.listCollection('pageSettings', false, 200) as Array<{
        id?: string;
        isSystemProtected?: boolean;
        slug?: string;
      }>;
      const target = existingPages.find((p) => p.id === id);
      if (target?.isSystemProtected || target?.slug === '/' || target?.slug === '/contact' || target?.slug === '/admin') {
        res.status(403).json({ error: 'Essential system routes cannot be deleted.' });
        return;
      }
    }
    // Reference check before deleting media assets unless force=true is explicitly passed
    if (name === 'mediaFiles' && req.query.force !== 'true') {
      const targetMedia = store.getMediaFileById(id);
      if (targetMedia) {
        const usage = store.getMediaUsage(targetMedia.url);
        if (usage.length > 0) {
          res.status(409).json({
            error: `This file is currently used in ${usage.length} place(s). Remove those references or confirm forced deletion.`,
            code: 'MEDIA_IN_USE',
            usage,
          });
          return;
        }
      }
    }
    const label = String(req.query.label || id).slice(0, 160);
    const result = store.deleteContent(name, id, label);
    if (!result.deleted) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }
    if (name === 'mediaFiles' && result.removedItem?.storageType === 'local_server') {
      const filename = String(result.removedItem.filename || '');
      const filePath = safeResolveUpload(filename);
      if (filePath && fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore cleanup error
        }
      }
    }
    res.json({ deleted: true });
  });

  app.put('/api/admin/contact-messages/:id', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const id = String(req.params.id);
    if (!isSafeRecordId(id)) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    const parsed = contactUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }
    const updated = store.updateContactMessage(id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json(updated);
  });

  app.put('/api/admin/notifications/:id', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const id = String(req.params.id);
    if (!isSafeRecordId(id)) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    const parsed = notificationUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid notification update.' });
      return;
    }
    const updated = store.markNotificationRead(id, parsed.data.isRead);
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/admin/media/cleanup', authManager.requireAdminSession, csrfGuard, (_req, res) => {
    const result = store.cleanupOrphanedMedia(uploadDir, safeResolveUpload);
    res.json({ ok: true, ...result });
  });

  app.get('/api/admin/media/:id/usage', authManager.requireAdminSession, (req, res) => {
    const id = String(req.params.id);
    if (!isSafeRecordId(id)) {
      res.status(400).json({ error: 'Invalid media ID.' });
      return;
    }
    const media = store.getMediaFileById(id);
    if (!media) {
      res.status(404).json({ error: 'Media record not found.' });
      return;
    }
    res.json({ id, url: media.url, usage: store.getMediaUsage(media.url) });
  });

  app.put('/api/admin/media/:id', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const id = String(req.params.id);
    if (!isSafeRecordId(id)) {
      res.status(400).json({ error: 'Invalid media ID.' });
      return;
    }
    const parsed = mediaMetadataUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid metadata update.' });
      return;
    }
    const updated = store.updateMediaFileMetadata(id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Media record not found.' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/admin/media/external', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const parsed = externalMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid media link.' });
      return;
    }
    const created = store.addMediaFile({
      filename: parsed.data.originalName,
      originalName: parsed.data.originalName,
      mimeType: parsed.data.mimeType,
      sizeBytes: 0,
      url: parsed.data.url,
      category: parsed.data.category,
      altText: parsed.data.altText,
      title: parsed.data.title || '',
      description: parsed.data.description || '',
      storageType: 'external_url',
    });
    res.status(201).json(created);
  });

  const validateAndPrepareUpload = (
    file: Express.Multer.File,
  ): { ok: true; buffer: Buffer; filename: string; safeExt: string; destination: string } | { ok: false; status: number; error: string } => {
    const policy = store.getUploadSettings();
    const isImg = isImageMimeType(file.mimetype);
    const allowedExts = ALLOWED_MIME_EXTENSIONS.get(file.mimetype);

    if (!allowedExts) {
      return {
        ok: false,
        status: 415,
        error: 'Unsupported file type. Allowed: PNG, JPG, WEBP, GIF, AVIF, SVG, PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT.',
      };
    }

    if (file.mimetype === 'image/svg+xml' && !policy.allowSvg) {
      return { ok: false, status: 403, error: 'SVG uploads are currently disabled in Upload Settings.' };
    }
    if (!isImg && !policy.allowDocuments) {
      return { ok: false, status: 403, error: 'Document uploads are currently disabled in Upload Settings.' };
    }
    if (isImg && !policy.allowedImageTypes.includes(file.mimetype)) {
      return { ok: false, status: 415, error: `${file.mimetype} is disabled in Upload Settings.` };
    }
    if (!isImg && !policy.allowedDocumentTypes.includes(file.mimetype)) {
      return { ok: false, status: 415, error: `${file.mimetype} is disabled in Upload Settings.` };
    }

    const maxBytes = (isImg ? policy.maxImageSizeMb : policy.maxDocumentSizeMb) * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: `File exceeds the ${isImg ? policy.maxImageSizeMb : policy.maxDocumentSizeMb} MB limit for ${isImg ? 'images' : 'documents'}.`,
      };
    }

    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const safeExt = allowedExts.includes(rawExt) ? rawExt : allowedExts[0];

    if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
      return { ok: false, status: 400, error: 'File content does not match its declared type.' };
    }

    let finalBuffer = file.buffer;
    if (file.mimetype === 'image/svg+xml') {
      const sanitized = sanitizeSvgBuffer(file.buffer);
      if (!sanitized.ok) {
        return { ok: false, status: 400, error: sanitized.reason };
      }
      finalBuffer = sanitized.buffer;
    }

    const filename = `${crypto.randomUUID()}${safeExt}`;
    const destination = safeResolveUpload(filename);
    if (!destination) {
      return { ok: false, status: 400, error: 'Invalid upload destination.' };
    }
    return { ok: true, buffer: finalBuffer, filename, safeExt, destination };
  };

  app.post(
    '/api/media/upload',
    uploadLimiter,
    authManager.requireAdminSession,
    csrfGuard,
    upload.single('file'),
    (req: SessionRequest, res) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file provided.' });
        return;
      }

      const prepared = validateAndPrepareUpload(file);
      if (!prepared.ok) {
        res.status(prepared.status).json({ error: prepared.error });
        return;
      }

      const parsedCat = mediaCategorySchema.safeParse(String(req.body?.category || 'general'));
      const category = parsedCat.success ? parsedCat.data : 'general';
      const altText = String(req.body?.altText || '').slice(0, 240);
      const title = String(req.body?.title || '').slice(0, 160);
      const description = String(req.body?.description || '').slice(0, 600);

      try {
        fs.writeFileSync(prepared.destination, prepared.buffer, { flag: 'wx' });
        const record = store.addMediaFile({
          filename: prepared.filename,
          originalName: path.basename(file.originalname || prepared.filename).slice(0, 180),
          mimeType: file.mimetype,
          sizeBytes: prepared.buffer.length,
          url: `/api/media/file/${prepared.filename}`,
          category,
          altText,
          title,
          description,
          storageType: 'local_server',
        });
        res.status(201).json(record);
      } catch (err) {
        store.recordSystemError({
          source: 'storage',
          path: '/api/media/upload',
          statusCode: 500,
          message: 'Failed to store uploaded file.',
        });
        console.error('Media write error:', err);
        res.status(500).json({ error: 'Failed to store uploaded file.' });
      }
    },
  );

  app.post(
    '/api/admin/media/:id/replace',
    uploadLimiter,
    authManager.requireAdminSession,
    csrfGuard,
    upload.single('file'),
    (req: SessionRequest, res) => {
      const id = String(req.params.id);
      if (!isSafeRecordId(id)) {
        res.status(400).json({ error: 'Invalid media ID.' });
        return;
      }
      if (!store.getMediaFileById(id)) {
        res.status(404).json({ error: 'Media record not found.' });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No replacement file provided.' });
        return;
      }
      const prepared = validateAndPrepareUpload(file);
      if (!prepared.ok) {
        res.status(prepared.status).json({ error: prepared.error });
        return;
      }
      try {
        fs.writeFileSync(prepared.destination, prepared.buffer, { flag: 'wx' });
        const replaced = store.replaceMediaFile(id, {
          filename: prepared.filename,
          originalName: path.basename(file.originalname || prepared.filename).slice(0, 180),
          mimeType: file.mimetype,
          sizeBytes: prepared.buffer.length,
          url: `/api/media/file/${prepared.filename}`,
        });
        if (!replaced) {
          if (fs.existsSync(prepared.destination)) fs.unlinkSync(prepared.destination);
          res.status(404).json({ error: 'Media record not found.' });
          return;
        }
        if (replaced.oldFilename) {
          const oldPath = safeResolveUpload(replaced.oldFilename);
          if (oldPath && fs.existsSync(oldPath)) {
            try {
              fs.unlinkSync(oldPath);
            } catch {
              // ignore old file unlink issue
            }
          }
        }
        res.json(replaced.updated);
      } catch (err) {
        console.error('Media replace error:', err);
        res.status(500).json({ error: 'Failed to replace media file.' });
      }
    },
  );

  app.get('/api/media/file/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    const filePath = safeResolveUpload(filename);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    // Enforce privacy for unpublished / private academic documents
    const isPrivateEduDoc = store.isStrictlyPrivateEducationMedia(filename);
    if (isPrivateEduDoc && !authManager.getSessionFromRequest(req)) {
      res.status(403).json({ error: 'This academic document is private.' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isImage = INLINE_IMAGE_EXTENSIONS.has(ext);
    const isSvg = ext === '.svg';
    const isPdfInline = ext === '.pdf' && req.query.inline === '1';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', isPrivateEduDoc ? 'private, no-store' : 'public, max-age=86400');
    if (isSvg) {
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.type('image/svg+xml');
    }
    res.setHeader(
      'Content-Disposition',
      isImage || isPdfInline ? `inline; filename="${filename}"` : `attachment; filename="${filename}"`,
    );
    res.sendFile(filePath);
  });

  app.delete('/api/media/file/:filename', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const filename = String(req.params.filename || '');
    const filePath = safeResolveUpload(filename);
    if (!filePath) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    if (req.query.force !== 'true') {
      const usage = store.getMediaUsage(filename);
      if (usage.length > 0) {
        res.status(409).json({
          error: `This file is referenced in ${usage.length} place(s).`,
          code: 'MEDIA_IN_USE',
          usage,
        });
        return;
      }
    }
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        store.recordSystemError({
          source: 'storage',
          path: '/api/media/file',
          statusCode: 500,
          message: 'Could not delete uploaded file.',
        });
        console.error('Media delete error:', err);
        res.status(500).json({ error: 'Could not delete file.' });
        return;
      }
    }
    res.json({ deleted: true });
  });

  // Google Search Console HTML file verification route (serves exact configured filename only)
  app.get(/^\/(google[a-zA-Z0-9_-]{6,80}\.html)$/, (req, res) => {
    const requested = req.params[0];
    const configured = store.getSettings().googleSiteVerificationFile?.trim() || '';
    if (!configured || requested !== configured) {
      res.status(404).type('text/plain').send('Not found');
      return;
    }
    res
      .setHeader('Cache-Control', 'public, max-age=300')
      .type('text/html; charset=utf-8')
      .send(`google-site-verification: ${configured}`);
  });

  // Dynamic robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveCanonicalBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    );
  });

  // Dynamic sitemap.xml (excludes /admin, drafts, archived, disabled, noindex pages; 503 during maintenance)
  app.get('/sitemap.xml', (req, res) => {
    const maint = store.getEvaluatedMaintenanceState();
    if (maint.active) {
      const info = store.getPublicMaintenanceInfo();
      applyMaintenanceHeaders(res, info);
      res.status(503).type('text/plain').send('Sitemap temporarily unavailable during scheduled maintenance.');
      return;
    }
    const baseUrl = resolveCanonicalBaseUrl(req);
    const settings = store.getSettings();
    const indexable = settings.defaultRobotsIndex !== false;
    const baseRoutes = store.getEnabledPageRoutes();
    const projectRoutes = indexable ? store.getPublishedProjectSlugs().map((slug) => `/projects/${slug}`) : [];
    const blogRoutes =
      indexable && settings.showBlog !== false
        ? store.getPublishedBlogSlugs().map((slug) => `/blog/${slug}`)
        : [];
    const routes = Array.from(new Set([...baseRoutes, ...projectRoutes, ...blogRoutes]));
    const lastmod = new Date().toISOString().split('T')[0];
    const urls = routes
      .map(
        (route) =>
          `  <url>\n    <loc>${escapeXml(baseUrl + route)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${route === '/' || route.startsWith('/blog') || route.startsWith('/projects') ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${route === '/' ? '1.0' : route === '/about' || route === '/google-product-expert' || route === '/microsoft-student-ambassador' ? '0.9' : '0.8'}</priority>\n  </url>`,
      )
      .join('\n');

    res
      .setHeader('Cache-Control', 'no-cache, must-revalidate')
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
      );
  });

  // Dynamic RSS 2.0 feed
  app.get('/rss.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const profile = store.getProfile();
    const settings = store.getSettings();
    const posts = store.getPublishedBlogPosts();
    const itemsXml = posts
      .map((post) => {
        const url = `${baseUrl}/blog/${encodeURIComponent(post.slug)}`;
        const pubDate = post.publishedAt ? new Date(`${post.publishedAt}T00:00:00Z`).toUTCString() : new Date().toUTCString();
        return [
          '    <item>',
          `      <title>${escapeXml(post.title)}</title>`,
          `      <link>${escapeXml(url)}</link>`,
          `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
          `      <description>${escapeXml(post.excerpt)}</description>`,
          `      <category>${escapeXml(post.categoryName)}</category>`,
          `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
          '    </item>',
        ].join('\n');
      })
      .join('\n');

    const rss = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      '  <channel>',
      `    <title>${escapeXml(`${profile.fullName} — Technical Writing`)}</title>`,
      `    <link>${escapeXml(`${baseUrl}/blog`)}</link>`,
      `    <description>${escapeXml(settings.metaDescription || profile.shortBio)}</description>`,
      '    <language>en</language>',
      `    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
      itemsXml,
      '  </channel>',
      '</rss>',
    ].join('\n');

    res
      .setHeader('Cache-Control', 'no-cache, must-revalidate')
      .type('application/rss+xml')
      .send(rss);
  });

  function attachErrorHandler(): void {
    app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: `File exceeds the ${MAX_UPLOAD_MB} MB upload limit.` });
          return;
        }
        res.status(400).json({ error: 'Invalid upload request.' });
        return;
      }
      if (err instanceof Error && err.message === 'Origin not allowed by CORS') {
        res.status(403).json({ error: 'Origin not allowed.' });
        return;
      }
      if (res.headersSent) {
        return next(err);
      }
      store.recordSystemError({
        source: 'server',
        path: req.path || '/',
        statusCode: 500,
        message: err instanceof Error ? err.message : 'Internal server error',
      });
      console.error('Unhandled server error:', err);
      res.status(500).json({ error: 'Internal server error.' });
    });
  }

  return {
    app,
    store,
    authManager,
    allowedOrigins,
    resolveCanonicalBaseUrl,
    handleRedirectRules,
    evaluateMaintenanceForRequest,
    applyMaintenanceHeaders,
    attachErrorHandler,
  };
}
