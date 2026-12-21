import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  contactSubmissionSchema,
  profileSchema,
  websiteSettingsSchema,
  experienceSchema,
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
} from './src/shared/validation.ts';
import {
  AdminAuthManager,
  setSessionCookie,
  clearSessionCookie,
  isSameOriginRequest,
  type SessionRequest,
} from './server/auth.ts';
import {
  PortfolioStore,
  ConflictError,
  type ManagedCollectionName,
  type SortableCollectionName,
} from './server/store.ts';
import { syncBus } from './server/syncBus.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || '.data');
const UPLOAD_DIR = path.resolve(__dirname, process.env.UPLOAD_DIR || 'uploads');
const MAX_UPLOAD_MB = Math.min(Math.max(Number(process.env.MAX_UPLOAD_MB || 5), 1), 10);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const authManager = new AdminAuthManager(DATA_DIR);
const store = new PortfolioStore(DATA_DIR);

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

const PREVIEW_KEY = process.env.PREVIEW_TOKEN_SECRET || loadOrCreatePreviewKey(DATA_DIR);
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

const backupRestoreSchema = z.object({
  profile: profileSchema,
  settings: websiteSettingsSchema,
  experiences: z.array(experienceSchema.passthrough()).max(200),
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
  contactMessages: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
  mediaFiles: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
});

