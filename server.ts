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
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json';
import { contactSubmissionSchema } from './src/shared/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOAD_DIR = path.resolve(__dirname, process.env.UPLOAD_DIR || 'uploads');
const MAX_UPLOAD_MB = Math.min(Math.max(Number(process.env.MAX_UPLOAD_MB || 5), 1), 10);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const PRIMARY_ADMIN_EMAIL = (process.env.PRIMARY_ADMIN_EMAIL || 'sahil265064@gmail.com')
  .trim()
  .toLowerCase();

function normalizeEmail(email: string | undefined | null): string {
  return (email || '').trim().toLowerCase();
}

function isPrimaryOwnerToken(decoded: DecodedIdToken): boolean {
  return Boolean(decoded.email_verified) && normalizeEmail(decoded.email) === PRIMARY_ADMIN_EMAIL;
}

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Initialize Firebase Admin for cryptographic ID token verification (requires zero IAM)
const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({
        projectId: firebaseConfig.projectId,
      });
const adminAuth = getAuth(adminApp);

interface AuthRequest extends Request {
  authUser?: DecodedIdToken;
}

const ALLOWED_MIME_EXTENSIONS = new Map<string, string[]>([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
  ['image/gif', ['.gif']],
  ['application/pdf', ['.pdf']],
]);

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

async function requireVerifiedUser(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.', code: 'TOKEN_MISSING' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.', code: 'TOKEN_MISSING' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'Please verify your email address before signing in to the admin dashboard.',
        code: 'EMAIL_UNVERIFIED',
      });
      return;
    }
    req.authUser = decoded;
    next();
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
    console.warn('Firebase token verification failed:', code || 'unknown');
    if (code === 'auth/id-token-expired') {
      res.status(401).json({
        error: 'Your session has expired. Please sign in again.',
        code: 'TOKEN_EXPIRED',
      });
      return;
    }
    res.status(401).json({
      error: 'Unable to verify your authentication session. Please sign in again.',
      code: 'TOKEN_INVALID',
    });
  }
}

function requirePrimaryAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || !isPrimaryOwnerToken(req.authUser)) {
    res.status(403).json({
      error: 'Super Admin privileges are required for this action.',
      code: 'FORBIDDEN',
    });
    return;
  }
  next();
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

  // Security headers compatible with Google Sign-In popups and preview iframes
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
    }),
  );

  // Explicit CORS configuration allowing same-host, preview domains, and configured origins
  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        return callback(null, { origin: false });
      }
      const host = req.headers['x-forwarded-host'] || req.headers.host || '';
      const hostStr = Array.isArray(host) ? host[0] : host;
      let originHost = '';
      try {
        originHost = new URL(origin).host;
      } catch {
        return callback(new Error('Origin not allowed by CORS'));
      }

      const isAllowed =
        originHost === hostStr ||
        allowedOrigins.has(origin) ||
        origin.endsWith('.run.app') ||
        origin.endsWith('.aistudio.google.com') ||
        origin.endsWith('.googleusercontent.com');

      if (isAllowed) {
        return callback(null, {
          origin: true,
          credentials: false,
          methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
        });
      }
      return callback(new Error('Origin not allowed by CORS'));
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  // Rate limiters
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again later.' },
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

  app.use('/api/', apiLimiter);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Server-side Firebase ID token verification and RBAC role resolution
  app.post('/api/auth/verify', requireVerifiedUser, (req: AuthRequest, res) => {
    const user = req.authUser!;
    const email = normalizeEmail(user.email);
    const isPrimaryOwner = isPrimaryOwnerToken(user);

    res.json({
      verified: true,
      uid: user.uid,
      email,
      displayName: typeof user.name === 'string' && user.name.trim() ? user.name.trim() : 'Aryal Sahil',
      isPrimaryOwner,
      role: isPrimaryOwner ? 'super_admin' : null,
      isAuthorized: isPrimaryOwner,
    });
  });

  // Protected admin verification check endpoint
  app.get('/api/admin/status', requireVerifiedUser, requirePrimaryAdmin, (req: AuthRequest, res) => {
    const user = req.authUser!;
    res.json({
      ok: true,
      uid: user.uid,
      email: normalizeEmail(user.email),
      role: 'super_admin',
    });
  });

  // Contact form server-side validation, spam honeypot, timing check, and rate limiting
  app.post('/api/contact/preflight', contactLimiter, (req, res) => {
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

    res.json({
      accepted: true,
      validated: {
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
      },
    });
  });

  // Validated file upload endpoint (Super Admin only)
  app.post(
    '/api/media/upload',
    uploadLimiter,
    requireVerifiedUser,
    requirePrimaryAdmin,
    upload.single('file'),
    (req: AuthRequest, res) => {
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
        res.status(400).json({
          error: 'File content does not match its declared type.',
        });
        return;
      }

      const filename = `${crypto.randomUUID()}${safeExt}`;
      const destination = safeResolveUpload(filename);
      if (!destination) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      try {
        fs.writeFileSync(destination, file.buffer, { flag: 'wx' });
        res.status(201).json({
          filename,
          originalName: path.basename(file.originalname || filename).slice(0, 180),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          url: `/api/media/file/${filename}`,
          storageType: 'local_server',
        });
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

  // Delete uploaded file (Super Admin only)
  app.delete('/api/media/file/:filename', requireVerifiedUser, requirePrimaryAdmin, (req: AuthRequest, res) => {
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
    const routes = [
      '/',
      '/about',
      '/experience',
      '/projects',
      '/certifications',
      '/skills',
      '/community',
      '/blog',
      '/contact',
    ];
    const lastmod = new Date().toISOString().split('T')[0];
    const urls = routes
      .map(
        (route) =>
          `  <url>\n    <loc>${baseUrl}${route}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${route === '/' || route === '/blog' ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${route === '/' ? '1.0' : '0.8'}</priority>\n  </url>`,
      )
      .join('\n');

    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
      );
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

  // Mount Vite dev middleware or serve static production build
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
