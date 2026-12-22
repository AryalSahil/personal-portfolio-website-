import { adminFetch } from './adminSession.ts';
import { apiUrl } from './apiConfig.ts';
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
  MaintenanceConfig,
  MaintenanceHistoryEntry,
  EvaluatedMaintenanceState,
  PublicMaintenanceInfo,
  SystemHealthSnapshot,
  IdentityProfileLink,
  ProgramShowcaseKey,
  ProgramShowcaseConfig,
  SeoAuditReport,
  BrandingSettings,
  UploadSettings,
  SocialLinkItem,
  MediaUsageReference,
  EducationItem,
  EducationAnalyticsEventType,
  EducationAnalyticsSnapshot,
} from '../shared/types.ts';
import { getInMemoryCsrfToken } from './adminSession.ts';

export class MaintenanceModeError extends Error {
  public readonly maintenance: PublicMaintenanceInfo;
  constructor(maintenance: PublicMaintenanceInfo) {
    super(maintenance.message || 'This website is currently undergoing maintenance.');
    this.name = 'MaintenanceModeError';
    this.maintenance = maintenance;
  }
}

async function fetchWithTimeout(input: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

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
  branding?: BrandingSettings;
  experiences: Experience[];
  education?: EducationItem[];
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
  identityLinks?: IdentityProfileLink[];
  socialLinks?: SocialLinkItem[];
  programShowcases?: Record<ProgramShowcaseKey, ProgramShowcaseConfig>;
  maintenance?: PublicMaintenanceInfo;
}

export async function fetchPublicPortfolio(versionHint?: number): Promise<PublicPortfolioData> {
  const params = new URLSearchParams();
  if (versionHint) params.set('v', String(versionHint));
  params.set('_ts', String(Date.now()));
  const url = apiUrl(`/api/portfolio?${params.toString()}`);
  const maxAttempts = 3;
  let lastError: Error = new Error('Unable to load portfolio content from server.');

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetchWithTimeout(
        url,
        {
          cache: 'no-store',
          credentials: 'include',
          headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
        },
        10_000,
      );
      const contentType = response.headers.get('content-type') || '';

      if (response.status === 503 && contentType.includes('application/json')) {
        const body = (await response.json().catch(() => ({}))) as {
          code?: string;
          maintenance?: PublicMaintenanceInfo;
        };
        if (body.code === 'MAINTENANCE_MODE' && body.maintenance) {
          throw new MaintenanceModeError(body.maintenance);
        }
      }

      if (!response.ok) {
        lastError = new Error(
          response.status === 404
            ? 'Portfolio API endpoint was not found. Please verify deployment routing.'
            : `Unable to load portfolio content (HTTP ${response.status}).`,
        );
        if (response.status >= 500 && attempt < maxAttempts) {
          await new Promise((r) => window.setTimeout(r, 450 * attempt));
          continue;
        }
        throw lastError;
      }

      if (!contentType.includes('application/json')) {
        throw new Error(
          'The server returned an unexpected non-JSON response. Check API routing or VITE_API_BASE_URL configuration.',
        );
      }

      return (await response.json()) as PublicPortfolioData;
    } catch (err) {
      if (err instanceof MaintenanceModeError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = new Error('Request timed out while contacting the server.');
      } else if (err instanceof Error) {
        lastError = err;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => window.setTimeout(r, 450 * attempt));
        continue;
      }
    }
  }

  throw lastError;
}

export async function fetchPublicEducation(): Promise<{
  education: EducationItem[];
  items: EducationItem[];
  version: number;
  updatedAt: string;
}> {
  const url = apiUrl(`/api/education?_ts=${Date.now()}`);
  const response = await fetchWithTimeout(
    url,
    {
      cache: 'no-store',
      credentials: 'include',
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    },
    10_000,
  );
  const contentType = response.headers.get('content-type') || '';
  if (response.status === 503 && contentType.includes('application/json')) {
    const body = (await response.json().catch(() => ({}))) as {
      code?: string;
      maintenance?: PublicMaintenanceInfo;
    };
    if (body.code === 'MAINTENANCE_MODE' && body.maintenance) {
      throw new MaintenanceModeError(body.maintenance);
    }
  }
  return parseJsonOrThrow(response, 'Could not load education records from server.');
}

