import { describe, it, expect } from 'vitest';
import { loadPending, savePending, submissionStorageKey } from './submission-storage';
const body = {requestKey: '00000000-0000-4000-8000-000000000001', optionId: 'a'};
function storage(): Storage {
  const map = new Map<string, string>();
  return {get length(){return map.size;}, clear:()=>map.clear(), key:i=>Array.from(map.keys())[i] ?? null, getItem:k=>map.get(k) ?? null, setItem:(k,v)=>{map.set(k,v);}, removeItem:k=>{map.delete(k);}};
}
describe('pending submission storage', () => {
  it('restores and clears a pending submission', () => {const s=storage(); savePending(s,'k',body); expect(loadPending(s,'k')).toEqual(body); savePending(s,'k',null); expect(loadPending(s,'k')).toBeNull();});
  it('isolates user, node and activity', () => {const s=storage(); const k=submissionStorageKey('u','n','a'); savePending(s,k,body); for(const other of [submissionStorageKey('v','n','a'),submissionStorageKey('u','m','a'),submissionStorageKey('u','n','b')]) expect(loadPending(s,other)).toBeNull();});
  it('rejects corrupted storage', () => {const s=storage(); s.setItem('k','{}'); expect(()=>loadPending(s,'k')).toThrow();});
});
