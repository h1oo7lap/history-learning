import { api } from '@/lib/api-client';
import { runActivityRequest } from './network';
import { snapshotSchema,eventSchema,type Pending } from './timed-session';
const path=(n:string,a:string)=>`campaigns/nodes/${encodeURIComponent(n)}/activities/${encodeURIComponent(a)}/timed`;
export async function activeTimed(n:string,a:string){return snapshotSchema.nullable().parse(await runActivityRequest(signal=>api.get<unknown>(`${path(n,a)}/active`,undefined,signal)));}
export async function getTimed(n:string,a:string,id:string){
 const s=snapshotSchema.parse(await runActivityRequest(signal=>api.get<unknown>(`${path(n,a)}/${encodeURIComponent(id)}`,undefined,signal)));
 if(s.sessionId!==id)throw new Error('Session không khớp');
 return s;
}
export async function sendTimed(n:string,a:string,p:Pending){
 const root=path(n,a);
 if(p.kind==='start')return snapshotSchema.parse(await runActivityRequest(signal=>api.post<unknown>(`${root}/start`,p.body,signal)));
 const url=`${root}/${encodeURIComponent(p.sessionId)}`;
 const result=p.kind==='event'?eventSchema.parse(await runActivityRequest(signal=>api.post<unknown>(`${url}/events`,p.body,signal))):snapshotSchema.parse(await runActivityRequest(signal=>api.post<unknown>(`${url}/${p.kind}`,undefined,signal)));
 if(result.sessionId!==p.sessionId)throw new Error('Session không khớp');
 return result;
}