function escapeHtml(raw: string): string {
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

function injectSeoMeta(
  html: string,
  meta: { title: string; description: string; ogImage: string; canonicalUrl: string; ogType: 'website' | 'article' },
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeUrl = escapeHtml(meta.canonicalUrl);
  const safeImg = meta.ogImage ? escapeHtml(meta.ogImage) : '';

  let next = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${meta.ogType}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`,
    );

  const extraTags: string[] = [`<link rel="canonical" href="${safeUrl}" />`, `<meta property="og:url" content="${safeUrl}" />`];
  if (safeImg) {
    extraTags.push(`<meta property="og:image" content="${safeImg}" />`);
    extraTags.push(`<meta name="twitter:image" content="${safeImg}" />`);
  }
  return next.replace('</head>', `    ${extraTags.join('\n    ')}\n  </head>`);
}

const ALLOWED_MIME_EXTENSIONS = new Map<string, string[]>([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
  ['image/gif', ['.gif']],
  ['application/pdf', ['.pdf']],
]);

const READABLE_COLLECTIONS = new Set<ManagedCollectionName>([
  'experiences',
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
  'contactMessages',
  'mediaFiles',
  'notifications',
  'auditLogs',
]);

const CONTENT_SCHEMA_MAP: Record<string, z.ZodTypeAny> = {
  experiences: experienceSchema,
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
  category: z
    .enum([
      'profile',
      'project',
      'certificate',
      'blog',
      'service',
      'speaker',
      'client',
      'startup',
      'team',
      'general',
    ])
    .default('general'),
  altText: z.string().trim().max(240).optional().default(''),
});

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // ignore invalid APP_URL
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

function safeResolveUpload(filename: string): string | null {
  if (!/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp|gif|pdf)$/.test(filename)) {
    return null;
  }
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function isSafeRecordId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

async function startServer() {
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
    max: 400,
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

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const meta = store.getMeta();
    res.json({ ok: true, version: meta.version, timestamp: new Date().toISOString() });
  });

  // --- Password-Only Admin Authentication Routes ---

  // Check current HTTP-only session cookie & whether initial setup is needed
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

  // One-time first-run password setup (only available when ADMIN_PASSWORD_HASH is unset and no hash is saved yet)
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
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid password.',
      });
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
      console.error('Admin setup error:', err);
      res.status(500).json({ error: 'Could not configure admin password.' });
    }
  });

  // Password-only login (rate limited + IP lockout after 5 consecutive failures)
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
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please enter your admin password.',
      });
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

  // Logout (invalidates server-side session and clears HTTP-only cookie)
  app.post('/api/admin/auth/logout', authManager.requireAdminSession, csrfGuard, (req: SessionRequest, res) => {
    authManager.destroySession(req);
    clearSessionCookie(res);
    store.addAuditLog('SIGN_OUT', 'auth', 'primary-admin', 'Signed out of admin dashboard');
    res.json({ ok: true });
  });

  // Change password (only when not overridden by ADMIN_PASSWORD_HASH env variable)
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

  // Protected admin verification check endpoint
  app.get('/api/admin/status', authManager.requireAdminSession, (req: SessionRequest, res) => {
    const session = req.adminSession!;
    res.json({
      ok: true,
      role: session.role,
      expiresAt: session.expiresAt,
      credentialSource: session.credentialSource,
    });
  });

  // --- Public Portfolio & Contact Routes ---

  app.get('/api/portfolio/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(store.getMeta());
  });

  app.get('/api/portfolio', (req, res) => {
    const { json, etag, version } = store.getPublicPortfolioPayload();
    res.setHeader('ETag', etag);
    res.setHeader('X-Portfolio-Version', String(version));
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.type('application/json').send(json);
  });

  // Private draft preview endpoint (requires valid signed preview token OR authenticated admin cookie)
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

  // Anonymous, privacy-friendly view counter for published projects & articles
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

  app.post('/api/admin/seed', authManager.requireAdminSession, csrfGuard, (_req, res) => {
    const count = store.seedStarterContent();
    res.json({ ok: true, count });
  });

  // Generate short-lived signed draft preview URL for a project or blog post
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

  // Download full database JSON backup snapshot
  app.get('/api/admin/backup', authManager.requireAdminSession, (_req, res) => {
    const snapshot = store.exportSnapshot();
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="portfolio-backup-${dateStamp}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify(snapshot, null, 2));
  });

  // Restore full database JSON backup snapshot (up to 2 MB)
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
    const label = String(req.query.label || id).slice(0, 160);
    const result = store.deleteContent(name, id, label);
    if (!result.deleted) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }
    // Clean up local uploaded media file if deleting a mediaFiles record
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
    const result = store.cleanupOrphanedMedia(UPLOAD_DIR, safeResolveUpload);
    res.json({ ok: true, ...result });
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
      storageType: 'external_url',
    });
    res.status(201).json(created);
  });

  // Validated file upload endpoint (Admin session + CSRF)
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

      const allowedExts = ALLOWED_MIME_EXTENSIONS.get(file.mimetype);
      if (!allowedExts) {
        res.status(415).json({
          error: 'Unsupported file type. Allowed formats: JPG, PNG, WEBP, GIF, and PDF.',
        });
        return;
      }

      const rawExt = path.extname(file.originalname || '').toLowerCase();
      const safeExt = allowedExts.includes(rawExt) ? rawExt : allowedExts[0];

      if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
        res.status(400).json({ error: 'File content does not match its declared type.' });
        return;
      }

      const filename = `${crypto.randomUUID()}${safeExt}`;
      const destination = safeResolveUpload(filename);
      if (!destination) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      const categoryRaw = String(req.body?.category || 'general');
      const allowedMediaCats = [
        'profile',
        'project',
        'certificate',
        'blog',
        'service',
        'speaker',
        'client',
        'startup',
        'team',
        'general',
      ];
      const category = allowedMediaCats.includes(categoryRaw)
        ? (categoryRaw as
            | 'profile'
            | 'project'
            | 'certificate'
            | 'blog'
            | 'service'
            | 'speaker'
            | 'client'
            | 'startup'
            | 'team'
            | 'general')
        : 'general';
      const altText = String(req.body?.altText || '').slice(0, 240);

      try {
        fs.writeFileSync(destination, file.buffer, { flag: 'wx' });
        const record = store.addMediaFile({
          filename,
          originalName: path.basename(file.originalname || filename).slice(0, 180),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          url: `/api/media/file/${filename}`,
          category,
          altText,
          storageType: 'local_server',
        });
        res.status(201).json(record);
      } catch (err) {
        console.error('Media write error:', err);
        res.status(500).json({ error: 'Failed to store uploaded file.' });
      }
    },
  );

  // Serve uploaded files with strict path confinement and safe headers
  app.get('/api/media/file/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    const filePath = safeResolveUpload(filename);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isPdf = ext === '.pdf';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader(
      'Content-Disposition',
      isPdf ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
    );
    res.sendFile(filePath);
  });

  // Delete uploaded file (Admin session + CSRF)
  app.delete('/api/media/file/:filename', authManager.requireAdminSession, csrfGuard, (req, res) => {
    const filename = String(req.params.filename || '');
    const filePath = safeResolveUpload(filename);
    if (!filePath) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Media delete error:', err);
        res.status(500).json({ error: 'Could not delete file.' });
        return;
      }
    }
    res.json({ deleted: true });
  });

  // Dynamic robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml`,
      ].join('\n'),
    );
  });

  // Dynamic sitemap.xml
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const blogRoutes = store.getPublishedBlogSlugs().map((slug) => `/blog/${slug}`);
    const projectRoutes = store.getPublishedProjectSlugs().map((slug) => `/projects/${slug}`);
    const baseRoutes = store.getEnabledPageRoutes();
    const routes = Array.from(new Set([...baseRoutes, ...projectRoutes, ...blogRoutes]));
    const lastmod = new Date().toISOString().split('T')[0];
    const urls = routes
      .map(
        (route) =>
          `  <url>\n    <loc>${baseUrl}${route}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${route === '/' || route.startsWith('/blog') || route.startsWith('/projects') ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${route === '/' ? '1.0' : '0.8'}</priority>\n  </url>`,
      )
      .join('\n');

    res
      .setHeader('Cache-Control', 'no-cache, must-revalidate')
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
      );
  });

  // Dynamic RSS 2.0 feed for published blog posts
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

  // API error handler (never leaks stack traces)
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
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
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  const isPublicHtmlRoute = (p: string): boolean =>
    p === '/' ||
    /^\/(about|services|experience|speaking|pricing|clients|certificates|certifications|coding-profiles|startups|team|projects|skills|community|blog|contact)(\/[^.]+)?$/.test(
      p,
    );

  // Mount Vite dev middleware or serve static production build with SSR OpenGraph injection
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || !isPublicHtmlRoute(req.path)) {
        return next();
      }
      try {
        const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
        const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const withMeta = injectSeoMeta(transformed, store.getSeoMetaForPath(req.path, baseUrl));
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(withMeta);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/admin')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(indexHtml);
        return;
      }
      const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const withMeta = injectSeoMeta(indexHtml, store.getSeoMetaForPath(req.path, baseUrl));
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(withMeta);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
