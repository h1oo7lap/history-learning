import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { GenericSubmissionGuard } from './submission';
import { loadTypedPending, saveTypedPending } from './submission-storage';
const schema = z.object({requestKey: z.string().uuid(), order: z.array(z.string().min(1)).min(2)}).strict();
type Body = z.infer<typeof schema>;
const key = '00000000-0000-4000-8000-000000000001';
const fixture = (restored: Body | null = null) => new GenericSubmissionGuard(schema, (order: string[], requestKey) => ({requestKey, order}), () => key, restored);
function storage(): Storage {
  const map = new Map<string,string>();
  return {get length(){return map.size;}, clear:()=>map.clear(), key:i=>Array.from(map.keys())[i] ?? null, getItem:k=>map.get(k) ?? null, setItem:(k,v)=>{map.set(k,v);}, removeItem:k=>{map.delete(k);}};
}
describe('generic submission', () => {
  it('retries an array payload exactly', () => {const g=fixture(); const first=g.begin(['a','b']); g.uncertain(); expect(g.begin(['a','b'])).toEqual(first);});
  it('rejects changed array order during retry', () => {const g=fixture(); g.begin(['a','b']); g.uncertain(); expect(()=>g.begin(['b','a'])).toThrow(); expect(g.isBusy).toBe(false);});
  it('detaches caller and returned arrays', () => {const g=fixture(); const answer=['a','b']; const body=g.begin(answer); answer.reverse(); body.order.reverse(); expect(g.pendingSubmission?.order).toEqual(['a','b']);});
  it('detaches pending getter', () => {const g=fixture(); g.begin(['a','b']); g.pendingSubmission!.order.reverse(); expect(g.pendingSubmission?.order).toEqual(['a','b']);});
  it('restores through typed storage', () => {const s=storage(); const body=fixture().begin(['a','b']); saveTypedPending(s,'k',body,schema); expect(fixture(loadTypedPending(s,'k',schema)).begin(['a','b'])).toEqual(body);});
  it('clears typed storage', () => {const s=storage(); saveTypedPending(s,'k',fixture().begin(['a','b']),schema); saveTypedPending(s,'k',null,schema); expect(loadTypedPending(s,'k',schema)).toBeNull();});
  it('rejects incompatible stored payload', () => {const s=storage(); s.setItem('k',JSON.stringify({requestKey:key,optionId:'a'})); expect(()=>loadTypedPending(s,'k',schema)).toThrow();});
  it('rejects invalid answer without locking', () => {const g=fixture(); expect(()=>g.begin([])).toThrow(); expect(g.isBusy).toBe(false); expect(g.pendingSubmission).toBeNull();});
});
