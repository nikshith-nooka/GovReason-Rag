// The browser API client turns a network failure into words (offline vs unreachable) instead of "Failed to fetch".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, OFFLINE } from '../src/lib/api';

afterEach(() => vi.unstubAllGlobals());

describe('apiFetch', () => {
  it('says offline when the browser is offline', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('navigator', { onLine: false });
    await expect(apiFetch('/api/health')).rejects.toThrow(OFFLINE);
  });
  it('says unreachable when online but the request fails', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('navigator', { onLine: true });
    await expect(apiFetch('/api/health')).rejects.toThrow('could not be reached');
  });
  it('passes a response through, error statuses included', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}', { status: 503 })));
    expect((await apiFetch('/api/health')).status).toBe(503);
  });
});
