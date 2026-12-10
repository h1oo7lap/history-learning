import { describe, it, expect } from 'vitest';
import { resolveActivityConfig, isPassingEvidence } from '../activity-config';
const config = {schemaVersion: 1, kind: 'decision', instructions: 'Choose', payload: {question: 'Q', options: [{id:'a',label:'A'},{id:'b',label:'B'}]}, validation: {correctOptionId:'a',explanation:'E'}};
const resolved = resolveActivityConfig({type:'REFLECTION',config})!;
const requestKey = '123e4567-e89b-42d3-a456-426614174000';
const attempt = {configHash: resolved.configHash, requestKey, submission: {requestKey,optionId:'a'}, passed:true,score:100};
describe('Activity evidence', () => {
  it('accepts exact passing evidence', () => expect(isPassingEvidence(resolved,attempt)).toBe(true));
  it('rejects failed evidence', () => expect(isPassingEvidence(resolved,{...attempt,passed:false})).toBe(false));
  it('rejects wrong hash', () => expect(isPassingEvidence(resolved,{...attempt,configHash:'wrong'})).toBe(false));
  it('rejects forged passing score', () => expect(isPassingEvidence(resolved,{...attempt,submission:{requestKey,optionId:'b'}})).toBe(false));
  it('rejects wrong request key', () => expect(isPassingEvidence(resolved,{...attempt,requestKey:'wrong'})).toBe(false));
  it('rejects unsupported type', () => expect(resolveActivityConfig({type:'LESSON',config})).toBeNull());
  it('rejects mixed revision', () => expect(resolveActivityConfig({type:'REFLECTION',config,lessonRevisionId:'l'})).toBeNull());
  it('hashes reordered object keys consistently', () => {
    const { validation, ...rest } = config;

    const reorderedConfig = {
      validation,
      ...rest,
    };

    expect(
      resolveActivityConfig({
        type: 'REFLECTION',
        config: reorderedConfig,
      })?.configHash,
    ).toBe(resolved.configHash);
  });
  it('changes hash when answer changes', () => expect(resolveActivityConfig({type:'REFLECTION',config:{...config,validation:{...config.validation,correctOptionId:'b'}}})?.configHash).not.toBe(resolved.configHash));
});
