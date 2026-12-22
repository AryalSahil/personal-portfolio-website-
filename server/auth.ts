import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';

export const SESSION_COOKIE_NAME = 'aryal_admin_session';

const DEFAULT_SESSION_TTL_HOURS = 8;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const BCRYPT_COST = 12;

export interface AdminSessionRecord {
  idHash: string; // SHA-256 hex of raw cookie token (never store raw token)
  csrfToken: string;
  createdAt: number;
  expiresAt: number;
  role: 'super_admin';
  credentialSource: 'env' | 'setup';
}

interface StoredCredential {
  passwordHash: string;
  algorithm: 'bcrypt' | 'scrypt';
  createdAt: string;
  updatedAt: string;
}

interface PersistedAuthState {
  credential: StoredCredential | null;
  sessions: AdminSessionRecord[];
}

interface LockoutEntry {
  failedCount: number;
  firstFailedAt: number;
  lockedUntil: number;
}

export interface SessionRequest extends Request {
  adminSession?: AdminSessionRecord;
}

function getSessionTtlMs(): number {
  const rawHours = Number(process.env.SESSION_TTL_HOURS || DEFAULT_SESSION_TTL_HOURS);
  const safeHours = Number.isFinite(rawHours) ? Math.min(Math.max(rawHours, 0.05), 168) : DEFAULT_SESSION_TTL_HOURS;
  return Math.round(safeHours * 60 * 60 * 1000);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export async function hashPasswordBcrypt(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPasswordAgainstHash(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash) return false;
  const trimmed = storedHash.trim();

  // Support bcrypt ($2a$, $2b$, $2y$)
  if (/^\$2[aby]\$\d{2}\$/.test(trimmed)) {
    try {
      return await bcrypt.compare(password, trimmed);
    } catch {
      return false;
    }
  }

  // Support scrypt:<saltHex>:<derivedHex>
  if (trimmed.startsWith('scrypt:')) {
    const parts = trimmed.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
    try {
      const derived = crypto.scryptSync(password, salt, expectedHex.length / 2);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  return false;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function setSessionCookie(res: Response, rawToken: string, maxAgeMs: number): void {
  const maxAgeSec = Math.max(0, Math.floor(maxAgeMs / 1000));
  const cookie = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.setHeader('Set-Cookie', cookie);
}

export function clearSessionCookie(res: Response): void {
  const cookie = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.setHeader('Set-Cookie', cookie);
}

export function isSameOriginRequest(req: Request, allowedOrigins: Set<string>): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Same-origin/non-CORS request without Origin header
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  const originHost = originUrl.host;
  const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host || '';
  const hostStr = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost).split(',')[0].trim();

  if (originHost && hostStr && originHost === hostStr) return true;
  if (allowedOrigins.has(originUrl.origin)) return true;
  if (
    originHost.endsWith('.run.app') ||
    originHost.endsWith('.aistudio.google.com') ||
    originHost.endsWith('.googleusercontent.com')
  ) {
    return true;
  }
  // Allow Vercel preview & production deployments tied to configured project env vars
  if (process.env.VERCEL_URL && originHost === process.env.VERCEL_URL.trim()) {
    return true;
  }
  if (
    process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    originHost === process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()
  ) {
    return true;
  }
  return false;
}

export function normalizeClientIp(rawIp: string | undefined): string {
  if (!rawIp) return '';
  let ip = rawIp.split(',')[0].trim();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    num = (num << 8) | octet;
  }
  return num >>> 0;
}

export function isClientIpAllowed(req: Request, allowedIps: string[] | undefined): boolean {
  if (!Array.isArray(allowedIps) || allowedIps.length === 0) return false;
  const clientIp = normalizeClientIp(req.ip || req.socket.remoteAddress || '');
  if (!clientIp) return false;
  const clientIpv4 = ipv4ToInt(clientIp);

  for (const rawEntry of allowedIps) {
    const entry = normalizeClientIp(rawEntry);
    if (!entry) continue;
    if (entry.includes('/')) {
      const [network, prefixStr] = entry.split('/');
      const prefix = Number(prefixStr);
      const networkInt = ipv4ToInt(network);
      if (clientIpv4 !== null && networkInt !== null && Number.isInteger(prefix) && prefix >= 0 && prefix <= 32) {
        const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
        if ((clientIpv4 & mask) === (networkInt & mask)) {
          return true;
        }
      }
      continue;
    }
    if (clientIp.toLowerCase() === entry.toLowerCase()) {
      return true;
    }
  }
  return false;
}

export class AdminAuthManager {
  private readonly filePath: string;
  private state: PersistedAuthState;
  private readonly lockouts = new Map<string, LockoutEntry>();

  constructor(dataDir: string) {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
    this.filePath = path.join(dataDir, 'admin-auth.json');
    this.state = this.loadState();
    this.pruneExpiredSessions();
  }

  private loadState(): PersistedAuthState {
    if (!fs.existsSync(this.filePath)) {
      return { credential: null, sessions: [] };
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedAuthState>;
      return {
        credential: parsed.credential ?? null,
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      };
    } catch {
      return { credential: null, sessions: [] };
    }
  }

  private saveState(): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    const before = this.state.sessions.length;
    this.state.sessions = this.state.sessions.filter((s) => s.expiresAt > now);
    if (this.state.sessions.length !== before) {
      this.saveState();
    }
  }

  public getEnvPasswordHash(): string | null {
    const val = (process.env.ADMIN_PASSWORD_HASH || '').trim();
    return val.length > 0 ? val : null;
  }

  public isValidPasswordHashFormat(value: string): boolean {
    const trimmed = value.trim();
    if (/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(trimmed)) return true;
    if (/^scrypt:[0-9a-f]+:[0-9a-f]+$/i.test(trimmed)) {
      const hex = trimmed.split(':')[2] || '';
      return hex.length >= 64 && hex.length % 2 === 0;
    }
    return false;
  }

  public isEnvHashInvalid(): boolean {
    const envHash = this.getEnvPasswordHash();
    return Boolean(envHash && !this.isValidPasswordHashFormat(envHash));
  }

  public getCredentialSource(): 'env' | 'setup' | 'none' {
    if (this.getEnvPasswordHash()) return 'env';
    if (this.state.credential?.passwordHash) return 'setup';
    return 'none';
  }

  public isSetupRequired(): boolean {
    return this.getCredentialSource() === 'none';
  }

  public async setupInitialPassword(password: string): Promise<void> {
    if (!this.isSetupRequired()) {
      throw new Error('ADMIN_ALREADY_CONFIGURED');
    }
    const passwordHash = await hashPasswordBcrypt(password);
    const nowIso = new Date().toISOString();
    this.state.credential = {
      passwordHash,
      algorithm: 'bcrypt',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.saveState();
  }

  public async verifyPassword(password: string): Promise<{ valid: boolean; source: 'env' | 'setup' | 'none' }> {
    const envHash = this.getEnvPasswordHash();
    if (envHash) {
      const valid = await verifyPasswordAgainstHash(password, envHash);
      return { valid, source: 'env' };
    }
    const saved = this.state.credential?.passwordHash;
    if (saved) {
      const valid = await verifyPasswordAgainstHash(password, saved);
      return { valid, source: 'setup' };
    }
    return { valid: false, source: 'none' };
  }

  public async updatePassword(newPassword: string): Promise<void> {
    if (this.getEnvPasswordHash()) {
      throw new Error('MANAGED_BY_ENV');
    }
    const passwordHash = await hashPasswordBcrypt(newPassword);
    const nowIso = new Date().toISOString();
    this.state.credential = {
      passwordHash,
      algorithm: 'bcrypt',
      createdAt: this.state.credential?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    this.saveState();
  }

  public getLockoutStatus(ipKey: string): { locked: boolean; retryAfterSeconds: number; remainingAttempts: number } {
    const now = Date.now();
    const entry = this.lockouts.get(ipKey);
    if (!entry) {
      return { locked: false, retryAfterSeconds: 0, remainingAttempts: MAX_FAILED_ATTEMPTS };
    }
    if (entry.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
        remainingAttempts: 0,
      };
    }
    // Reset expired lockout window
    if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
      this.lockouts.delete(ipKey);
      return { locked: false, retryAfterSeconds: 0, remainingAttempts: MAX_FAILED_ATTEMPTS };
    }
    if (now - entry.firstFailedAt > LOCKOUT_DURATION_MS) {
      this.lockouts.delete(ipKey);
      return { locked: false, retryAfterSeconds: 0, remainingAttempts: MAX_FAILED_ATTEMPTS };
    }
    return {
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - entry.failedCount),
    };
  }

  public recordFailedAttempt(ipKey: string): { locked: boolean; retryAfterSeconds: number; remainingAttempts: number } {
    const now = Date.now();
    const current = this.lockouts.get(ipKey);
    if (!current || now - current.firstFailedAt > LOCKOUT_DURATION_MS) {
      this.lockouts.set(ipKey, { failedCount: 1, firstFailedAt: now, lockedUntil: 0 });
      return { locked: false, retryAfterSeconds: 0, remainingAttempts: MAX_FAILED_ATTEMPTS - 1 };
    }
    const nextCount = current.failedCount + 1;
    if (nextCount >= MAX_FAILED_ATTEMPTS) {
      const lockedUntil = now + LOCKOUT_DURATION_MS;
      this.lockouts.set(ipKey, { failedCount: nextCount, firstFailedAt: current.firstFailedAt, lockedUntil });
      return {
        locked: true,
        retryAfterSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
        remainingAttempts: 0,
      };
    }
    this.lockouts.set(ipKey, { failedCount: nextCount, firstFailedAt: current.firstFailedAt, lockedUntil: 0 });
    return {
      locked: false,
      retryAfterSeconds: 0,
      remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount,
    };
  }

  public clearFailedAttempts(ipKey: string): void {
    this.lockouts.delete(ipKey);
  }

  public createSession(credentialSource: 'env' | 'setup'): {
    rawToken: string;
    session: AdminSessionRecord;
    ttlMs: number;
  } {
    this.pruneExpiredSessions();
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const idHash = hashSessionToken(rawToken);
    const csrfToken = crypto.randomBytes(24).toString('base64url');
    const now = Date.now();
    const ttlMs = getSessionTtlMs();
    const session: AdminSessionRecord = {
      idHash,
      csrfToken,
      createdAt: now,
      expiresAt: now + ttlMs,
      role: 'super_admin',
      credentialSource,
    };
    this.state.sessions.push(session);
    // Cap stored active sessions to prevent unbounded growth
    if (this.state.sessions.length > 25) {
      this.state.sessions = this.state.sessions.slice(-25);
    }
    this.saveState();
    return { rawToken, session, ttlMs };
  }

  public getSessionFromRequest(req: Request): AdminSessionRecord | null {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken || rawToken.length < 20) return null;
    const idHash = hashSessionToken(rawToken);
    const now = Date.now();
    const found = this.state.sessions.find((s) => safeEqualString(s.idHash, idHash));
    if (!found) return null;
    if (found.expiresAt <= now) {
      this.state.sessions = this.state.sessions.filter((s) => s.idHash !== idHash);
      this.saveState();
      return null;
    }
    return found;
  }

  public destroySession(req: Request): boolean {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken) return false;
    const idHash = hashSessionToken(rawToken);
    const before = this.state.sessions.length;
    this.state.sessions = this.state.sessions.filter((s) => !safeEqualString(s.idHash, idHash));
    if (this.state.sessions.length !== before) {
      this.saveState();
      return true;
    }
    return false;
  }

  public destroyAllSessionsExcept(keepIdHash?: string): void {
    this.state.sessions = keepIdHash ? this.state.sessions.filter((s) => safeEqualString(s.idHash, keepIdHash)) : [];
    this.saveState();
  }

  public requireAdminSession = (req: SessionRequest, res: Response, next: NextFunction): void => {
    const session = this.getSessionFromRequest(req);
    if (!session) {
      clearSessionCookie(res);
      res.status(401).json({
        error: 'Your session is missing or has expired. Please sign in again.',
        code: 'SESSION_REQUIRED',
      });
      return;
    }
    req.adminSession = session;
    next();
  };

  public requireCsrf = (allowedOrigins: Set<string>) => {
    return (req: SessionRequest, res: Response, next: NextFunction): void => {
      if (!isSameOriginRequest(req, allowedOrigins)) {
        res.status(403).json({
          error: 'Cross-origin request rejected.',
          code: 'CSRF_ORIGIN_MISMATCH',
        });
        return;
      }
      const method = req.method.toUpperCase();
      if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
        next();
        return;
      }
      const session = req.adminSession;
      if (!session) {
        res.status(401).json({ error: 'Authentication required.', code: 'SESSION_REQUIRED' });
        return;
      }
      const headerToken = String(req.headers['x-csrf-token'] || '');
      if (!headerToken || !safeEqualString(headerToken, session.csrfToken)) {
        res.status(403).json({
          error: 'Security verification failed. Please refresh the page and try again.',
          code: 'CSRF_TOKEN_INVALID',
        });
        return;
      }
      next();
    };
  };
}
