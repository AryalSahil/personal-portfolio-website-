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
} from '../src/shared/types.ts';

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

interface PortfolioDbSchema {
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

const ADMIN_ACTOR_UID = 'primary-admin';
const ADMIN_ACTOR_LABEL = 'Administrator';

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function buildInitialDb(): PortfolioDbSchema {
  const ts = nowIso();
  return {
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

export class PortfolioStore {
  private readonly filePath: string;
  private db: PortfolioDbSchema;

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
      this.writeDb(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PortfolioDbSchema>;
      const fallback = buildInitialDb();
      return {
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
    } catch {
      const initial = buildInitialDb();
      this.writeDb(initial);
      return initial;
    }
  }

  private writeDb(next: PortfolioDbSchema): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  private save(): void {
    this.writeDb(this.db);
  }

  public addAuditLog(action: string, module: string, recordId: string, summary: string): AuditLog {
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
    this.db.auditLogs.unshift(entry);
    if (this.db.auditLogs.length > 300) {
      this.db.auditLogs = this.db.auditLogs.slice(0, 300);
    }
    this.save();
    return entry;
  }

  public addNotification(params: {
    title: string;
    message: string;
    category: NotificationCategory;
    severity?: NotificationSeverity;
    relatedModule?: string;
    relatedId?: string;
  }): NotificationItem {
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
    this.db.notifications.unshift(item);
    if (this.db.notifications.length > 200) {
      this.db.notifications = this.db.notifications.slice(0, 200);
    }
    this.save();
    return item;
  }

  public getPublicPortfolio() {
    return {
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
  }

  public getOverview() {
    return {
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
    this.db.profile = {
      ...data,
      id: 'primary',
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: nowIso(),
    };
    this.addAuditLog('UPDATE', 'profile', 'primary', `Updated portfolio profile for ${data.fullName}`);
    this.addNotification({
      title: 'Profile updated',
      message: `Changes saved to public profile (${data.fullName}).`,
      category: 'content',
      relatedModule: 'profile',
      relatedId: 'primary',
    });
    return this.db.profile;
  }

  public getSettings(): WebsiteSettings {
    return this.db.settings;
  }

  public saveSettings(data: Omit<WebsiteSettings, 'id' | 'updatedAt' | 'updatedBy'>): WebsiteSettings {
    this.db.settings = {
      ...data,
      id: 'site',
      updatedBy: ADMIN_ACTOR_UID,
      updatedAt: nowIso(),
    };
    this.addAuditLog('UPDATE', 'settings', 'site', 'Updated website SEO & visibility settings');
    this.addNotification({
      title: 'Settings updated',
      message: 'Site title and SEO configuration saved.',
      category: 'system',
      relatedModule: 'settings',
      relatedId: 'site',
    });
    return this.db.settings;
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

  public createContent(
    name: Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
    payload: Record<string, unknown>,
    label: string,
  ): { id: string } & Record<string, unknown> {
    const ts = nowIso();
    const record = {
      ...payload,
      id: makeId(name.slice(0, 4)),
      authorId: ADMIN_ACTOR_UID,
      createdAt: ts,
      updatedAt: ts,
    };
    (this.db[name] as unknown as Array<Record<string, unknown>>).push(record);
    this.addAuditLog('CREATE', name, record.id, `Created ${label}`);
    this.addNotification({
      title: `Created in ${name}`,
      message: label,
      category: 'content',
      relatedModule: name,
      relatedId: record.id,
    });
    return record;
  }

  public updateContent(
    name: Exclude<ManagedCollectionName, 'auditLogs' | 'contactMessages' | 'notifications' | 'mediaFiles'>,
    id: string,
    payload: Record<string, unknown>,
    label: string,
  ): Record<string, unknown> | null {
    const list = this.db[name] as unknown as Array<Record<string, unknown>>;
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    const existing = list[idx];
    const updated: Record<string, unknown> = {
      ...existing,
      ...payload,
      id: existing.id,
      authorId: existing.authorId || ADMIN_ACTOR_UID,
      createdAt: existing.createdAt,
      updatedAt: nowIso(),
    };
    list[idx] = updated;
    this.addAuditLog('UPDATE', name, id, `Updated ${label}`);
    this.addNotification({
      title: `Updated in ${name}`,
      message: label,
      category: 'content',
      relatedModule: name,
      relatedId: id,
    });
    return updated;
  }

  public deleteContent(
    name: Exclude<ManagedCollectionName, 'auditLogs'>,
    id: string,
    label: string,
  ): { deleted: boolean; removedItem?: Record<string, unknown> } {
    const list = this.db[name] as unknown as Array<Record<string, unknown>>;
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) return { deleted: false };
    const [removedItem] = list.splice(idx, 1);
    this.save();
    this.addAuditLog('DELETE', name, id, `Deleted ${label}`);
    return { deleted: true, removedItem };
  }

  public createContactMessage(input: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): ContactMessage {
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
    this.db.contactMessages.unshift(record);
    this.save();
    this.addNotification({
      title: `New message from ${record.name}`,
      message: `Subject: ${record.subject}`,
      category: 'contact',
      severity: 'info',
      relatedModule: 'contact',
      relatedId: record.id,
    });
    return record;
  }

  public updateContactMessage(
    id: string,
    updates: { status: ContactMessage['status']; adminNote: string },
  ): ContactMessage | null {
    const idx = this.db.contactMessages.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    const updated: ContactMessage = {
      ...this.db.contactMessages[idx],
      status: updates.status,
      adminNote: updates.adminNote.slice(0, 1000),
      updatedAt: nowIso(),
    };
    this.db.contactMessages[idx] = updated;
    this.addAuditLog('UPDATE', 'contactMessages', id, `Marked contact submission as ${updates.status}`);
    return updated;
  }

  public markNotificationRead(id: string, isRead: boolean): NotificationItem | null {
    const idx = this.db.notifications.findIndex((n) => n.id === id);
    if (idx === -1) return null;
    this.db.notifications[idx] = { ...this.db.notifications[idx], isRead };
    this.save();
    return this.db.notifications[idx];
  }

  public addMediaFile(file: Omit<MediaFile, 'id' | 'createdAt' | 'uploadedBy'>): MediaFile {
    const record: MediaFile = {
      ...file,
      id: makeId('media'),
      uploadedBy: ADMIN_ACTOR_UID,
      createdAt: nowIso(),
    };
    this.db.mediaFiles.unshift(record);
    this.save();
    this.addAuditLog(
      file.storageType === 'local_server' ? 'UPLOAD' : 'CREATE',
      'mediaFiles',
      record.id!,
      file.storageType === 'local_server'
        ? `Uploaded media ${record.originalName} (${record.mimeType})`
        : `Registered external media reference ${record.originalName}`,
    );
    return record;
  }

  public seedStarterContent(): number {
    const fresh = buildInitialDb();
    this.db.profile = fresh.profile;
    this.db.settings = fresh.settings;
    this.db.experiences = fresh.experiences;
    this.db.projects = fresh.projects;
    this.db.skills = fresh.skills;
    this.db.communityActivities = fresh.communityActivities;
    this.db.blogCategories = fresh.blogCategories;
    this.db.blogPosts = fresh.blogPosts;
    const count =
      2 +
      fresh.experiences.length +
      fresh.projects.length +
      fresh.skills.length +
      fresh.communityActivities.length +
      fresh.blogCategories.length +
      fresh.blogPosts.length;
    this.save();
    this.addAuditLog('SEED', 'system', 'starter-content', `Initialized ${count} starter portfolio records`);
    this.addNotification({
      title: 'Starter content initialized',
      message: `${count} authentic profile and portfolio documents are now stored.`,
      category: 'system',
      relatedModule: 'system',
    });
    return count;
  }
}
