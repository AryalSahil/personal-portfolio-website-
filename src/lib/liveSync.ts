import { apiUrl } from './apiConfig.ts';

export type SyncVisibility = 'public_changed' | 'admin_only';

export interface PortfolioSyncEvent {
  version: number;
  module: string;
  action: 'create' | 'update' | 'delete' | 'status' | 'seed' | 'media_cleanup';
  recordId: string;
  visibility: SyncVisibility;
  updatedAt: string;
}

const CHANNEL_NAME = 'portfolio-live-sync';
const POLL_FALLBACK_INTERVAL_MS = 12_000;

export function broadcastTabSync(
  event: Partial<PortfolioSyncEvent> & { version?: number; visibility?: SyncVisibility },
): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({
      version: event.version ?? 0,
      module: event.module ?? 'all',
      action: event.action ?? 'update',
      recordId: event.recordId ?? '',
      visibility: event.visibility ?? 'public_changed',
      updatedAt: event.updatedAt ?? new Date().toISOString(),
    });
    channel.close();
  } catch {
    // BroadcastChannel unavailable in restricted contexts; SSE/polling still handles sync
  }
}

/**
 * Subscribes to real-time portfolio updates across devices (SSE + serverless HTTP catch-up fallback)
 * and sibling tabs (BroadcastChannel), reconciling missed versions automatically on reconnect,
 * tab focus, and network recovery.
 */
export function subscribePortfolioSync(options: {
  includeAdminOnly?: boolean;
  onSync: (event: PortfolioSyncEvent) => void;
}): () => void {
  let closed = false;
  let lastSeenVersion = 0;
  let reconnectTimer: number | null = null;
  let pollTimer: number | null = null;
  let retryDelayMs = 1500;
  let sseHealthy = false;
  let eventSource: EventSource | null = null;
  let channel: BroadcastChannel | null = null;

  const dispatch = (evt: PortfolioSyncEvent) => {
    if (closed) return;
    if (!options.includeAdminOnly && evt.visibility !== 'public_changed') return;
    if (evt.version > 0 && evt.version <= lastSeenVersion) return;
    if (evt.version > 0) lastSeenVersion = evt.version;
    options.onSync(evt);
  };

  const reconcileMissedEvents = async () => {
    if (closed) return;
    try {
      const url = apiUrl(`/api/portfolio/events?since=${encodeURIComponent(lastSeenVersion)}`);
      const res = await fetch(url, { cache: 'no-store', credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as {
          version?: number;
          updatedAt?: string;
          events?: PortfolioSyncEvent[];
        };
        if (lastSeenVersion === 0 && typeof data.version === 'number') {
          lastSeenVersion = data.version;
          return;
        }
        if (Array.isArray(data.events) && data.events.length > 0) {
          for (const evt of data.events) {
            dispatch(evt);
          }
          if (typeof data.version === 'number' && data.version > lastSeenVersion) {
            lastSeenVersion = data.version;
          }
          return;
        }
        if (typeof data.version === 'number' && data.version > lastSeenVersion) {
          dispatch({
            version: data.version,
            module: 'all',
            action: 'update',
            recordId: '',
            visibility: 'public_changed',
            updatedAt: data.updatedAt || new Date().toISOString(),
          });
        }
        return;
      }
    } catch {
      // Fall through to lightweight version check below
    }

    try {
      const res = await fetch(apiUrl('/api/portfolio/version'), { cache: 'no-store' });
      if (!res.ok) return;
      const meta = (await res.json()) as { version?: number; updatedAt?: string };
      if (typeof meta.version === 'number' && meta.version > lastSeenVersion) {
        if (lastSeenVersion === 0) {
          lastSeenVersion = meta.version;
          return;
        }
        dispatch({
          version: meta.version,
          module: 'all',
          action: 'update',
          recordId: '',
          visibility: 'public_changed',
          updatedAt: meta.updatedAt || new Date().toISOString(),
        });
      }
    } catch {
      // Ignore transient offline errors; next retry handles it
    }
  };

  const stopPollingFallback = () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const startPollingFallback = () => {
    if (closed || pollTimer !== null) return;
    pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !sseHealthy) {
        void reconcileMissedEvents();
      }
    }, POLL_FALLBACK_INTERVAL_MS);
  };

  const connectSse = () => {
    if (closed || typeof EventSource === 'undefined') {
      startPollingFallback();
      return;
    }
    try {
      eventSource = new EventSource(apiUrl('/api/portfolio/stream'), {
        withCredentials: false,
      });

      eventSource.addEventListener('connected', (rawEvent) => {
        sseHealthy = true;
        retryDelayMs = 1500;
        stopPollingFallback();
        try {
          const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
            version?: number;
            updatedAt?: string;
          };
          if (typeof data.version === 'number') {
            if (lastSeenVersion === 0) {
              lastSeenVersion = data.version;
            } else if (data.version > lastSeenVersion) {
              void reconcileMissedEvents();
            }
          }
        } catch {
          // ignore malformed event payload
        }
      });

      eventSource.addEventListener('portfolio:updated', (rawEvent) => {
        try {
          const payload = JSON.parse((rawEvent as MessageEvent<string>).data) as PortfolioSyncEvent;
          dispatch(payload);
        } catch {
          // ignore malformed payload
        }
      });

      eventSource.onerror = () => {
        sseHealthy = false;
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        if (closed) return;
        // Engage adaptive polling fallback right away (keeps Vercel serverless clients in sync!)
        startPollingFallback();
        reconnectTimer = window.setTimeout(() => {
          connectSse();
        }, retryDelayMs);
        retryDelayMs = Math.min(retryDelayMs * 1.8, 25_000);
      };
    } catch {
      sseHealthy = false;
      startPollingFallback();
    }
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (msg) => {
        const data = msg.data as PortfolioSyncEvent | undefined;
        if (data && typeof data === 'object') {
          dispatch(data);
        }
      };
    } catch {
      channel = null;
    }
  }

  const handleFocusOrOnline = () => {
    void reconcileMissedEvents();
    if (!eventSource && !closed) {
      connectSse();
    }
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') handleFocusOrOnline();
  };

  window.addEventListener('focus', handleFocusOrOnline);
  window.addEventListener('online', handleFocusOrOnline);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  connectSse();

  return () => {
    closed = true;
    stopPollingFallback();
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    if (eventSource) eventSource.close();
    if (channel) channel.close();
    window.removeEventListener('focus', handleFocusOrOnline);
    window.removeEventListener('online', handleFocusOrOnline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}
