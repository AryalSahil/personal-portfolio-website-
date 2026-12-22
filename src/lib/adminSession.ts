import { apiUrl } from './apiConfig.ts';

let inMemoryCsrfToken = '';
let onSessionExpiredCallback: (() => void) | null = null;

export function setInMemoryCsrfToken(token: string | null | undefined): void {
  inMemoryCsrfToken = token ? String(token) : '';
}

export function getInMemoryCsrfToken(): string {
  return inMemoryCsrfToken;
}

export function registerSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpiredCallback = handler;
}

export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS' && inMemoryCsrfToken) {
    headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(apiUrl(input), {
    ...init,
    headers,
    credentials: 'include',
  });

  if (
    response.status === 401 &&
    !input.startsWith('/api/admin/auth/login') &&
    !input.startsWith('/api/admin/auth/setup') &&
    !input.startsWith('/api/admin/auth/change-password')
  ) {
    setInMemoryCsrfToken('');
    onSessionExpiredCallback?.();
  }

  return response;
}
