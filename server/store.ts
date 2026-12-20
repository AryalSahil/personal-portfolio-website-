import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  INITIAL_PROFILE,
  INITIAL_SETTINGS,
  INITIAL_EXPERIENCES,
  INITIAL_PROJECTS,
  INITIAL_SKILLS,
  INITIAL_COMMUNITY,
  INITIAL_BLOG_CATEGORIES,
  INITIAL_BLOG_POSTS,
} from '../src/shared/seedData.ts';
import type {
  Profile,
  WebsiteSettings,
  Experience,
  Project,
  Certification,
  Skill,
  CommunityActivity,
  BlogCategory,
  BlogPost,
  ContactMessage,
  MediaFile,
  NotificationItem,
  AuditLog,
  NotificationCategory,
  NotificationSeverity,
  ContentStatus,
} from '../src/shared/types.ts';
import { syncBus, type SyncEventPayload, type SyncVisibility } from './syncBus.ts';

export type ManagedCollectionName =
  | 'experiences'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'communityActivities'
  | 'blogCategories'
  | 'blogPosts'
  | 'contactMessages'
  | 'mediaFiles'
  | 'notifications'
  | 'auditLogs';

interface DbMeta {
  version: number;
  updatedAt: string;
}

interface PortfolioDbSchema {
  meta: DbMeta;
  profile: Profile;
  settings: WebsiteSettings;
  experiences: Experience[];
  projects: Project[];
  certifications: Certification[];
  skills: Skill[];
  communityActivities: CommunityActivity[];
  blogCategories: BlogCategory[];
  blogPosts: BlogPost[];
  contactMessages: ContactMessage[];
  mediaFiles: MediaFile[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
}

export class ConflictError extends Error {
  public readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

const ADMIN_ACTOR_UID = 'primary-admin';
const ADMIN_ACTOR_LABEL = 'Administrator';
const LOCAL_MEDIA_URL_RE = /\/api\/media\/file\/([a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif|pdf))/gi;

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function buildInitialDb(): PortfolioDbSchema {
  const ts = nowIso();
  return {
    meta: { version: 1, updatedAt: ts },
    profile: {
      ...INITIAL_PROFILE,
      id: 'primary',
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    },
    settings: {
      ...INITIAL_SETTINGS,
      id: 'site',
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: ts,
    },
    experiences: INITIAL_EXPERIENCES.map((item, idx) => ({
      ...item,
      id: `exp-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    projects: INITIAL_PROJECTS.map((item, idx) => ({
      ...item,
      id: `proj-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    certifications: [],
    skills: INITIAL_SKILLS.map((item, idx) => ({
      ...item,
      id: `skill-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    communityActivities: INITIAL_COMMUNITY.map((item, idx) => ({
      ...item,
      id: `comm-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    blogCategories: INITIAL_BLOG_CATEGORIES.map((item, idx) => ({
      ...item,
      id: `cat-starter-${idx + 1}`,
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    blogPosts: INITIAL_BLOG_POSTS.map((item, idx) => ({
      ...item,
      id: `post-starter-${idx + 1}`,
      categoryId: 'cat-starter-1',
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    })),
    contactMessages: [],
    mediaFiles: [],
    notifications: [],
    auditLogs: [],
  };
}

function sortByOrder<T extends { sortOrder?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function extractMediaFilenamesFromValue(val: unknown, out: Set<string>): void {
  if (typeof val === 'string') {
    LOCAL_MEDIA_URL_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = LOCAL_MEDIA_URL_RE.exec(val)) !== null) {
      out.add(match[1]);
    }
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) extractMediaFilenamesFromValue(item, out);
    return;
  }
  if (val && typeof val === 'object') {
    for (const v of Object.values(val)) extractMediaFilenamesFromValue(v, out);
  }
}

export class PortfolioStore {
  private readonly filePath: string;
  private db: PortfolioDbSchema;
  private cachedPublicJson: string | null = null;
  private cachedPublicEtag: string | null = null;

  constructor(dataDir: string) {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
    this.filePath = path.join(dataDir, 'portfolio-db.json');
    this.db = this.loadDb();
  }

  private loadDb(): PortfolioDbSchema {
    if (!fs.existsSync(this.filePath)) {
      const initial = buildInitialDb();
      this.writeDbAtomic(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PortfolioDbSchema>;
      const fallback = buildInitialDb();
      const loaded: PortfolioDbSchema = {
        meta:
          parsed.meta && typeof parsed.meta.version === 'number' && parsed.meta.updatedAt
            ? parsed.meta
            : { version: 1, updatedAt: nowIso() },
        profile: parsed.profile ?? fallback.profile,
        settings: parsed.settings ?? fallback.settings,
        experiences: Array.isArray(parsed.experiences) ? parsed.experiences : fallback.experiences,
        projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
        certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
        skills: Array.isArray(parsed.skills) ? parsed.skills : fallback.skills,
        communityActivities: Array.isArray(parsed.communityActivities)
          ? parsed.communityActivities
          : fallback.communityActivities,
        blogCategories: Array.isArray(parsed.blogCategories) ? parsed.blogCategories : fallback.blogCategories,
        blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : fallback.blogPosts,
        contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
        mediaFiles: Array.isArray(parsed.mediaFiles) ? parsed.mediaFiles : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
      if (!parsed.meta) {
        this.writeDbAtomic(loaded);
      }
      return loaded;
    } catch {
      const initial = buildInitialDb();
      this.writeDbAtomic(initial);
      return initial;
    }
  }

  private writeDbAtomic(next: PortfolioDbSchema): void {
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  private invalidatePublicCache(): void {
    this.cachedPublicJson = null;
    this.cachedPublicEtag = null;
  }

  /**
   * Executes a database mutation transactionally: rolls back in-memory state if atomic disk write fails.
   */
  private runTransaction<T>(
    mutator: (draft: PortfolioDbSchema) => {
      result: T;
      sync?: Omit<SyncEventPayload, 'version' | 'updatedAt'>;
    },
  ): T {
    const backup = JSON.parse(JSON.stringify(this.db)) as PortfolioDbSchema;
    try {
      const { result, sync } = mutator(this.db);
      if (sync) {
        const ts = nowIso();
        this.db.meta = {
          version: (this.db.meta?.version || 0) + 1,
          updatedAt: ts,
        };
        this.writeDbAtomic(this.db);
        if (sync.visibility === 'public_changed') {
          this.invalidatePublicCache();
        }
        syncBus.broadcast({
          ...sync,
          version: this.db.meta.version,
          updatedAt: ts,
        });
      } else {
        this.writeDbAtomic(this.db);
      }
      return result;
    } catch (err) {
      this.db = backup;
      throw err;
    }
  }

  private pushAuditLog(
    draft: PortfolioDbSchema,
    action: string,
    module: string,
    recordId: string,
    summary: string,
  ): AuditLog {
    const entry: AuditLog = {
      id: makeId('log'),
      actorUid: ADMIN_ACTOR_UID,
      actorEmail: ADMIN_ACTOR_LABEL,
      action: action.slice(0, 80),
      module: module.slice(0, 80),
      recordId: recordId.slice(0, 128),
      summary: summary.slice(0, 600),
      createdAt: nowIso(),
    };
    draft.auditLogs.unshift(entry);
    if (draft.auditLogs.length > 300) {
      draft.auditLogs = draft.auditLogs.slice(0, 300);
    }
    return entry;
  }

  private pushNotification(
    draft: PortfolioDbSchema,
    params: {
      title: string;
      message: string;
      category: NotificationCategory;
      severity?: NotificationSeverity;
      relatedModule?: string;
      relatedId?: string;
    },
  ): NotificationItem {
    const item: NotificationItem = {
      id: makeId('notif'),
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 600),
      category: params.category,
      severity: params.severity || 'info',
      isRead: false,
      relatedModule: (params.relatedModule || params.category).slice(0, 80),
      relatedId: (params.relatedId || '').slice(0, 128),
      createdAt: nowIso(),
    };
    draft.notifications.unshift(item);
    if (draft.notifications.length > 200) {
      draft.notifications = draft.notifications.slice(0, 200);
    }
    return item;
  }

  public getMeta(): DbMeta {
    return { ...this.db.meta };
  }

  public addAuditLog(action: string, module: string, recordId: string, summary: string): AuditLog {
    return this.runTransaction((draft) => {
      const entry = this.pushAuditLog(draft, action, module, recordId, summary);
      return { result: entry };
    });
  }

  public getPublicPortfolioPayload(): { json: string; etag: string; version: number; updatedAt: string } {
    if (this.cachedPublicJson && this.cachedPublicEtag) {
      return {
        json: this.cachedPublicJson,
        etag: this.cachedPublicEtag,
        version: this.db.meta.version,
        updatedAt: this.db.meta.updatedAt,
      };
    }

    const payload = {
      version: this.db.meta.version,
      updatedAt: this.db.meta.updatedAt,
      profile: this.db.profile,
      settings: this.db.settings,
      experiences: sortByOrder(this.db.experiences.filter((x) => x.status === 'published')),
      projects: sortByOrder(this.db.projects.filter((x) => x.status === 'published')),
      certifications: sortByOrder(this.db.certifications.filter((x) => x.status === 'published')),
      skills: sortByOrder(this.db.skills.filter((x) => x.status === 'published')),
      communityActivities: sortByOrder(this.db.communityActivities.filter((x) => x.status === 'published')),
      blogCategories: this.db.blogCategories,
      blogPosts: [...this.db.blogPosts]
        .filter((x) => x.status === 'published')
        .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '')),
    };

    const json = JSON.stringify(payload);
    const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 12);
    const etag = `W/"v${this.db.meta.version}-${hash}"`;
    this.cachedPublicJson = json;
    this.cachedPublicEtag = etag;
    return { json, etag, version: this.db.meta.version, updatedAt: this.db.meta.updatedAt };
  }

  public getPublishedBlogSlugs(): string[] {
    return this.db.blogPosts
      .filter((p) => p.status === 'published' && p.slug)
      .map((p) => p.slug);
  }

  public getOverview() {
    return {
      meta: this.getMeta(),
      counts: {
        totalProjects: this.db.projects.length,
        publishedProjects: this.db.projects.filter((p) => p.status === 'published').length,
        totalCertifications: this.db.certifications.length,
        publishedPosts: this.db.blogPosts.filter((p) => p.status === 'published').length,
        totalMessages: this.db.contactMessages.length,
        unreadMessages: this.db.contactMessages.filter((m) => m.status === 'new').length,
        unreadNotifications: this.db.notifications.filter((n) => !n.isRead).length,
        totalMedia: this.db.mediaFiles.length,
      },
      recentAuditLogs: sortByCreatedDesc(this.db.auditLogs).slice(0, 8),
      recentNotifications: sortByCreatedDesc(this.db.notifications).slice(0, 8),
      recentMessages: sortByCreatedDesc(this.db.contactMessages).slice(0, 5),
    };
  }

  public getProfile(): Profile {
    return this.db.profile;
  }

  public saveProfile(data: Omit<Profile, 'id' | 'updatedAt' | 'updatedBy'>): Profile {
    return this.runTransaction((draft) => {
      draft.profile = {
        ...data,
        id: 'primary',
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: nowIso(),
      };
      this.pushAuditLog(draft, 'UPDATE', 'profile', 'primary', `Updated portfolio profile for ${data.fullName}`);
      this.pushNotification(draft, {
        title: 'Profile updated',
        message: `Changes synced to public website (${data.fullName}).`,
        category: 'content',
        relatedModule: 'profile',
        relatedId: 'primary',
      });
      return {
        result: draft.profile,
        sync: { module: 'profile', action: 'update', recordId: 'primary', visibility: 'public_changed' },
      };
    });
  }

  public getSettings(): WebsiteSettings {
    return this.db.settings;
  }

  public saveSettings(data: Omit<WebsiteSettings, 'id' | 'updatedAt' | 'updatedBy'>): WebsiteSettings {
    return this.runTransaction((draft) => {
      draft.settings = {
        ...data,
        id: 'site',
        updatedBy: ADMIN_ACTOR_UID,
        updatedAt: nowIso(),
      };
      this.pushAuditLog(draft, 'UPDATE', 'settings', 'site', 'Updated website SEO & visibility settings');
      this.pushNotification(draft, {
        title: 'Settings updated',
        message: 'Site title, visibility, and SEO configuration synced live.',
        category: 'system',
        relatedModule: 'settings',
        relatedId: 'site',
      });
      return {
        result: draft.settings,
        sync: { module: 'settings', action: 'update', recordId: 'site', visibility: 'public_changed' },
      };
    });
  }

  public listCollection(name: ManagedCollectionName, orderByCreated = false, maxItems = 100): unknown[] {
    const items = this.db[name] as { createdAt?: unknown; sortOrder?: number }[];
    const sorted = orderByCreated
      ? sortByCreatedDesc(items)
      : ['contactMessages', 'mediaFiles', 'notifications', 'auditLogs'].includes(name)
        ? sortByCreatedDesc(items)
        : ['experiences', 'projects', 'certifications', 'skills', 'communityActivities'].includes(name)
          ? sortByOrder(items)
          : items;
    return sorted.slice(0, Math.min(Math.max(maxItems, 1), 300));
  }

  private assertNoDuplicate(
    draft: PortfolioDbSchema,
    name: string,
    payload: Record<string, unknown>,
    excludeId?: string,
  ): void {
    if (name === 'projects' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.projects.some((p) => p.id !== excludeId && p.slug.toLowerCase() === target)) {
        throw new ConflictError(`A project with slug "${payload.slug}" already exists.`);
      }
    }
    if (name === 'blogPosts' && typeof payload.slug === 'string') {
      const target = payload.slug.toLowerCase();
      if (draft.blogPosts.some((p) => p.id !== excludeId && p.slug.toLowerCase() === target)) {
        throw new ConflictError(`A blog post with slug "${payload.slug}" already exists.`);
      }
    }
    if (name === 'blogCategories') {
      const targetSlug = String(payload.slug || '').toLowerCase();
      const targetName = String(payload.name || '').toLowerCase();
      if (
        draft.blogCategories.some(
          (c) =>
            c.id !== excludeId &&
            (c.slug.toLowerCase() === targetSlug || c.name.toLowerCase() === targetName),
        )
      ) {
        throw new ConflictError(`A blog category named "${payload.name}" already exists.`);
      }
    }
    if (name === 'skills') {
      const targetName = String(payload.name || '').toLowerCase();
      const targetCat = String(payload.category || '').toLowerCase();
      if (
        draft.skills.some(
          (s) =>
            s.id !== excludeId &&
            s.name.toLowerCase() === targetName &&
            s.category.toLowerCase() === targetCat,
        )
      ) {
        throw new ConflictError(`Skill "${payload.name}" already exists in ${payload.category}.`);
      }
    }
  }

  public createContent(
    name: Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
    payload: Record<string, unknown>,
    label: string,
  ): { id: string } & Record<string, unknown> {
    return this.runTransaction((draft) => {
      this.assertNoDuplicate(draft, name, payload);
      const ts = nowIso();
      const normalized = { ...payload };

      if (name === 'blogPosts') {
        const matchCat = draft.blogCategories.find(
          (c) => c.name.toLowerCase() === String(normalized.categoryName || '').toLowerCase(),
        );
        if (matchCat) {
          normalized.categoryId = matchCat.id || '';
          normalized.categoryName = matchCat.name;
        }
        if (normalized.status === 'published' && !normalized.publishedAt) {
          normalized.publishedAt = ts.slice(0, 10);
        }
      }

      const record = {
        ...normalized,
        id: makeId(name.slice(0, 4)),
        authorId: ADMIN_ACTOR_UID,
        createdAt: ts,
        updatedAt: ts,
      } as { id: string; status?: ContentStatus } & Record<string, unknown>;

      (draft[name] as unknown as Array<Record<string, unknown>>).push(record);
      this.pushAuditLog(draft, 'CREATE', name, record.id, `Created ${label}`);
      this.pushNotification(draft, {
        title: `Created in ${name}`,
        message: label,
        category: 'content',
        relatedModule: name,
        relatedId: record.id,
      });

      const visibility: SyncVisibility =
        name === 'blogCategories' || record.status === 'published' ? 'public_changed' : 'admin_only';
      return {
        result: record,
        sync: { module: name, action: 'create', recordId: record.id, visibility },
      };
    });
  }

  public updateContent(
    name: Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
    id: string,
    payload: Record<string, unknown>,
    label: string,
    isStatusOnly = false,
  ): Record<string, unknown> | null {
    return this.runTransaction((draft) => {
      const list = draft[name] as unknown as Array<Record<string, unknown>>;
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return { result: null };

      const existing = list[idx];
      const mergedCandidate = { ...existing, ...payload };
      this.assertNoDuplicate(draft, name, mergedCandidate, id);

      if (name === 'blogPosts') {
        const matchCat = draft.blogCategories.find(
          (c) => c.name.toLowerCase() === String(mergedCandidate.categoryName || '').toLowerCase(),
        );
        if (matchCat) {
          mergedCandidate.categoryId = matchCat.id || '';
          mergedCandidate.categoryName = matchCat.name;
        }
        if (mergedCandidate.status === 'published' && !mergedCandidate.publishedAt) {
          mergedCandidate.publishedAt = nowIso().slice(0, 10);
        }
      }

      const updated: Record<string, unknown> = {
        ...mergedCandidate,
        id: existing.id,
        authorId: existing.authorId || ADMIN_ACTOR_UID,
        createdAt: existing.createdAt,
        updatedAt: nowIso(),
      };
      list[idx] = updated;

      // Maintain category -> blogPosts referential consistency
      if (name === 'blogCategories' && typeof updated.name === 'string') {
        for (const post of draft.blogPosts) {
          if (post.categoryId === id) {
            post.categoryName = updated.name;
            post.updatedAt = nowIso();
          }
        }
      }

      const prevStatus = existing.status;
      const nextStatus = updated.status;
      const wasOrIsPublic =
        name === 'blogCategories' || prevStatus === 'published' || nextStatus === 'published';

      this.pushAuditLog(draft, isStatusOnly ? 'STATUS' : 'UPDATE', name, id, `Updated ${label}`);
      this.pushNotification(draft, {
        title: `Updated in ${name}`,
        message: label,
        category: 'content',
        relatedModule: name,
        relatedId: id,
      });

      return {
        result: updated,
        sync: {
          module: name,
          action: isStatusOnly ? 'status' : 'update',
          recordId: id,
          visibility: wasOrIsPublic ? 'public_changed' : 'admin_only',
        },
      };
    });
  }

  public deleteContent(
    name: Exclude<ManagedCollectionName, 'auditLogs'>,
    id: string,
    label: string,
  ): { deleted: boolean; removedItem?: Record<string, unknown> } {
    return this.runTransaction<{ deleted: boolean; removedItem?: Record<string, unknown> }>((draft) => {
      const list = draft[name] as unknown as Array<Record<string, unknown>>;
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return { result: { deleted: false } };

      const [removedItem] = list.splice(idx, 1);
      const isPublicRecord =
        name === 'blogCategories' ||
        (name !== 'contactMessages' &&
          name !== 'notifications' &&
          name !== 'mediaFiles' &&
          removedItem.status === 'published');

      this.pushAuditLog(draft, 'DELETE', name, id, `Deleted ${label}`);

      return {
        result: { deleted: true, removedItem },
        sync: {
          module: name,
          action: 'delete',
          recordId: id,
          visibility: isPublicRecord ? 'public_changed' : 'admin_only',
        },
      };
    });
  }

  public createContactMessage(input: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): ContactMessage {
    return this.runTransaction((draft) => {
      const ts = nowIso();
      const record: ContactMessage = {
        id: makeId('msg'),
        name: input.name,
        email: input.email,
        subject: input.subject,
        message: input.message,
        status: 'new',
        adminNote: '',
        createdAt: ts,
        updatedAt: ts,
      };
      draft.contactMessages.unshift(record);
      this.pushNotification(draft, {
        title: `New message from ${record.name}`,
        message: `Subject: ${record.subject}`,
        category: 'contact',
        severity: 'info',
        relatedModule: 'contact',
        relatedId: record.id,
      });
      return {
        result: record,
        sync: { module: 'contactMessages', action: 'create', recordId: record.id!, visibility: 'admin_only' },
      };
    });
  }

  public updateContactMessage(
    id: string,
    updates: { status: ContactMessage['status']; adminNote: string },
  ): ContactMessage | null {
    return this.runTransaction((draft) => {
      const idx = draft.contactMessages.findIndex((m) => m.id === id);
      if (idx === -1) return { result: null };
      const updated: ContactMessage = {
        ...draft.contactMessages[idx],
        status: updates.status,
        adminNote: updates.adminNote.slice(0, 1000),
        updatedAt: nowIso(),
      };
      draft.contactMessages[idx] = updated;
      this.pushAuditLog(draft, 'UPDATE', 'contactMessages', id, `Marked contact submission as ${updates.status}`);
      return {
        result: updated,
        sync: { module: 'contactMessages', action: 'update', recordId: id, visibility: 'admin_only' },
      };
    });
  }

  public markNotificationRead(id: string, isRead: boolean): NotificationItem | null {
    return this.runTransaction((draft) => {
      const idx = draft.notifications.findIndex((n) => n.id === id);
      if (idx === -1) return { result: null };
      draft.notifications[idx] = { ...draft.notifications[idx], isRead };
      return {
        result: draft.notifications[idx],
        sync: { module: 'notifications', action: 'update', recordId: id, visibility: 'admin_only' },
      };
    });
  }

  public addMediaFile(file: Omit<MediaFile, 'id' | 'createdAt' | 'uploadedBy'>): MediaFile {
    return this.runTransaction((draft) => {
      const record: MediaFile = {
        ...file,
        id: makeId('media'),
        uploadedBy: ADMIN_ACTOR_UID,
        createdAt: nowIso(),
      };
      draft.mediaFiles.unshift(record);
      this.pushAuditLog(
        draft,
        file.storageType === 'local_server' ? 'UPLOAD' : 'CREATE',
        'mediaFiles',
        record.id!,
        file.storageType === 'local_server'
          ? `Uploaded media ${record.originalName} (${record.mimeType})`
          : `Registered external media reference ${record.originalName}`,
      );
      return {
        result: record,
        sync: { module: 'mediaFiles', action: 'create', recordId: record.id!, visibility: 'admin_only' },
      };
    });
  }

  public getReferencedLocalMediaFilenames(): Set<string> {
    const refs = new Set<string>();
    extractMediaFilenamesFromValue(this.db.profile, refs);
    extractMediaFilenamesFromValue(this.db.settings, refs);
    extractMediaFilenamesFromValue(this.db.projects, refs);
    extractMediaFilenamesFromValue(this.db.certifications, refs);
    extractMediaFilenamesFromValue(this.db.communityActivities, refs);
    extractMediaFilenamesFromValue(this.db.blogPosts, refs);
    return refs;
  }

  public cleanupOrphanedMedia(uploadDir: string, resolveSafePath: (name: string) => string | null): {
    removedRecords: number;
    removedFiles: number;
  } {
    const referenced = this.getReferencedLocalMediaFilenames();
    let removedFiles = 0;
    let removedRecords = 0;

    return this.runTransaction((draft) => {
      // Remove unreferenced local_server metadata records
      const keepMedia: MediaFile[] = [];
      for (const m of draft.mediaFiles) {
        if (m.storageType === 'local_server' && !referenced.has(m.filename)) {
          const fp = resolveSafePath(m.filename);
          if (fp && fs.existsSync(fp)) {
            try {
              fs.unlinkSync(fp);
              removedFiles++;
            } catch {
              keepMedia.push(m);
              continue;
            }
          }
          removedRecords++;
        } else {
          keepMedia.push(m);
        }
      }
      draft.mediaFiles = keepMedia;

      // Remove unreferenced stray files inside uploadDir
      const tracked = new Set(draft.mediaFiles.filter((m) => m.storageType === 'local_server').map((m) => m.filename));
      if (fs.existsSync(uploadDir)) {
        for (const entry of fs.readdirSync(uploadDir)) {
          if (!referenced.has(entry) && !tracked.has(entry)) {
            const fp = resolveSafePath(entry);
            if (fp && fs.existsSync(fp)) {
              try {
                fs.unlinkSync(fp);
                removedFiles++;
              } catch {
                // ignore locked/unremovable file
              }
            }
          }
        }
      }

      if (removedFiles > 0 || removedRecords > 0) {
        this.pushAuditLog(
          draft,
          'MEDIA_CLEANUP',
          'mediaFiles',
          'orphans',
          `Cleaned up ${removedFiles} orphaned file(s) and ${removedRecords} metadata record(s)`,
        );
      }

      return {
        result: { removedRecords, removedFiles },
        sync: { module: 'mediaFiles', action: 'media_cleanup', recordId: 'orphans', visibility: 'admin_only' },
      };
    });
  }

  public seedStarterContent(): number {
    return this.runTransaction((draft) => {
      const fresh = buildInitialDb();
      draft.profile = fresh.profile;
      draft.settings = fresh.settings;
      draft.experiences = fresh.experiences;
      draft.projects = fresh.projects;
      draft.skills = fresh.skills;
      draft.communityActivities = fresh.communityActivities;
      draft.blogCategories = fresh.blogCategories;
      draft.blogPosts = fresh.blogPosts;
      const count =
        2 +
        fresh.experiences.length +
        fresh.projects.length +
        fresh.skills.length +
        fresh.communityActivities.length +
        fresh.blogCategories.length +
        fresh.blogPosts.length;
      this.pushAuditLog(draft, 'SEED', 'system', 'starter-content', `Initialized ${count} starter portfolio records`);
      this.pushNotification(draft, {
        title: 'Starter content initialized',
        message: `${count} authentic profile and portfolio records synced live.`,
        category: 'system',
        relatedModule: 'system',
      });
      return {
        result: count,
        sync: { module: 'system', action: 'seed', recordId: 'starter-content', visibility: 'public_changed' },
      };
    });
  }
}
