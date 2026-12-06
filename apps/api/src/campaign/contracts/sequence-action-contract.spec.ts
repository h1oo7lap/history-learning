import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { resolveActivityConfig, isPassingEvidence } from '../activity-config';
import { activityPublicConfig, parseActivitySubmission, sameActivitySubmission, gradeActivitySubmission } from '../activity-submission';
import { validateDraftRelease } from '../campaign-release-validator';
const states = ['start','ready','done','failed'].map(id=>({id,label:id,description:id}));
const actions = ['prepare','finish','skip','wait'].map(id=>({id,label:id}));
const transitions = [
  {fromStateId:'start',actionId:'prepare',toStateId:'ready'},
  {fromStateId:'start',actionId:'skip',toStateId:'failed'},
  {fromStateId:'ready',actionId:'wait',toStateId:'ready'},
  {fromStateId:'ready',actionId:'finish',toStateId:'done'},
];
const payload = {states,actions,transitions,initialStateId:'start',maxActions:4};
const validation = {goalStateIds:['done'],explanation:'Done'};
const config = {schemaVersion:1,kind:'sequence_action',instructions:'Act',payload,validation};
const resolve = (c:unknown=config,type='MINIGAME')=>resolveActivityConfig({type,config:c});
const r = resolve()!;
const requestKey = '123e4567-e89b-42d3-a456-426614174000';
const answer = {requestKey,actionIds:['prepare','finish']};
const grade = (actionIds:string[])=>gradeActivitySubmission(r,{requestKey,actionIds});
const evidence = {configHash:r.configHash,requestKey,submission:answer,score:100,passed:true};
describe('Sequence action v1',()=>{
  it('resolves minigame',()=>expect(r).not.toBeNull());
  it('resolves simulation',()=>expect(resolve(config,'SIMULATION')).not.toBeNull());
  it('rejects incompatible types',()=>{for(const t of ['LESSON','QUIZ','REFLECTION','MATCHING','TIMELINE','IDENTIFICATION','EXPLORATION']) expect(resolve(config,t)).toBeNull();});
  it('rejects unknown version',()=>expect(resolve({...config,schemaVersion:2})).toBeNull());
  it('rejects revision mixing',()=>expect(resolveActivityConfig({type:'MINIGAME',config,quizRevisionId:'q'})).toBeNull());
  it('hides private goals',()=>expect(activityPublicConfig(r)).toEqual({schemaVersion:1,kind:'sequence_action',instructions:'Act',payload}));
  it('rejects duplicate states',()=>expect(resolve({...config,payload:{...payload,states:[...states,states[0]]}})).toBeNull());
  it('rejects duplicate actions',()=>expect(resolve({...config,payload:{...payload,actions:[...actions,actions[0]]}})).toBeNull());
  it('rejects ambiguous transitions',()=>expect(resolve({...config,payload:{...payload,transitions:[...transitions,{...transitions[0],toStateId:'failed'}]}})).toBeNull());
  it('rejects unknown state',()=>expect(resolve({...config,payload:{...payload,initialStateId:'x'}})).toBeNull());
  it('rejects unknown transition action',()=>expect(resolve({...config,payload:{...payload,transitions:[...transitions,{...transitions[0],actionId:'x'}]}})).toBeNull());
  it('rejects unknown transition target',()=>expect(resolve({...config,payload:{...payload,transitions:[...transitions,{fromStateId:'start',actionId:'wait',toStateId:'x'}]}})).toBeNull());
  it('rejects unreachable goal within limit',()=>expect(resolve({...config,payload:{...payload,maxActions:1}})).toBeNull());
  it('rejects initial goal',()=>expect(resolve({...config,validation:{...validation,goalStateIds:['start']}})).toBeNull());
  it('rejects nonterminal goal',()=>expect(resolve({...config,validation:{...validation,goalStateIds:['ready']}})).toBeNull());
  it('grades successful replay',()=>expect(grade(answer.actionIds)).toEqual({score:100,passed:true}));
  it('grades repeated legal action',()=>expect(grade(['prepare','wait','wait','finish'])).toEqual({score:100,passed:true}));
  it('grades failed branch',()=>expect(grade(['skip'])).toEqual({score:0,passed:false}));
  it('grades partial path',()=>expect(grade(['prepare'])).toEqual({score:0,passed:false}));
  it('rejects illegal transition',()=>expect(()=>grade(['finish'])).toThrow(BadRequestException));
  it('rejects unknown action',()=>expect(()=>grade(['x'])).toThrow(BadRequestException));
  it('rejects actions after terminal',()=>expect(()=>grade(['prepare','finish','wait'])).toThrow(BadRequestException));
  it('rejects over budget',()=>expect(()=>grade(['prepare','wait','wait','wait','finish'])).toThrow(BadRequestException));
  it('rejects empty submission',()=>expect(()=>parseActivitySubmission(r,{requestKey,actionIds:[]})).toThrow(BadRequestException));
  it('rejects injected score',()=>expect(()=>parseActivitySubmission(r,{...answer,score:100})).toThrow(BadRequestException));
  it('preserves ordered retry',()=>expect(sameActivitySubmission(r,answer,{...answer})).toBe(true));
  it('rejects reordered retry',()=>expect(sameActivitySubmission(r,answer,{...answer,actionIds:[...answer.actionIds].reverse()})).toBe(false));
  it('validates evidence',()=>expect(isPassingEvidence(r,evidence)).toBe(true));
  it('rejects forged evidence',()=>expect(isPassingEvidence(r,{...evidence,submission:{requestKey,actionIds:['skip']}})).toBe(false));
  it('rejects stale hash',()=>expect(isPassingEvidence(r,{...evidence,configHash:'old'})).toBe(false));
  it('validates release',()=>expect(validateDraftRelease([{id:'n',identityId:'i',displayOrder:1,prerequisites:[],activities:[{id:'a',type:'MINIGAME',required:true,config}]}])).toEqual([]));
});
