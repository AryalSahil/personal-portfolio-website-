import { adminFetch } from './adminSession.ts';
import type {
  Profile,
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
  WebsiteSettings,
  MediaCategory,
  TimestampValue,
} from '../shared/types.ts';
import {
  INITIAL_PROFILE,
  INITIAL_SETTINGS,
  INITIAL_EXPERIENCES,
  INITIAL_PROJECTS,
  INITIAL_SKILLS,
  INITIAL_COMMUNITY,
  INITIAL_BLOG_CATEGORIES,
  INITIAL_BLOG_POSTS,
} from '../shared/seedData.ts';

export function formatTimestamp(value: TimestampValue | undefined): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? value
      : d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  if (value instanceof Date) {
    return value.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  return '—';
}

export function formatDateTime(value: TimestampValue | undefined): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'string') date = new Date(value);
  else if (value instanceof Date) date = value;
  else if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    date = value.toDate();
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function parseJsonOrThrow<T>(response: Response, fallbackMsg: string): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { error?: string }).error || fallbackMsg);
  }
  return data as T;
}

// --- Public Portfolio Loaders ---

export interface PublicPortfolioData {
  profile: Profile;
  settings: WebsiteSettings;
  experiences: Experience[];
  projects: Project[];
  certifications: Certification[];
  skills: Skill[];
  communityActivities: CommunityActivity[];
  blogCategories: BlogCategory[];
  blogPosts: BlogPost[];
}

export async function fetchPublicPortfolio(): Promise<PublicPortfolioData> {
  const response = await fetch('/api/portfolio');
  if (!response.ok) {
    return {
      profile: INITIAL_PROFILE,
      settings: INITIAL_SETTINGS,
      experiences: INITIAL_EXPERIENCES.map((item, idx) => ({ ...item, id: `starter-exp-${idx}` })),
      projects: INITIAL_PROJECTS.map((item, idx) => ({ ...item, id: `starter-proj-${idx}` })),
      certifications: [],
      skills: INITIAL_SKILLS.map((item, idx) => ({ ...item, id: `starter-skill-${idx}` })),
      communityActivities: INITIAL_COMMUNITY.map((item, idx) => ({ ...item, id: `starter-comm-${idx}` })),
      blogCategories: INITIAL_BLOG_CATEGORIES.map((item, idx) => ({ ...item, id: `starter-cat-${idx}` })),
      blogPosts: INITIAL_BLOG_POSTS.map((item, idx) => ({ ...item, id: `starter-post-${idx}` })),
    };
  }
  return (await response.json()) as PublicPortfolioData;
}

// --- Public Contact Submission ---

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
  elapsedMs?: number;
}): Promise<void> {
  const response = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseJsonOrThrow<{ accepted: boolean }>(response, 'Could not submit your message. Please try again.');
}

// --- Admin Collection Fetchers & CRUD (HTTP-only Cookie + CSRF) ---

export async function fetchAdminCollection<T>(
  collectionName: string,
  orderField?: string,
  maxItems = 100,
): Promise<T[]> {
  const params = new URLSearchParams({ limit: String(maxItems) });
  if (orderField) params.set('orderBy', orderField);
  const response = await adminFetch(`/api/admin/collections/${encodeURIComponent(collectionName)}?${params}`);
  const data = await parseJsonOrThrow<{ items: T[] }>(response, `Could not load ${collectionName}.`);
  return data.items || [];
}

export async function fetchAdminProfile(): Promise<Profile> {
  const response = await adminFetch('/api/admin/profile');
  return parseJsonOrThrow<Profile>(response, 'Could not load profile.');
}

