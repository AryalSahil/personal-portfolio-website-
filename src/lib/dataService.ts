import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, authFetch } from './firebase.ts';
import type {
  AdminUser,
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
  NotificationCategory,
  NotificationSeverity,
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

function normalizeDoc<T>(id: string, data: Record<string, unknown>): T {
  return { id, ...data } as T;
}

export function formatTimestamp(value: TimestampValue | undefined): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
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
  const [
    profileSnap,
    settingsSnap,
    expSnap,
    projSnap,
    certSnap,
    skillSnap,
    commSnap,
    catSnap,
    postSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'profiles', 'primary')).catch(() => null),
    getDoc(doc(db, 'settings', 'site')).catch(() => null),
    getDocs(query(collection(db, 'experiences'), where('status', '==', 'published'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'projects'), where('status', '==', 'published'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'certifications'), where('status', '==', 'published'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'skills'), where('status', '==', 'published'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'communityActivities'), where('status', '==', 'published'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'blogCategories'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'blogPosts'), where('status', '==', 'published'), limit(50))).catch(() => null),
  ]);

  const sortByOrder = <T extends { sortOrder?: number }>(items: T[]) =>
    items.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));

  const profile =
    profileSnap && profileSnap.exists()
      ? normalizeDoc<Profile>(profileSnap.id, profileSnap.data())
      : INITIAL_PROFILE;

  const settings =
    settingsSnap && settingsSnap.exists()
      ? normalizeDoc<WebsiteSettings>(settingsSnap.id, settingsSnap.data())
      : INITIAL_SETTINGS;

  const experiences =
    expSnap && !expSnap.empty
      ? sortByOrder(expSnap.docs.map((d) => normalizeDoc<Experience>(d.id, d.data())))
      : INITIAL_EXPERIENCES.map((item, idx) => ({ ...item, id: `starter-exp-${idx}` }));

  const projects =
    projSnap && !projSnap.empty
      ? sortByOrder(projSnap.docs.map((d) => normalizeDoc<Project>(d.id, d.data())))
      : INITIAL_PROJECTS.map((item, idx) => ({ ...item, id: `starter-proj-${idx}` }));

  const certifications =
    certSnap && !certSnap.empty
      ? sortByOrder(certSnap.docs.map((d) => normalizeDoc<Certification>(d.id, d.data())))
      : [];

  const skills =
    skillSnap && !skillSnap.empty
      ? sortByOrder(skillSnap.docs.map((d) => normalizeDoc<Skill>(d.id, d.data())))
      : INITIAL_SKILLS.map((item, idx) => ({ ...item, id: `starter-skill-${idx}` }));

  const communityActivities =
    commSnap && !commSnap.empty
      ? sortByOrder(commSnap.docs.map((d) => normalizeDoc<CommunityActivity>(d.id, d.data())))
      : INITIAL_COMMUNITY.map((item, idx) => ({ ...item, id: `starter-comm-${idx}` }));

  const blogCategories =
    catSnap && !catSnap.empty
      ? catSnap.docs.map((d) => normalizeDoc<BlogCategory>(d.id, d.data()))
      : INITIAL_BLOG_CATEGORIES.map((item, idx) => ({ ...item, id: `starter-cat-${idx}` }));

  const blogPosts =
    postSnap && !postSnap.empty
      ? postSnap.docs
          .map((d) => normalizeDoc<BlogPost>(d.id, d.data()))
          .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))
      : INITIAL_BLOG_POSTS.map((item, idx) => ({ ...item, id: `starter-post-${idx}` }));

  return {
    profile,
    settings,
    experiences,
    projects,
    certifications,
    skills,
    communityActivities,
    blogCategories,
    blogPosts,
  };
}

// --- Public Contact Submission (preflight API + Firestore + Notification) ---

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
  elapsedMs?: number;
}): Promise<void> {
  const response = await fetch('/api/contact/preflight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.accepted) {
    throw new Error(data.error || 'Could not validate contact submission.');
  }

  const validated = data.validated as {
    name: string;
    email: string;
    subject: string;
    message: string;
  };

  try {
    // Do NOT include adminNote on public create (enforced by Firestore rules)
    const docRef = await addDoc(collection(db, 'contactMessages'), {
      name: validated.name,
      email: validated.email,
      subject: validated.subject,
      message: validated.message,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, 'notifications'), {
      title: `New message from ${validated.name}`.slice(0, 160),
      message: `Subject: ${validated.subject}`.slice(0, 600),
      category: 'contact',
      severity: 'info',
      isRead: false,
      relatedModule: 'contact',
      relatedId: docRef.id,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'contactMessages');
  }
}

// --- Audit Log & Notification Helpers ---

export async function recordAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  module: string;
  recordId: string;
  summary: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorUid: params.actorUid.slice(0, 128),
      actorEmail: params.actorEmail.slice(0, 200),
      action: params.action.slice(0, 80),
      module: params.module.slice(0, 80),
      recordId: params.recordId.slice(0, 128),
      summary: params.summary.slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log write failed:', error);
  }
}