export async function fetchPublicMaintenanceStatus(): Promise<
  PublicMaintenanceInfo & { bypassedByAdmin?: boolean; bypassedByIp?: boolean }
> {
  const response = await fetchWithTimeout(
    apiUrl('/api/maintenance/status'),
    { cache: 'no-store', credentials: 'include' },
    8000,
  );
  return parseJsonOrThrow(response, 'Could not fetch maintenance status.');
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
  const response = await fetch(apiUrl('/api/contact'), {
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

export async function createEducationRecord(
  payload: Record<string, unknown>,
  label: string,
): Promise<EducationItem> {
  const response = await adminFetch('/api/admin/collections/education', {
    method: 'POST',
    body: JSON.stringify({ data: payload, label }),
  });
  const created = await parseJsonOrThrow<EducationItem>(response, `Could not create ${label}.`);
  if (!created || !created.id) {
    throw new Error('Server did not return the saved education record.');
  }
  broadcastTabSync({ module: 'education', action: 'create', recordId: created.id, visibility: 'public_changed' });
  return created;
}

export async function updateEducationRecord(
  id: string,
  payload: Record<string, unknown>,
  label: string,
): Promise<EducationItem> {
  const response = await adminFetch(`/api/admin/collections/education/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ data: payload, label }),
  });
  const updated = await parseJsonOrThrow<EducationItem>(response, `Could not update ${label}.`);
  if (!updated || !updated.id) {
    throw new Error('Server did not return the updated education record.');
  }
  broadcastTabSync({ module: 'education', action: 'update', recordId: updated.id, visibility: 'public_changed' });
  return updated;
}

export async function updateEducationStatus(
  id: string,
  status: ContentStatus,
  label: string,
): Promise<EducationItem> {
  const response = await adminFetch(
    `/api/admin/collections/education/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, label }),
    },
  );
  const updated = await parseJsonOrThrow<EducationItem>(response, `Could not update status for ${label}.`);
  if (!updated || !updated.id) {
    throw new Error('Server did not confirm the updated education status.');
  }
  broadcastTabSync({ module: 'education', action: 'status', recordId: updated.id, visibility: 'public_changed' });
  return updated;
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
  extras?: { title?: string; description?: string },
): Promise<MediaFile> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('category', category);
  formData.append('altText', altText);
  if (extras?.title) formData.append('title', extras.title);
  if (extras?.description) formData.append('description', extras.description);

  const response = await adminFetch('/api/media/upload', {
    method: 'POST',
    body: formData,
  });
  return parseJsonOrThrow<MediaFile>(response, 'Upload failed.');
}

