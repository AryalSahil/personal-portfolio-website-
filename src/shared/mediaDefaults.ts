import type { BrandingSettings, SocialPlatformKey, UploadSettings } from './types.ts';
import { ALLOWED_DOCUMENT_MIME_LIST, ALLOWED_IMAGE_MIME_LIST } from './validation.ts';

export const DEFAULT_BRANDING_SETTINGS: BrandingSettings = {
  brandName: 'Aryal Sahil',
  siteTitle: 'Aryal Sahil | Google Product Expert, Microsoft Student Ambassador & Developer',
  brandDescription:
    'Personal portfolio and technical journal of Aryal Sahil — BCA student, aspiring software developer, and technology community contributor.',
  logoUrl: '',
  altLogoUrl: '',
  lightLogoUrl: '',
  darkLogoUrl: '',
  mobileLogoUrl: '',
  faviconUrl: '',
  appIconUrl: '',
  logoWidth: 32,
  logoHeight: 32,
  heroImageUrl: '',
  heroImagePosition: 'center center',
  bannerImageUrl: '',
  backgroundImageUrl: '',
  aboutImageUrl: '',
  aboutImagePosition: 'center center',
  signatureImageUrl: '',
};

export const DEFAULT_UPLOAD_SETTINGS: UploadSettings = {
  maxImageSizeMb: 5,
  maxDocumentSizeMb: 10,
  allowSvg: true,
  allowDocuments: true,
  allowedImageTypes: [...ALLOWED_IMAGE_MIME_LIST],
  allowedDocumentTypes: [...ALLOWED_DOCUMENT_MIME_LIST],
};

export interface SocialPlatformOption {
  key: SocialPlatformKey;
  label: string;
  placeholder: string;
  category: 'social' | 'developer' | 'community' | 'general';
}

export const SOCIAL_PLATFORM_CATALOG: SocialPlatformOption[] = [
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/your-handle', category: 'social' },
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/your-username', category: 'developer' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/your-handle', category: 'social' },
  { key: 'x', label: 'X / Twitter', placeholder: 'https://x.com/your-handle', category: 'social' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/your-page', category: 'social' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@your-channel', category: 'social' },
  { key: 'discord', label: 'Discord', placeholder: 'https://discord.gg/invite-or-profile', category: 'community' },
  { key: 'telegram', label: 'Telegram', placeholder: 'https://t.me/your-handle', category: 'community' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/91XXXXXXXXXX', category: 'community' },
  { key: 'medium', label: 'Medium', placeholder: 'https://medium.com/@your-handle', category: 'developer' },
  { key: 'devto', label: 'Dev.to', placeholder: 'https://dev.to/your-username', category: 'developer' },
  { key: 'hashnode', label: 'Hashnode', placeholder: 'https://hashnode.com/@your-username', category: 'developer' },
  { key: 'stackoverflow', label: 'Stack Overflow', placeholder: 'https://stackoverflow.com/users/id/name', category: 'developer' },
  { key: 'leetcode', label: 'LeetCode', placeholder: 'https://leetcode.com/u/your-username', category: 'developer' },
  { key: 'codeforces', label: 'Codeforces', placeholder: 'https://codeforces.com/profile/your-handle', category: 'developer' },
  { key: 'hackerrank', label: 'HackerRank', placeholder: 'https://www.hackerrank.com/profile/your-handle', category: 'developer' },
  { key: 'kaggle', label: 'Kaggle', placeholder: 'https://www.kaggle.com/your-username', category: 'developer' },
  { key: 'google_developer', label: 'Google Developer Profile', placeholder: 'https://g.dev/your-profile', category: 'community' },
  { key: 'microsoft_learn', label: 'Microsoft Learn Profile', placeholder: 'https://learn.microsoft.com/en-us/users/your-profile', category: 'community' },
  { key: 'website', label: 'Website', placeholder: 'https://yourdomain.com', category: 'general' },
  { key: 'email', label: 'Email', placeholder: 'mailto:you@example.com', category: 'general' },
  { key: 'custom', label: 'Custom Platform', placeholder: 'https://...', category: 'general' },
];

export const MIME_TYPE_LABELS: Record<string, string> = {
  'image/png': 'PNG Image',
  'image/jpeg': 'JPEG Image',
  'image/webp': 'WEBP Image',
  'image/gif': 'GIF Image',
  'image/avif': 'AVIF Image',
  'image/svg+xml': 'SVG Vector (Sanitized)',
  'application/pdf': 'PDF Document',
  'application/msword': 'Word Document (.doc)',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word Document (.docx)',
  'application/vnd.ms-powerpoint': 'PowerPoint (.ppt)',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint (.pptx)',
  'application/vnd.ms-excel': 'Excel (.xls)',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel (.xlsx)',
  'text/plain': 'Text File (.txt)',
};

export function isDocumentMimeType(mimeType: string): boolean {
  return !mimeType.startsWith('image/');
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'External';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
