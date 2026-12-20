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

export function broadcastTabSync(event: Partial<PortfolioSyncEvent> & { version?: number; visibility?: SyncVisibility }): void {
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
    // BroadcastChannel unavailable in restricted contexts; SSE still handles sync
  }
}

/**
 * Subscribes to real-time portfolio updates across devices (SSE) and sibling tabs (BroadcastChannel),
 * plus reconciles missed versions automatically on reconnect, tab focus, and network recovery.
 */
export function subscribePortfolioSync(options: {
  includeAdminOnly?: boolean;
  onSync: (event: PortfolioSyncEvent) => void;
}): () => void {
  let closed = false;
  let lastSeenVersion = 0;
  let reconnectTimer: number | null = null;
  let retryDelayMs = 1500;
  let eventSource: EventSource | null = null;
  let channel: BroadcastChannel | null = null;

  const dispatch = (evt: PortfolioSyncEvent) => {
    if (closed) return;
    if (!options.includeAdminOnly && evt.visibility !== 'public_changed') return;
    if (evt.version > 0 && evt.version <= lastSeenVersion) return;
    if (evt.version > 0) lastSeenVersion = evt.version;
    options.onSync(evt);
  };

  const reconcileVersion = async () => {
    if (closed) return;
    try {
      const res = await fetch('/api/portfolio/version', { cache: 'no-store' });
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
      // Ignore transient offline errors; next online/reconnect event retries
    }
  };

  const connectSse = () => {
    if (closed || typeof EventSource === 'undefined') return;
    try {
      eventSource = new EventSource('/api/portfolio/stream');

      eventSource.addEventListener('connected', (rawEvent) => {
        retryDelayMs = 1500;
        try {
          const data = JSON.parse((rawEvent as MessageEvent<string>).data) as {
            version?: number;
            updatedAt?: string;
          };
          if (typeof data.version === 'number') {
            if (lastSeenVersion === 0) {
              lastSeenVersion = data.version;
            } else if (data.version > lastSeenVersion) {
              dispatch({
                version: data.version,
                module: 'all',
                action: 'update',
                recordId: '',
                visibility: 'public_changed',
                updatedAt: data.updatedAt || new Date().toISOString(),
              });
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
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        if (closed) return;
        reconnectTimer = window.setTimeout(() => {
          connectSse();
        }, retryDelayMs);
        retryDelayMs = Math.min(retryDelayMs * 1.8, 15_000);
      };
    } catch {
      // Fall back to focus/online reconciliation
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
    void reconcileVersion();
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
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    if (eventSource) eventSource.close();
    if (channel) channel.close();
    window.removeEventListener('focus', handleFocusOrOnline);
    window.removeEventListener('online', handleFocusOrOnline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}
