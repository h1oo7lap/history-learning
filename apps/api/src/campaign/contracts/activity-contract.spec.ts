import { describe, it, expect } from 'vitest';
import { resolveActivityContract } from '@history-learning/shared';
import { resolveActivityConfig } from '../activity-config';
const config = {"schemaVersion": 1, "kind": "decision", "instructions": "Choose", "payload": {"question": "Q", "options": [{"id": "a", "label": "A"}, {"id": "b", "label": "B"}]}, "validation": {"correctOptionId": "a", "explanation": "E"}};
const key = '123e4567-e89b-42d3-a456-426614174000';
describe('Versioned activity registry', () => {
  it('preserves legacy hash', () => expect(resolveActivityConfig({type:'MINIGAME',config})?.configHash).toBe('42a30e715a585bc48438996357a5976c5a1ade91acbe8456773b81363b740e96'));
  it('rejects unknown kind', () => expect(resolveActivityContract({...config,kind:'unsupported'})).toBeNull());
  it('rejects unknown version', () => expect(resolveActivityContract({...config,schemaVersion:2})).toBeNull());
  it('rejects prototype names', () => expect(resolveActivityContract({...config,kind:'constructor'})).toBeNull());
  it('rejects null', () => expect(resolveActivityContract(null)).toBeNull());
  it('strips private validation', () => expect(resolveActivityContract(config)!.publicConfig(config)).not.toHaveProperty('validation'));
  it('grades correct legacy submission', () => expect(resolveActivityContract(config)!.grade(config,{requestKey:key,optionId:'a'})).toEqual({score:100,passed:true}));
  it('rejects extra submission fields', () => expect(resolveActivityContract(config)!.submissionSchema.safeParse({requestKey:key,optionId:'a',score:100}).success).toBe(false));
});
