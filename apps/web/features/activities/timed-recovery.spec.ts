import {describe,it,expect,vi} from 'vitest';
import {recoverStored,reconcilePending,shouldTick} from './timed-recovery';
import {runActivityRequest} from './network';
import type {Pending,Snapshot} from './timed-session';
const p:Pending={kind:'event',sessionId:'s',body:{requestKey:'91e60eda-f803-4ecc-af4d-a99e9a5492bf',actionId:'plant'}};
const s:Snapshot={sessionId:'s',status:'ACTIVE',startedAt:'2026-11-27T10:00:00.000Z',expiresAt:'2026-11-27T10:00:15.000Z',serverNow:'2026-11-27T10:00:03.000Z',acceptedCount:4,targetCount:10,attemptId:null};
describe('Timed recovery',()=>{
 it('R01 aborts timed request',async()=>{vi.useFakeTimers();try{const result=runActivityRequest(signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')))),15);const check=expect(result).rejects.toThrow('aborted');await vi.advanceTimersByTimeAsync(15);await check;}finally{vi.useRealTimers();}});
 it('R02 rejects offline without sending',async()=>{vi.stubGlobal('navigator',{onLine:false});try{const send=vi.fn();await expect(runActivityRequest(send)).rejects.toThrow('OFFLINE');expect(send).not.toHaveBeenCalled();}finally{vi.unstubAllGlobals();}});
 it('R03/R04/R10 preserves exact pending payload',()=>expect(recoverStored(JSON.stringify({sessionId:'s',pending:p})).value.pending).toEqual(p));
 it('R05 recovers malformed JSON',()=>expect(recoverStored('{').damaged).toBe(true));
 it('R06 rejects mismatched session and malformed payload',()=>{expect(recoverStored(JSON.stringify({sessionId:'other',pending:p})).damaged).toBe(true);expect(recoverStored(JSON.stringify({sessionId:'s',pending:{kind:'event'}})).value.pending).toBeNull();});
 it('R07-R09 requires matching terminal evidence',()=>{for(const status of ['CANCELLED','EXPIRED','COMPLETED'] as const){expect(reconcilePending(p,{...s,status})).toBe(true);}expect(reconcilePending(p,null)).toBe(false);expect(reconcilePending(p,s)).toBe(false);});
 it('R11 rejects unrelated session for reconciliation',()=>expect(reconcilePending(p,{...s,sessionId:'other',status:'CANCELLED'})).toBe(false));
 it('R12 stops terminal/completed timer',()=>{expect(shouldTick(s,true)).toBe(false);expect(shouldTick({...s,status:'CANCELLED'},false)).toBe(false);expect(shouldTick(s,false)).toBe(true);});
});
