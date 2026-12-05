import { describe, it, expect } from 'vitest';
import { ActivityResponseSchema, ActivityAttemptSchema, resolveDecisionConfig } from './types';
const config = {schemaVersion: 1, kind: 'decision', instructions: 'Choose', payload: {question: 'Question', options: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}]}};
const activity = {activityId: 'a', type: 'MINIGAME', title: 'Decision', config, completed: false, canSubmit: true, reviewAttemptId: null};
describe('Activity contract', () => {
  it('accepts public decision', () => { expect(resolveDecisionConfig(config)).toEqual(config); });
  it('rejects private validation', () => { expect(resolveDecisionConfig({...config, validation: {correctOptionId: 'a'}})).toBeNull(); });
  it('rejects unknown version', () => { expect(resolveDecisionConfig({...config, schemaVersion: 2})).toBeNull(); });
  it('rejects duplicate options', () => { expect(resolveDecisionConfig({...config, payload: {...config.payload, options: [config.payload.options[0], config.payload.options[0]]}})).toBeNull(); });
  it('accepts executable activity', () => { expect(ActivityResponseSchema.safeParse(activity).success).toBe(true); });
  it('rejects completed executable activity', () => { expect(ActivityResponseSchema.safeParse({...activity, completed: true}).success).toBe(false); });
  it('accepts completed review', () => { expect(ActivityResponseSchema.safeParse({...activity, completed: true, canSubmit: false, reviewAttemptId: 'attempt'}).success).toBe(true); });
  it('rejects invalid score', () => { expect(ActivityAttemptSchema.safeParse({attemptId: 'x', activityId: 'a', nodeId: 'n', score: 101, passed: true, submittedAt: '2026-11-25T00:00:00.000Z'}).success).toBe(false); });
});