export async function saveAdminProfile(
  data: Omit<Profile, 'id' | 'updatedAt' | 'updatedBy'>,
  _actor?: { uid: string; email: string },
): Promise<void> {
  const response = await adminFetch('/api/admin/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  await parseJsonOrThrow<Profile>(response, 'Could not save profile.');
}

export async function fetchAdminSettings(): Promise<WebsiteSettings> {
  const response = await adminFetch('/api/admin/settings');
  return parseJsonOrThrow<WebsiteSettings>(response, 'Could not load settings.');
}

export async function saveAdminSettings(
  data: Omit<WebsiteSettings, 'id' | 'updatedAt' | 'updatedBy'>,
  _actor?: { uid: string; email: string },
): Promise<void> {
  const response = await adminFetch('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  await parseJsonOrThrow<WebsiteSettings>(response, 'Could not save settings.');
}

export async function createContentDoc(
  collectionName: string,
  payload: Record<string, unknown>,
  _actor: { uid: string; email: string },
  label: string,
): Promise<string> {
  const response = await adminFetch(`/api/admin/collections/${encodeURIComponent(collectionName)}`, {
    method: 'POST',
    body: JSON.stringify({ data: payload, label }),
  });
  const created = await parseJsonOrThrow<{ id: string }>(response, `Could not create ${label}.`);
  return created.id;
}

export async function updateContentDoc(
  collectionName: string,
  id: string,
  payload: Record<string, unknown>,
  _actor: { uid: string; email: string },
  label: string,
): Promise<void> {
  const response = await adminFetch(
    `/api/admin/collections/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ data: payload, label }),
    },
  );
  await parseJsonOrThrow<unknown>(response, `Could not update ${label}.`);
}

export async function deleteContentDoc(
  collectionName: string,
  id: string,
  _actor: { uid: string; email: string },
  label: string,
): Promise<void> {
  const params = new URLSearchParams({ label });
  const response = await adminFetch(
    `/api/admin/collections/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}?${params}`,
    { method: 'DELETE' },
  );
  await parseJsonOrThrow<unknown>(response, `Could not delete ${label}.`);
}

// --- Contact Messages ---

export async function updateContactMessage(
  id: string,
  updates: { status: ContactMessage['status']; adminNote: string },
  _actor?: { uid: string; email: string },
): Promise<void> {
  const response = await adminFetch(`/api/admin/contact-messages/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  await parseJsonOrThrow<ContactMessage>(response, 'Could not update message.');
}

// --- Notifications ---

export async function markNotificationRead(id: string, isRead: boolean): Promise<void> {
  const response = await adminFetch(`/api/admin/notifications/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ isRead }),
  });
  await parseJsonOrThrow<NotificationItem>(response, 'Could not update notification.');
}

// --- Media Library ---

export async function uploadMediaFile(
  file: File,
  category: MediaCategory,
  altText: string,
  _actor?: { uid: string; email: string },
): Promise<MediaFile> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('category', category);
  formData.append('altText', altText);

  const response = await adminFetch('/api/media/upload', {
    method: 'POST',
    body: formData,
  });
  return parseJsonOrThrow<MediaFile>(response, 'Upload failed.');
}

export async function addExternalMediaLink(
  payload: { originalName: string; url: string; mimeType: string; category: MediaCategory; altText: string },
  _actor?: { uid: string; email: string },
): Promise<string> {
  const response = await adminFetch('/api/admin/media/external', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const created = await parseJsonOrThrow<MediaFile>(response, 'Could not add media link.');
  return created.id || '';
}

export async function deleteMediaRecord(
  file: MediaFile,
  actor: { uid: string; email: string },
): Promise<void> {
  if (!file.id) return;
  await deleteContentDoc('mediaFiles', file.id, actor, file.originalName);
}

// --- Starter Data Initialization ---

export async function seedStarterContent(_actor?: { uid: string; email: string }): Promise<number> {
  const response = await adminFetch('/api/admin/seed', { method: 'POST' });
  const data = await parseJsonOrThrow<{ ok: boolean; count: number }>(
    response,
    'Could not initialize starter content.',
  );
  return data.count;
}

export async function fetchDashboardOverview(): Promise<{
  counts: {
    totalProjects: number;
    publishedProjects: number;
    totalCertifications: number;
    publishedPosts: number;
    totalMessages: number;
    unreadMessages: number;
    unreadNotifications: number;
    totalMedia: number;
  };
  recentAuditLogs: AuditLog[];
  recentNotifications: NotificationItem[];
  recentMessages: ContactMessage[];
}> {
  const response = await adminFetch('/api/admin/overview');
  return parseJsonOrThrow(response, 'Unable to load dashboard metrics.');
}
