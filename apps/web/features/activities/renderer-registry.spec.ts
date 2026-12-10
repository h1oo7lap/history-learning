import { describe, it, expect } from 'vitest';
import { resolveRenderer, rendererContracts } from './renderer-registry';
const config = {schemaVersion: 1, kind: 'decision', instructions: 'Choose', payload: {question: 'Question', options: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}]}};
describe('renderer registry', () => {
  it('resolves Decision v1', () => expect(resolveRenderer(config)?.config).toEqual(config));
  it('rejects unknown kind', () => expect(resolveRenderer({...config, kind: 'unknown'})).toBeNull());
  it('rejects unknown version', () => expect(resolveRenderer({...config, schemaVersion: 2})).toBeNull());
  it('rejects private config', () => expect(resolveRenderer({...config, validation: {correctOptionId: 'a'}})).toBeNull());
  it('restores legacy answer', () => expect(rendererContracts.decision.restoreAnswer({optionId: 'a'})).toBe('a'));
  it('blocks empty answer', () => expect(rendererContracts.decision.canSubmit('')).toBe(false));
});
