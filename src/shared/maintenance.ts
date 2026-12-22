import type {
  MaintenanceConfig,
  EvaluatedMaintenanceState,
  PublicMaintenanceInfo,
} from './types.ts';

export const DEFAULT_MAINTENANCE_CONFIG: MaintenanceConfig = {
  enabled: false,
  pageTitle: 'Maintenance — Aryal Sahil',
  heading: "We'll Be Back Soon",
  message:
    "We're currently performing scheduled updates to keep the portfolio fast, secure, and up to date.",
  description:
    'Everything will return automatically once maintenance finishes. Thank you for your patience — feel free to reach out by email or social channels in the meantime.',
  announcement: '',
  reason: 'Scheduled platform maintenance',
  logoUrl: '',
  backgroundImageUrl: '',
  illustrationStyle: 'gear',
  illustrationUrl: '',
  contactEmail: 'sahil265064@gmail.com',
  contactNote: 'Urgent inquiries are still monitored via email.',
  scheduleEnabled: false,
  scheduledStartAt: '',
  scheduledEndAt: '',
  autoActivate: true,
  autoDeactivate: true,
  showCountdown: true,
  allowAdminAccess: true,
  allowedIps: [],
};

function parseTimeMs(iso: string | undefined | null): number | null {
  if (!iso || !iso.trim()) return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Pure timestamp-based maintenance evaluation so manual toggles and scheduled windows
 * work identically on persistent Node servers and serverless cold starts without timers.
 */
export function evaluateMaintenanceState(
  config: MaintenanceConfig | null | undefined,
  nowMs: number = Date.now(),
): EvaluatedMaintenanceState {
  if (!config) {
    return { active: false, mode: 'off', reason: '', startsAt: null, endsAt: null, retryAfterSeconds: null };
  }

  const startMs = parseTimeMs(config.scheduledStartAt);
  const endMs = parseTimeMs(config.scheduledEndAt);

  const computeRetryAfter = (): number | null => {
    if (endMs !== null && endMs > nowMs) {
      return Math.max(30, Math.ceil((endMs - nowMs) / 1000));
    }
    return null;
  };

  if (config.enabled) {
    if (config.scheduleEnabled && config.autoDeactivate && endMs !== null && nowMs >= endMs) {
      return {
        active: false,
        mode: 'off',
        reason: '',
        startsAt: config.scheduledStartAt || null,
        endsAt: config.scheduledEndAt || null,
        retryAfterSeconds: null,
      };
    }
    return {
      active: true,
      mode: 'manual',
      reason: config.reason || 'Maintenance mode enabled',
      startsAt: config.scheduledStartAt || null,
      endsAt: endMs !== null && endMs > nowMs ? config.scheduledEndAt : null,
      retryAfterSeconds: computeRetryAfter(),
    };
  }

  if (config.scheduleEnabled && config.autoActivate && startMs !== null) {
    const afterStart = nowMs >= startMs;
    const beforeEnd = endMs === null || !config.autoDeactivate || nowMs < endMs;
    if (afterStart && beforeEnd) {
      return {
        active: true,
        mode: 'scheduled',
        reason: config.reason || 'Scheduled maintenance window',
        startsAt: config.scheduledStartAt,
        endsAt: endMs !== null ? config.scheduledEndAt : null,
        retryAfterSeconds: computeRetryAfter(),
      };
    }
  }

  return {
    active: false,
    mode: 'off',
    reason: '',
    startsAt: config.scheduledStartAt || null,
    endsAt: config.scheduledEndAt || null,
    retryAfterSeconds: null,
  };
}

/**
 * Strips private fields (such as IP allowlists and admin access toggles) for public APIs.
 */
export function toPublicMaintenanceInfo(
  config: MaintenanceConfig | null | undefined,
  nowMs: number = Date.now(),
): PublicMaintenanceInfo {
  const safe = config ?? DEFAULT_MAINTENANCE_CONFIG;
  const state = evaluateMaintenanceState(safe, nowMs);
  return {
    active: state.active,
    mode: state.mode,
    pageTitle: safe.pageTitle || DEFAULT_MAINTENANCE_CONFIG.pageTitle,
    heading: safe.heading || DEFAULT_MAINTENANCE_CONFIG.heading,
    message: safe.message || DEFAULT_MAINTENANCE_CONFIG.message,
    description: safe.description || '',
    announcement: safe.announcement || '',
    reason: safe.reason || '',
    logoUrl: safe.logoUrl || '',
    backgroundImageUrl: safe.backgroundImageUrl || '',
    illustrationStyle: safe.illustrationStyle || 'gear',
    illustrationUrl: safe.illustrationUrl || '',
    contactEmail: safe.contactEmail || '',
    contactNote: safe.contactNote || '',
    scheduledStartAt: safe.scheduledStartAt || '',
    scheduledEndAt: safe.scheduledEndAt || '',
    showCountdown: Boolean(safe.showCountdown),
    retryAfterSeconds: state.retryAfterSeconds,
    updatedAt: safe.updatedAt,
  };
}
