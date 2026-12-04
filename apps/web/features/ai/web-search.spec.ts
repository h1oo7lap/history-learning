import { describe, it, expect } from 'vitest';
import { canSearchWeb, safeWebUrl } from './web-search';
describe('Web search UI policy', () => {
  it('allows authenticated unscoped chat', () => expect(canSearchWeb(true)).toBe(true));
  it('blocks guests', () => expect(canSearchWeb(false)).toBe(false));
  it('blocks lesson scope', () => expect(canSearchWeb(true, 'lesson')).toBe(false));
  it('accepts HTTPS', () => expect(safeWebUrl('https://example.org/')).toBe('https://example.org/'));
  it('rejects unsafe links', () => {
    for (const url of ['javascript:alert(1)', 'data:text/html,x', 'http://example.org', 'https://a:b@example.org', 'invalid']) expect(safeWebUrl(url)).toBeUndefined();
  });
});
