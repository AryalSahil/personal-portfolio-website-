import { adminFetch } from './adminSession.ts';
import { broadcastTabSync } from './liveSync.ts';
import type {
  Profile,
  Experience,
  Project,
  Certification,
  Skill,
  CommunityActivity,
  BlogCategory,
  BlogPost,
  ServiceItem,
  SpeakingTopic,
  SpeakingEvent,
  PricingPackage,
  ClientItem,
  TestimonialItem,
  CodingProfile,
  StartupItem,
  TeamMember,
  PageSetting,
  NavigationSetting,
  ContactMessage,
  MediaFile,
  NotificationItem,
  AuditLog,
  WebsiteSettings,
  MediaCategory,
  ContentStatus,
  TimestampValue,
} from '../shared/types.ts';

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
  version?: number;
  updatedAt?: string;
  profile: Profile;
  settings: WebsiteSettings;
  experiences: Experience[];
  projects: Project[];
  certifications: Certification[];
  skills: Skill[];
  communityActivities: CommunityActivity[];
  blogCategories: BlogCategory[];
  blogPosts: BlogPost[];
  services: ServiceItem[];
  speakingTopics: SpeakingTopic[];
  speakingEvents: SpeakingEvent[];
  pricingPackages: PricingPackage[];
  clients: ClientItem[];
  testimonials: TestimonialItem[];
  codingProfiles: CodingProfile[];
  startups: StartupItem[];
  teamMembers: TeamMember[];
  pageSettings: PageSetting[];
  navigationSettings: NavigationSetting[];
}

export async function fetchPublicPortfolio(versionHint?: number): Promise<PublicPortfolioData> {
  const url = versionHint ? `/api/portfolio?v=${encodeURIComponent(versionHint)}` : '/api/portfolio';
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error('Unable to load portfolio content from server.');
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
  broadcastTabSync({ module: 'profile', action: 'update', visibility: 'public_changed' });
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
  broadcastTabSync({ module: 'settings', action: 'update', visibility: 'public_changed' });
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
  broadcastTabSync({ module: collectionName, action: 'create', recordId: created.id, visibility: 'public_changed' });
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
  broadcastTabSync({ module: collectionName, action: 'update', recordId: id, visibility: 'public_changed' });
}

export async function updateContentStatus(
  collectionName: string,
  id: string,
  status: ContentStatus,
  label: string,
): Promise<void> {
  const response = await adminFetch(
    `/api/admin/collections/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, label }),
    },
  );
  await parseJsonOrThrow<unknown>(response, `Could not update status for ${label}.`);
  broadcastTabSync({ module: collectionName, action: 'status', recordId: id, visibility: 'public_changed' });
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
  broadcastTabSync({ module: collectionName, action: 'delete', recordId: id, visibility: 'public_changed' });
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

export async function cleanupOrphanedMedia(): Promise<{ removedRecords: number; removedFiles: number }> {
  const response = await adminFetch('/api/admin/media/cleanup', { method: 'POST' });
  return parseJsonOrThrow<{ removedRecords: number; removedFiles: number }>(
    response,
    'Could not clean up unused media files.',
  );
}

// --- Starter Data Initialization ---

export async function seedStarterContent(_actor?: { uid: string; email: string }): Promise<number> {
  const response = await adminFetch('/api/admin/seed', { method: 'POST' });
  const data = await parseJsonOrThrow<{ ok: boolean; count: number }>(
    response,
    'Could not initialize starter content.',
  );
  broadcastTabSync({ module: 'system', action: 'seed', visibility: 'public_changed' });
  return data.count;
}

export async function fetchDashboardOverview(): Promise<{
  meta?: { version: number; updatedAt: string };
  counts: {
    totalProjects: number;
    publishedProjects: number;
    totalCertifications: number;
    publishedPosts: number;
    totalMessages: number;
    unreadMessages: number;
    unreadNotifications: number;
    totalMedia: number;
    totalViews?: number;
  };
  statusBreakdown?: { published: number; draft: number; unpublished: number; archived: number };
  inquiryTrend?: Array<{ date: string; count: number }>;
  topViewedProjects?: Array<{ id: string; title: string; slug: string; status: string; views: number }>;
  topViewedPosts?: Array<{ id: string; title: string; slug: string; status: string; views: number }>;
  recentAuditLogs: AuditLog[];
  recentNotifications: NotificationItem[];
  recentMessages: ContactMessage[];
}> {
  const response = await adminFetch('/api/admin/overview');
  return parseJsonOrThrow(response, 'Unable to load dashboard metrics.');
}

// --- Anonymous View Counts ---

export async function trackAndGetPublicView(
  collection: 'projects' | 'blogPosts',
  slug: string,
): Promise<number> {
  const sessionKey = `viewed:${collection}:${slug}`;
  const alreadyViewed =
    typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionKey) === '1';

  if (alreadyViewed) {
    const res = await fetch(
      `/api/analytics/view/${encodeURIComponent(collection)}/${encodeURIComponent(slug)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return 0;
    const data = (await res.json().catch(() => ({}))) as { views?: number };
    return Number(data.views || 0);
  }

  const res = await fetch('/api/analytics/view', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collection, slug }),
  });
  if (!res.ok) return 0;
  try {
    sessionStorage.setItem(sessionKey, '1');
  } catch {
    // ignore storage errors
  }
  const data = (await res.json().catch(() => ({}))) as { views?: number };
  return Number(data.views || 0);
}