export function uploadMediaFileWithProgress(
  file: File,
  options: {
    category: MediaCategory;
    altText?: string;
    title?: string;
    description?: string;
    replaceId?: string;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  },
): Promise<MediaFile> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', options.category);
    formData.append('altText', options.altText || '');
    if (options.title) formData.append('title', options.title);
    if (options.description) formData.append('description', options.description);

    const xhr = new XMLHttpRequest();
    const endpoint = options.replaceId
      ? apiUrl(`/api/admin/media/${encodeURIComponent(options.replaceId)}/replace`)
      : apiUrl('/api/media/upload');

    xhr.open('POST', endpoint, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    const csrf = getInMemoryCsrfToken();
    if (csrf) {
      xhr.setRequestHeader('X-CSRF-Token', csrf);
    }

    if (options.signal) {
      if (options.signal.aborted) {
        reject(new DOMException('Upload cancelled.', 'AbortError'));
        return;
      }
      options.signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && options.onProgress) {
        options.onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}') as MediaFile & { error?: string };
        if (xhr.status >= 200 && xhr.status < 300) {
          if (options.onProgress) options.onProgress(100);
          broadcastTabSync({ module: 'mediaFiles', action: options.replaceId ? 'update' : 'create', visibility: 'public_changed' });
          resolve(data);
        } else {
          reject(new Error(data.error || `Upload failed (HTTP ${xhr.status}).`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled.', 'AbortError'));
    xhr.send(formData);
  });
}

export async function addExternalMediaLink(
  payload: {
    originalName: string;
    url: string;
    mimeType: string;
    category: MediaCategory;
    altText: string;
    title?: string;
    description?: string;
  },
  _actor?: { uid: string; email: string },
): Promise<MediaFile> {
  const response = await adminFetch('/api/admin/media/external', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<MediaFile>(response, 'Could not add media link.');
}

export async function updateMediaMetadata(
  id: string,
  updates: Partial<Pick<MediaFile, 'originalName' | 'category' | 'altText' | 'title' | 'description' | 'aspectRatio' | 'objectPosition'>>,
): Promise<MediaFile> {
  const response = await adminFetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return parseJsonOrThrow<MediaFile>(response, 'Could not update media metadata.');
}

export async function fetchMediaUsage(id: string): Promise<{ id: string; url: string; usage: MediaUsageReference[] }> {
  const response = await adminFetch(`/api/admin/media/${encodeURIComponent(id)}/usage`);
  return parseJsonOrThrow(response, 'Could not check media usage.');
}

export async function deleteMediaRecord(
  file: MediaFile,
  _actor?: { uid: string; email: string },
  force = false,
): Promise<{ deleted: true } | { inUse: true; usage: MediaUsageReference[]; error: string }> {
  if (!file.id) return { deleted: true };
  const params = new URLSearchParams({ label: file.originalName });
  if (force) params.set('force', 'true');
  const response = await adminFetch(`/api/admin/collections/mediaFiles/${encodeURIComponent(file.id)}?${params}`, {
    method: 'DELETE',
  });
  if (response.status === 409) {
    const body = (await response.json().catch(() => ({}))) as { error?: string; usage?: MediaUsageReference[] };
    return { inUse: true, usage: body.usage || [], error: body.error || 'File is currently in use.' };
  }
  await parseJsonOrThrow(response, `Could not delete ${file.originalName}.`);
  return { deleted: true };
}

export async function cleanupOrphanedMedia(): Promise<{ removedRecords: number; removedFiles: number }> {
  const response = await adminFetch('/api/admin/media/cleanup', { method: 'POST' });
  return parseJsonOrThrow<{ removedRecords: number; removedFiles: number }>(
    response,
    'Could not clean up unused media files.',
  );
}

// --- Branding & Upload Settings ---

export async function fetchAdminBranding(): Promise<BrandingSettings> {
  const response = await adminFetch('/api/admin/branding');
  return parseJsonOrThrow<BrandingSettings>(response, 'Could not load branding settings.');
}

export async function saveAdminBranding(
  data: Omit<BrandingSettings, 'updatedBy' | 'updatedAt'>,
): Promise<BrandingSettings> {
  const response = await adminFetch('/api/admin/branding', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  const saved = await parseJsonOrThrow<BrandingSettings>(response, 'Could not save branding settings.');
  broadcastTabSync({ module: 'branding', action: 'update', recordId: 'global', visibility: 'public_changed' });
  return saved;
}

export async function fetchAdminUploadSettings(): Promise<UploadSettings> {
  const response = await adminFetch('/api/admin/upload-settings');
  return parseJsonOrThrow<UploadSettings>(response, 'Could not load upload settings.');
}

export async function saveAdminUploadSettings(
  data: Omit<UploadSettings, 'updatedBy' | 'updatedAt'>,
): Promise<UploadSettings> {
  const response = await adminFetch('/api/admin/upload-settings', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return parseJsonOrThrow<UploadSettings>(response, 'Could not save upload settings.');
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
      apiUrl(`/api/analytics/view/${encodeURIComponent(collection)}/${encodeURIComponent(slug)}`),
      { cache: 'no-store' },
    );
    if (!res.ok) return 0;
    const data = (await res.json().catch(() => ({}))) as { views?: number };
    return Number(data.views || 0);
  }

  const res = await fetch(apiUrl('/api/analytics/view'), {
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

// --- Education Analytics ---

export async function trackEducationEvent(
  eventType: EducationAnalyticsEventType,
  entryId?: string,
): Promise<void> {
  try {
    await fetch(apiUrl('/api/analytics/education-event'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entryId ? { eventType, entryId } : { eventType }),
    });
  } catch {
    // Analytics must never interrupt user browsing
  }
}

export async function fetchEducationAnalytics(): Promise<EducationAnalyticsSnapshot> {
  const response = await adminFetch('/api/admin/education/analytics');
  return parseJsonOrThrow<EducationAnalyticsSnapshot>(
    response,
    'Could not load education analytics.',
  );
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
    apiUrl(`/api/preview/${encodeURIComponent(collection)}/${encodeURIComponent(slug)}${qs}`),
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

// --- Maintenance Mode Admin API ---

export interface AdminMaintenanceResponse {
  config: MaintenanceConfig;
  state: EvaluatedMaintenanceState;
  history: MaintenanceHistoryEntry[];
}

export async function fetchAdminMaintenance(): Promise<AdminMaintenanceResponse> {
  const response = await adminFetch('/api/admin/maintenance');
  return parseJsonOrThrow<AdminMaintenanceResponse>(response, 'Could not load maintenance settings.');
}

export async function saveAdminMaintenance(
  config: Omit<MaintenanceConfig, 'updatedBy' | 'updatedAt'>,
): Promise<AdminMaintenanceResponse> {
  const response = await adminFetch('/api/admin/maintenance', {
    method: 'PUT',
    body: JSON.stringify(config),
  });
  const saved = await parseJsonOrThrow<AdminMaintenanceResponse>(
    response,
    'Could not save maintenance settings.',
  );
  broadcastTabSync({ module: 'maintenance', action: 'status', recordId: 'site', visibility: 'public_changed' });
  return saved;
}

// --- System Health Monitoring API ---

export async function fetchSystemHealth(): Promise<SystemHealthSnapshot> {
  const response = await adminFetch('/api/admin/health');
  return parseJsonOrThrow<SystemHealthSnapshot>(response, 'Could not load system health metrics.');
}

export async function clearSystemErrorLog(): Promise<void> {
  const response = await adminFetch('/api/admin/health/clear-errors', { method: 'POST' });
  await parseJsonOrThrow<{ ok: boolean }>(response, 'Could not clear error logs.');
}

// --- Personal Brand SEO Command Center API ---

export async function fetchSeoAudit(): Promise<SeoAuditReport> {
  const response = await adminFetch('/api/admin/seo/audit');
  return parseJsonOrThrow<SeoAuditReport>(response, 'Could not run SEO audit.');
}

export async function fetchProgramShowcases(): Promise<Record<ProgramShowcaseKey, ProgramShowcaseConfig>> {
  const response = await adminFetch('/api/admin/seo/program-showcases');
  return parseJsonOrThrow<Record<ProgramShowcaseKey, ProgramShowcaseConfig>>(
    response,
    'Could not load program showcase settings.',
  );
}

export async function saveProgramShowcase(
  key: ProgramShowcaseKey,
  config: ProgramShowcaseConfig,
): Promise<ProgramShowcaseConfig> {
  const response = await adminFetch(`/api/admin/seo/program-showcases/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: JSON.stringify(config),
  });
  const saved = await parseJsonOrThrow<ProgramShowcaseConfig>(
    response,
    'Could not save program showcase page.',
  );
  broadcastTabSync({ module: 'programShowcases', action: 'update', recordId: key, visibility: 'public_changed' });
  return saved;
}
