import type { Response } from 'express';

export type SyncVisibility = 'public_changed' | 'admin_only';

export interface SyncEventPayload {
  version: number;
  module: string;
  action: 'create' | 'update' | 'delete' | 'status' | 'seed' | 'media_cleanup';
  recordId: string;
  visibility: SyncVisibility;
  updatedAt: string;
}

class PortfolioSyncBus {
  private readonly publicClients = new Set<Response>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor() {
    // Periodic SSE keepalive comment so reverse proxies keep idle connections open
    this.heartbeatTimer = setInterval(() => {
      for (const res of this.publicClients) {
        if (res.writableEnded || res.destroyed) {
          this.publicClients.delete(res);
          continue;
        }
        try {
          res.write(': keepalive\n\n');
        } catch {
          this.publicClients.delete(res);
        }
      }
    }, 25_000);
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  public addClient(res: Response, initialState: { version: number; updatedAt: string }): () => void {
    this.publicClients.add(res);
    this.sendEvent(res, 'connected', initialState);

    const cleanup = () => {
      this.publicClients.delete(res);
    };
    return cleanup;
  }

  public getClientCount(): number {
    return this.publicClients.size;
  }

  private sendEvent(res: Response, eventName: string, data: unknown): void {
    if (res.writableEnded || res.destroyed) {
      this.publicClients.delete(res);
      return;
    }
    try {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      this.publicClients.delete(res);
    }
  }

  public broadcast(payload: SyncEventPayload): void {
    // Public SSE stream strictly broadcasts minimal invalidation metadata — never draft/private records
    for (const res of this.publicClients) {
      this.sendEvent(res, 'portfolio:updated', payload);
    }
  }
}

export const syncBus = new PortfolioSyncBus();
