import { describe, expect, it } from 'vitest';
import { DecisionConfigSchema, gradeDecision, publicDecisionConfig } from '@history-learning/shared';
const config = { schemaVersion: 1, kind: 'decision', instructions: 'Choose', payload: { question: 'Question', options: [{id:'a',label:'A'},{id:'b',label:'B'}] }, validation: {correctOptionId:'a', explanation:'Explanation'} };
const answer = {requestKey:'123e4567-e89b-42d3-a456-426614174000',optionId:'a'};
describe('Decision foundation', () => {
 it('passes correct choice', () => expect(gradeDecision(config, answer)).toEqual({score:100,passed:true}));
 it('fails wrong choice', () => expect(gradeDecision(config,{...answer,optionId:'b'})).toEqual({score:0,passed:false}));
 it('rejects unknown choice', () => expect(() => gradeDecision(config,{...answer,optionId:'c'})).toThrow());
 it('rejects client score', () => expect(() => gradeDecision(config,{...answer,score:100})).toThrow());
 it('hides validation', () => expect(publicDecisionConfig(config)).not.toHaveProperty('validation'));
 it('rejects invalid answer key', () => expect(DecisionConfigSchema.safeParse({...config,validation:{...config.validation,correctOptionId:'c'}}).success).toBe(false));
 it('rejects duplicate options', () => expect(DecisionConfigSchema.safeParse({...config,payload:{...config.payload,options:[config.payload.options[0],config.payload.options[0]]}}).success).toBe(false));
 it('rejects unknown version', () => expect(DecisionConfigSchema.safeParse({...config,schemaVersion:2}).success).toBe(false));
});
