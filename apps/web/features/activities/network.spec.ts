import { describe, it, expect, vi } from 'vitest';
import { runActivityRequest } from './network';
describe('activity network', () => {
  it('rejects offline without calling transport', async () => {
    vi.stubGlobal('navigator', {onLine: false});
    const run = vi.fn();
    try { await expect(runActivityRequest(run)).rejects.toThrow('OFFLINE'); expect(run).not.toHaveBeenCalled(); }
    finally { vi.unstubAllGlobals(); }
  });
  it('returns successful response', async () => {
    vi.stubGlobal('navigator', {onLine: true});
    try { await expect(runActivityRequest(async () => 100)).resolves.toBe(100); }
    finally { vi.unstubAllGlobals(); }
  });
  it('aborts stalled transport', async () => {
    vi.stubGlobal('navigator', {onLine: true});
    vi.useFakeTimers();
    try {
      const promise = runActivityRequest(signal => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))), 100);
      const check = expect(promise).rejects.toThrow('aborted');
      await vi.advanceTimersByTimeAsync(100);
      await check;
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
  });
});
