import { describe, it, expect } from 'vitest';
import { SubmissionGuard } from './submission';
const fixture = () => { let n = 0; return new SubmissionGuard(() => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`); };
describe('SubmissionGuard', () => {
  it('blocks concurrent submission', () => { const g = fixture(); g.begin('a'); expect(() => g.begin('a')).toThrow(); });
  it('reuses exact payload after uncertain failure', () => { const g = fixture(); const first = g.begin('a'); g.uncertain(); expect(g.begin('a')).toEqual(first); });
  it('blocks changing unresolved option', () => { const g = fixture(); g.begin('a'); g.uncertain(); expect(() => g.begin('b')).toThrow(); });
  it('creates a new key after confirmed failure', () => { const g = fixture(); const first = g.begin('a'); g.confirm(false); expect(g.begin('b').requestKey).not.toBe(first.requestKey); });
  it('blocks submission after passing', () => { const g = fixture(); g.begin('a'); g.confirm(true); expect(() => g.begin('a')).toThrow(); });
  it('rejects empty option', () => { const g = fixture(); expect(() => g.begin('')).toThrow(); expect(g.isBusy).toBe(false); });
  it('rejects confirmation without active request', () => { expect(() => fixture().confirm(true)).toThrow(); });
});

it('restores exact pending payload after remount', () => {
  const first = fixture().begin('a');
  const restored = new SubmissionGuard(undefined, first);
  expect(restored.pendingOptionId).toBe('a');
  expect(() => restored.begin('b')).toThrow();
  expect(restored.begin('a')).toEqual(first);
});