export async function createAdminNotification(params: {
  title: string;
  message: string;
  category: NotificationCategory;
  severity?: NotificationSeverity;
  relatedModule?: string;
  relatedId?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 600),
      category: params.category,
      severity: params.severity || 'info',
      isRead: false,
      relatedModule: (params.relatedModule || params.category).slice(0, 80),
      relatedId: (params.relatedId || '').slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Notification write failed:', error);
  }
}

// --- Generic Admin Collection Fetchers ---

export async function fetchAdminCollection<T>(
  collectionName: string,
  orderField?: string,
  maxItems = 100,
): Promise<T[]> {
  try {
    const q = orderField
      ? query(collection(db, collectionName), orderBy(orderField, 'desc'), limit(maxItems))
      : query(collection(db, collectionName), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<T>(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function fetchAdminProfile(): Promise<Profile> {
  try {
    const snap = await getDoc(doc(db, 'profiles', 'primary'));
    if (snap.exists()) return normalizeDoc<Profile>(snap.id, snap.data());
    return INITIAL_PROFILE;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'profiles/primary');
  }
}

export async function saveAdminProfile(
  data: Omit<Profile, 'id' | 'updatedAt' | 'updatedBy'>,
  actor: { uid: string; email: string },
): Promise<void> {
  const path = 'profiles/primary';
  try {
    await setDoc(doc(db, 'profiles', 'primary'), {
      ...data,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE',
      module: 'profile',
      recordId: 'primary',
      summary: `Updated portfolio profile for ${data.fullName}`,
    });
    await createAdminNotification({
      title: 'Profile updated',
      message: `Changes saved to public profile (${data.fullName}).`,
      category: 'content',
      relatedModule: 'profile',
      relatedId: 'primary',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminSettings(): Promise<WebsiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (snap.exists()) return normalizeDoc<WebsiteSettings>(snap.id, snap.data());
    return INITIAL_SETTINGS;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/site');
  }
}

export async function saveAdminSettings(
  data: Omit<WebsiteSettings, 'id' | 'updatedAt' | 'updatedBy'>,
  actor: { uid: string; email: string },
): Promise<void> {
  const path = 'settings/site';
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      ...data,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE',
      module: 'settings',
      recordId: 'site',
      summary: 'Updated website SEO & visibility settings',
    });
    await createAdminNotification({
      title: 'Settings updated',
      message: `Site title and SEO configuration saved.`,
      category: 'system',
      relatedModule: 'settings',
      relatedId: 'site',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createContentDoc(
  collectionName: string,
  payload: Record<string, unknown>,
  actor: { uid: string; email: string },
  label: string,
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, collectionName), {
      ...payload,
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'CREATE',
      module: collectionName,
      recordId: ref.id,
      summary: `Created ${label}`,
    });
    await createAdminNotification({
      title: `Created in ${collectionName}`,
      message: label,
      category: 'content',
      relatedModule: collectionName,
      relatedId: ref.id,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, collectionName);
  }
}

export async function updateContentDoc(
  collectionName: string,
  id: string,
  payload: Record<string, unknown>,
  actor: { uid: string; email: string },
  label: string,
): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await updateDoc(doc(db, collectionName, id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE',
      module: collectionName,
      recordId: id,
      summary: `Updated ${label}`,
    });
    await createAdminNotification({
      title: `Updated in ${collectionName}`,
      message: label,
      category: 'content',
      relatedModule: collectionName,
      relatedId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContentDoc(
  collectionName: string,
  id: string,
  actor: { uid: string; email: string },
  label: string,
): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'DELETE',
      module: collectionName,
      recordId: id,
      summary: `Deleted ${label}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Contact Messages ---

export async function updateContactMessage(
  id: string,
  updates: { status: ContactMessage['status']; adminNote: string },
  actor: { uid: string; email: string },
): Promise<void> {
  const path = `contactMessages/${id}`;
  try {
    await updateDoc(doc(db, 'contactMessages', id), {
      status: updates.status,
      adminNote: updates.adminNote.slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPDATE',
      module: 'contactMessages',
      recordId: id,
      summary: `Marked contact submission as ${updates.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Notifications ---

export async function markNotificationRead(
  id: string,
  isRead: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { isRead });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

// --- Media Library (server file storage + Firestore metadata) ---

export async function uploadMediaFile(
  file: File,
  category: MediaCategory,
  altText: string,
  actor: { uid: string; email: string },
): Promise<MediaFile> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await authFetch('/api/media/upload', {
    method: 'POST',
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    await createAdminNotification({
      title: 'Media upload failed',
      message: `${file.name}: ${data.error || 'Upload rejected'}`,
      category: 'upload',
      severity: 'warning',
      relatedModule: 'media',
    });
    throw new Error(data.error || 'Upload failed.');
  }

  try {
    const metadata = {
      filename: String(data.filename),
      originalName: String(data.originalName || file.name).slice(0, 200),
      mimeType: String(data.mimeType || file.type).slice(0, 120),
      sizeBytes: Number(data.sizeBytes || file.size),
      url: String(data.url),
      category,
      altText: altText.slice(0, 240),
      storageType: 'local_server' as const,
      uploadedBy: actor.uid,
      createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'mediaFiles'), metadata);
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'UPLOAD',
      module: 'mediaFiles',
      recordId: ref.id,
      summary: `Uploaded media ${metadata.originalName} (${metadata.mimeType})`,
    });
    return {
      id: ref.id,
      filename: metadata.filename,
      originalName: metadata.originalName,
      mimeType: metadata.mimeType,
      sizeBytes: metadata.sizeBytes,
      url: metadata.url,
      category: metadata.category,
      altText: metadata.altText,
      storageType: metadata.storageType,
      uploadedBy: metadata.uploadedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'mediaFiles');
  }
}

export async function addExternalMediaLink(
  payload: { originalName: string; url: string; mimeType: string; category: MediaCategory; altText: string },
  actor: { uid: string; email: string },
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'mediaFiles'), {
      filename: payload.originalName.slice(0, 200),
      originalName: payload.originalName.slice(0, 200),
      mimeType: payload.mimeType.slice(0, 120),
      sizeBytes: 0,
      url: payload.url.slice(0, 600),
      category: payload.category,
      altText: payload.altText.slice(0, 240),
      storageType: 'external_url',
      uploadedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'CREATE',
      module: 'mediaFiles',
      recordId: ref.id,
      summary: `Registered external media reference ${payload.originalName}`,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'mediaFiles');
  }
}

export async function deleteMediaRecord(
  file: MediaFile,
  actor: { uid: string; email: string },
): Promise<void> {
  if (!file.id) return;
  if (file.storageType === 'local_server' && file.filename) {
    await authFetch(`/api/media/file/${encodeURIComponent(file.filename)}`, {
      method: 'DELETE',
    }).catch((err) => console.warn('Local file cleanup warning:', err));
  }
  await deleteContentDoc('mediaFiles', file.id, actor, file.originalName);
}

// --- Admin Users (RBAC — super_admin only) ---

export async function saveAdminUser(
  payload: { uid: string; email: string; displayName: string; role: AdminUser['role']; active: boolean },
  isNew: boolean,
  actor: { uid: string; email: string },
): Promise<void> {
  const path = `admins/${payload.uid}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'admins', payload.uid), {
        uid: payload.uid,
        email: payload.email,
        displayName: payload.displayName,
        role: payload.role,
        active: payload.active,
        addedBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'admins', payload.uid), {
        email: payload.email,
        displayName: payload.displayName,
        role: payload.role,
        active: payload.active,
        updatedAt: serverTimestamp(),
      });
    }
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: isNew ? 'CREATE_ADMIN' : 'UPDATE_ADMIN',
      module: 'admins',
      recordId: payload.uid,
      summary: `${isNew ? 'Added' : 'Updated'} admin ${payload.email} (${payload.role}, ${payload.active ? 'active' : 'inactive'})`,
    });
    await createAdminNotification({
      title: isNew ? 'Administrator added' : 'Administrator updated',
      message: `${payload.displayName} (${payload.role})`,
      category: 'security',
      relatedModule: 'admins',
      relatedId: payload.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdminUser(uid: string, email: string, actor: { uid: string; email: string }): Promise<void> {
  await deleteContentDoc('admins', uid, actor, `admin ${email}`);
}

// --- Explicit One-Click Starter Seeding (run only by verified Admin click) ---

export async function seedStarterContent(actor: { uid: string; email: string }): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;

  // Profile
  batch.set(doc(db, 'profiles', 'primary'), {
    fullName: INITIAL_PROFILE.fullName,
    tagline: INITIAL_PROFILE.tagline,
    shortBio: INITIAL_PROFILE.shortBio,
    aboutIntro: INITIAL_PROFILE.aboutIntro,
    educationInstitution: INITIAL_PROFILE.educationInstitution,
    educationDegree: INITIAL_PROFILE.educationDegree,
    expectedGraduation: INITIAL_PROFILE.expectedGraduation,
    location: INITIAL_PROFILE.location,
    avatarUrl: INITIAL_PROFILE.avatarUrl,
    heroImageUrl: INITIAL_PROFILE.heroImageUrl,
    resumeUrl: INITIAL_PROFILE.resumeUrl,
    careerObjectives: INITIAL_PROFILE.careerObjectives,
    technicalInterests: INITIAL_PROFILE.technicalInterests,
    currentRoles: INITIAL_PROFILE.currentRoles,
    socialLinks: INITIAL_PROFILE.socialLinks,
    updatedBy: actor.uid,
    updatedAt: serverTimestamp(),
  });
  count++;

  // Settings
  batch.set(doc(db, 'settings', 'site'), {
    siteTitle: INITIAL_SETTINGS.siteTitle,
    siteSubtitle: INITIAL_SETTINGS.siteSubtitle,
    metaDescription: INITIAL_SETTINGS.metaDescription,
    ogImageUrl: INITIAL_SETTINGS.ogImageUrl,
    canonicalUrl: INITIAL_SETTINGS.canonicalUrl,
    contactEmail: INITIAL_SETTINGS.contactEmail,
    showBlog: INITIAL_SETTINGS.showBlog,
    showCertifications: INITIAL_SETTINGS.showCertifications,
    showCommunity: INITIAL_SETTINGS.showCommunity,
    footerNote: INITIAL_SETTINGS.footerNote,
    updatedBy: actor.uid,
    updatedAt: serverTimestamp(),
  });
  count++;

  // Experiences
  INITIAL_EXPERIENCES.forEach((exp, idx) => {
    batch.set(doc(db, 'experiences', `exp-starter-${idx + 1}`), {
      ...exp,
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  });

  // Projects
  INITIAL_PROJECTS.forEach((proj, idx) => {
    batch.set(doc(db, 'projects', `proj-starter-${idx + 1}`), {
      ...proj,
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  });

  // Skills
  INITIAL_SKILLS.forEach((skill, idx) => {
    batch.set(doc(db, 'skills', `skill-starter-${idx + 1}`), {
      ...skill,
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  });

  // Community Activities
  INITIAL_COMMUNITY.forEach((comm, idx) => {
    batch.set(doc(db, 'communityActivities', `comm-starter-${idx + 1}`), {
      ...comm,
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  });

  // Blog Categories
  INITIAL_BLOG_CATEGORIES.forEach((cat, idx) => {
    batch.set(doc(db, 'blogCategories', `cat-starter-${idx + 1}`), {
      ...cat,
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  });

  // Blog Posts
  INITIAL_BLOG_POSTS.forEach((post, idx) => {
    batch.set(doc(db, 'blogPosts', `post-starter-${idx + 1}`), {
      ...post,
      categoryId: 'cat-starter-1',
      authorId: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  });

  try {
    await batch.commit();
    await recordAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'SEED',
      module: 'system',
      recordId: 'starter-content',
      summary: `Initialized ${count} starter portfolio records in Firestore`,
    });
    await createAdminNotification({
      title: 'Starter content initialized',
      message: `${count} authentic profile and portfolio documents are now stored in Firestore.`,
      category: 'system',
      relatedModule: 'system',
    });
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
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
  const [projects, certs, posts, messages, notifications, logs, media] = await Promise.all([
    fetchAdminCollection<Project>('projects', undefined, 100),
    fetchAdminCollection<Certification>('certifications', undefined, 100),
    fetchAdminCollection<BlogPost>('blogPosts', undefined, 100),
    fetchAdminCollection<ContactMessage>('contactMessages', 'createdAt', 50).catch(() => []),
    fetchAdminCollection<NotificationItem>('notifications', 'createdAt', 30).catch(() => []),
    fetchAdminCollection<AuditLog>('auditLogs', 'createdAt', 30).catch(() => []),
    fetchAdminCollection<MediaFile>('mediaFiles', 'createdAt', 100).catch(() => []),
  ]);

  return {
    counts: {
      totalProjects: projects.length,
      publishedProjects: projects.filter((p) => p.status === 'published').length,
      totalCertifications: certs.length,
      publishedPosts: posts.filter((p) => p.status === 'published').length,
      totalMessages: messages.length,
      unreadMessages: messages.filter((m) => m.status === 'new').length,
      unreadNotifications: notifications.filter((n) => !n.isRead).length,
      totalMedia: media.length,
    },
    recentAuditLogs: logs.slice(0, 8),
    recentNotifications: notifications.slice(0, 8),
    recentMessages: messages.slice(0, 5),
  };
}
