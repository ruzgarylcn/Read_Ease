import { BlockedRequestEntry } from './types';

type GuardListener = (blockedCount: number, blockedLog: BlockedRequestEntry[]) => void;

let installed = false;
let blockedCount = 0;
let blockedLog: BlockedRequestEntry[] = [];
const listeners = new Set<GuardListener>();

function emit() {
  for (const listener of listeners) {
    listener(blockedCount, [...blockedLog]);
  }
}

export function isAllowedLocalUrl(input: string): boolean {
  if (!input) return true;
  if (input.startsWith('/') || input.startsWith('./') || input.startsWith('../')) return true;
  if (input.startsWith('data:') || input.startsWith('blob:')) return true;

  try {
    const parsed = new URL(input, window.location.origin);
    if (parsed.origin === window.location.origin) return true;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

/**
 * fetch ve XMLHttpRequest çağrılarını sarmalar.
 * Yalnızca aynı köken ve localhost/127.0.0.1 isteklerine izin verir; dış istekleri engeller.
 */
export function installNetworkGuard(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!isAllowedLocalUrl(urlStr)) {
      blockedCount += 1;
      blockedLog = [
        {
          url: urlStr,
          method: init?.method ?? 'GET',
          timestamp: new Date().toISOString(),
        },
        ...blockedLog.slice(0, 19),
      ];
      emit();
      return Promise.reject(
        new Error('ReadEase gizlilik kalkanı dış ağ isteğini engelledi.')
      );
    }
    return originalFetch(input, init);
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null
  ) {
    const urlStr = typeof url === 'string' ? url : url.href;
    if (!isAllowedLocalUrl(urlStr)) {
      blockedCount += 1;
      blockedLog = [
        {
          url: urlStr,
          method,
          timestamp: new Date().toISOString(),
        },
        ...blockedLog.slice(0, 19),
      ];
      emit();
      throw new Error('ReadEase gizlilik kalkanı dış ağ isteğini engelledi.');
    }
    return originalOpen.call(this, method, url, async ?? true, username ?? null, password ?? null);
  };
}

export function getBlockedCount(): number {
  return blockedCount;
}

export function getBlockedLog(): BlockedRequestEntry[] {
  return [...blockedLog];
}

export function subscribeNetworkGuard(listener: GuardListener): () => void {
  listeners.add(listener);
  listener(blockedCount, [...blockedLog]);
  return () => listeners.delete(listener);
}