// --- Reorder Collection ---

export async function reorderContentDocs(
  collectionName: string,
  orderedIds: string[],
): Promise<void> {
  const response = await adminFetch(`/api/admin/collections/${encodeURIComponent(collectionName)}/reorder`, {
    method: 'POST',
    body: JSON.stringify({ orderedIds }),
  });
  await parseJsonOrThrow<{ ok: boolean; changed: number }>(response, 'Could not reorder items.');
  broadcastTabSync({ module: collectionName, action: 'update', recordId: 'sort-order', visibility: 'public_changed' });
}

// --- Draft Previews ---

export async function createPreviewLink(
  collection: 'projects' | 'blogPosts',
  id: string,
): Promise<{ token: string; previewPath: string; expiresAt: string; slug: string; status: string }> {
  const response = await adminFetch('/api/admin/preview-token', {
    method: 'POST',
    body: JSON.stringify({ collection, id }),
  });
  return parseJsonOrThrow(response, 'Could not generate preview link.');
}

export async function fetchPreviewRecord<T>(
  collection: 'projects' | 'blogPosts',
  slug: string,
  token?: string,
): Promise<T> {
  const qs = token ? `?token=${encodeURIComponent(token)}` : '';
  const response = await fetch(
    `/api/preview/${encodeURIComponent(collection)}/${encodeURIComponent(slug)}${qs}`,
    { credentials: 'include', cache: 'no-store' },
  );
  const data = await parseJsonOrThrow<{ item: T }>(response, 'Preview link is invalid or expired.');
  return data.item;
}

// --- Database Backup & Restore ---

export async function downloadDatabaseBackup(): Promise<string> {
  const response = await adminFetch('/api/admin/backup');
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Could not export backup.');
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export async function restoreDatabaseBackup(snapshot: unknown): Promise<{
  version: number;
  updatedAt: string;
  counts: Record<string, number>;
}> {
  const response = await adminFetch('/api/admin/restore', {
    method: 'POST',
    body: JSON.stringify(snapshot),
  });
  const data = await parseJsonOrThrow<{
    ok: boolean;
    version: number;
    updatedAt: string;
    counts: Record<string, number>;
  }>(response, 'Could not restore backup file.');
  broadcastTabSync({ module: 'system', action: 'seed', visibility: 'public_changed' });
  return data;
}
