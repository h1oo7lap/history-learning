'use client';
import { useEffect,useRef,useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { activityKeys,useActivityAttempt,useSyncActivityNode } from '../hooks';
import { campaignKeys } from '@/features/campaigns/hooks';
import { activeTimed,getTimed,sendTimed } from '../timed-api';
import { remaining,needsFinalize,timedStorageKey,type Stored,type Pending,type Snapshot,type TimedConfig } from '../timed-session';
import { ApiClientError } from '@/lib/api-client';
import { recoverStored,reconcilePending,shouldTick } from '../timed-recovery';
import type { ActivityResponse } from '../types';
const button='rounded-xl bg-[#173b33] motion-safe:transition-colors enabled:hover:bg-[#315e4e] px-4 py-3 font-semibold text-white disabled:opacity-50';
export function TimedInteractionActivity({activity,userId,nodeId,nodeCompleted,config}:{activity:ActivityResponse;userId:string;nodeId:string;nodeCompleted:boolean|undefined;config:TimedConfig}){
 const key=timedStorageKey(userId,nodeId,activity.activityId);
 const client=useQueryClient(); const sync=useSyncActivityNode(nodeId);
 const lock=useRef(false); const stored=useRef<Stored>({sessionId:null,pending:null}); const anchor=useRef(0);
 const [cooldownUntil,setCooldownUntil]=useState(0);
 const [session,setSession]=useState<Snapshot|null>(null); const [ms,setMs]=useState(0); const [busy,setBusy]=useState(false); const [ready,setReady]=useState(false); const [error,setError]=useState(''); const [pending,setPending]=useState<Pending|null>(null); const [notice,setNotice]=useState(''); const [synced,setSynced]=useState(false); const [tick,setTick]=useState(0);
 const completed=activity.completed||session?.status==='COMPLETED';
 const review=useActivityAttempt(userId,activity.reviewAttemptId??session?.attemptId??'');
 function save(value:Stored){window.sessionStorage.setItem(key,JSON.stringify(value));stored.current=value;setPending(value.pending);}
 function apply(s:Snapshot|null){if(s&&s.targetCount!==config.payload.targetCount)throw new Error('Mục tiêu không khớp');anchor.current=performance.now();setSession(s);setMs(s?remaining(s,0):0);}
 async function refresh(){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{
 const recovered=recoverStored(window.sessionStorage.getItem(key));
 stored.current=recovered.value;setPending(recovered.value.pending);
 if(recovered.damaged){save(recovered.value);setNotice('Dữ liệu phiên trên trình duyệt bị lỗi. Đang khôi phục từ máy chủ.');}
 const p=stored.current.pending;
 const id=p&&p.kind!=='start'?p.sessionId:!p?stored.current.sessionId:null;
 // A pending start must be replayed with its original key, not inferred from active lookup.
 if(p?.kind==='start'){apply(null);setNotice('Yêu cầu bắt đầu chưa xác định. Hãy thử lại yêu cầu đang chờ.');setReady(true);return;}
 const s=id?await getTimed(nodeId,activity.activityId,id):await activeTimed(nodeId,activity.activityId);
 if(p&&reconcilePending(p,s)&&s){apply(s);save({sessionId:null,pending:null});void client.invalidateQueries({queryKey:activityKeys.detail(userId,nodeId,activity.activityId)});void client.invalidateQueries({queryKey:campaignKeys.all});}
 else if(!stored.current.pending){apply(s);if(s)save({sessionId:s.status==='ACTIVE'?s.sessionId:null,pending:null});else if(stored.current.sessionId){setNotice('Không tìm thấy phiên đang hoạt động. Cần kiểm tra kết quả đã lưu.');void client.invalidateQueries({queryKey:activityKeys.detail(userId,nodeId,activity.activityId)});}}
 else if(s&&(s.sessionId===stored.current.sessionId)){apply(s);}
 else if(!s){void client.invalidateQueries({queryKey:activityKeys.detail(userId,nodeId,activity.activityId)});}
 setReady(true);
 }catch(e){setError(e instanceof Error?e.message:'Không thể khôi phục phiên');}finally{lock.current=false;setBusy(false);}}
 async function execute(p:Pending){if(lock.current||!ready||activity.completed||!activity.canSubmit)return;lock.current=true;setBusy(true);setError('');setNotice('');try{
 save({sessionId:p.kind==='start'?null:p.sessionId,pending:p});if(p.kind==='start')apply(null);const s=await sendTimed(nodeId,activity.activityId,p);apply(s);save({sessionId:s.status==='ACTIVE'?s.sessionId:null,pending:null});
 if(p.kind==='event'){setCooldownUntil(performance.now()+config.payload.minActionIntervalMs);if('eventResult' in s&&s.eventResult!=='ACCEPTED')setNotice(s.eventResult==='TOO_FAST'?'Thao tác quá nhanh.':s.eventResult==='NOT_ACCEPTED'?'Hành động chưa phù hợp.':'Phiên cần kết thúc.');}
 if(s.status==='COMPLETED'){void client.invalidateQueries({queryKey:activityKeys.detail(userId,nodeId,activity.activityId)});void client.invalidateQueries({queryKey:campaignKeys.all});try{setSynced(await sync.mutateAsync());}catch{setNotice('Kết quả đã lưu, cần đồng bộ chặng.');}}
 }catch(e){setError(e instanceof Error?e.message:'Chưa xác định kết quả. Hãy thử lại.');
 if(e instanceof ApiClientError&&e.status===409){try{const s=p.kind==='start'?null:await getTimed(nodeId,activity.activityId,p.sessionId);if(reconcilePending(p,s)&&s){apply(s);save({sessionId:null,pending:null});setError('');}else if(s&&p.kind!=='start'&&s.sessionId===p.sessionId){apply(s);}void client.invalidateQueries({queryKey:activityKeys.detail(userId,nodeId,activity.activityId)});void client.invalidateQueries({queryKey:campaignKeys.all});}catch{/* Preserve pending on uncertain recovery. */}}}finally{lock.current=false;setBusy(false);}}
 useEffect(()=>{if(activity.completed){try{window.sessionStorage.removeItem(key);}catch{}return;}if(activity.canSubmit)void refresh();},[key,activity.completed,activity.canSubmit]);
 useEffect(()=>{if(!shouldTick(session,completed))return;const timer=window.setInterval(()=>{setTick(performance.now());if(session)setMs(remaining(session,performance.now()-anchor.current));},100);return()=>window.clearInterval(timer);},[session,completed]);
 useEffect(()=>{if(ready&&!busy&&!error&&!pending&&!completed&&session&&needsFinalize(session,ms))void execute({kind:'finalize',sessionId:session.sessionId});},[ready,busy,error,pending,completed,session,ms]);
 const active=session?.status==='ACTIVE'; const disabled=busy||!ready||!!pending||!!error;
 return <section className="space-y-4 rounded-xl border p-4 min-w-0"><h2 className="text-xl font-bold break-words">{activity.title}</h2><p className="break-words">{config.instructions}</p>
 {completed?<><p role="status">Đã hoàn thành — 100/100</p>{review.data&&<p>Điểm đã lưu: {review.data.score}/100</p>}{nodeCompleted===false&&!synced&&<button className={button} disabled={sync.isPending} onClick={()=>void sync.mutateAsync().then(setSynced).catch(()=>setNotice('Chưa đồng bộ được chặng.'))}>Đồng bộ tiến độ</button>}</>:!activity.canSubmit?<p>Hoạt động không thể tiếp tục.</p>:<>
 <div className="grid grid-cols-2 gap-2"><div className="rounded-lg border p-3">Thời gian còn lại<p className="text-xl font-bold tabular-nums">{Math.ceil((session?ms:config.payload.durationMs)/1000)}s</p></div><div className="rounded-lg border p-3">Tiến độ<p className="text-xl font-bold">{session?.acceptedCount??0}/{config.payload.targetCount}</p></div></div>
 <progress className="w-full" max={config.payload.targetCount} value={session?.acceptedCount??0} aria-label="Tiến độ nhiệm vụ"/>
 {session?.status==='EXPIRED'&&<p role="status">Hết thời gian — 0/100. Bạn có thể thử lại.</p>}{session?.status==='CANCELLED'&&<p role="status">Đã hủy phiên.</p>}
 {active&&session?<><div className="grid gap-2 sm:grid-cols-2">{config.payload.actions.map(a=><button key={a.id} className={button+' break-words'} disabled={disabled||ms<=0||session.acceptedCount>=session.targetCount||tick<cooldownUntil} onClick={()=>void execute({kind:'event',sessionId:session.sessionId,body:{requestKey:crypto.randomUUID(),actionId:a.id}})}>{a.label}</button>)}</div><button className="rounded-lg border px-4 py-2" disabled={disabled} onClick={()=>void execute({kind:'cancel',sessionId:session.sessionId})}>Hủy nhiệm vụ</button></>:<button className={button} disabled={disabled} onClick={()=>void execute({kind:'start',body:{requestKey:crypto.randomUUID()}})}>Bắt đầu nhiệm vụ</button>}
 {pending&&<button className={button} disabled={busy||!ready} onClick={()=>void execute(pending)}>Thử lại yêu cầu đang chờ</button>}{error&&<button className={button} disabled={busy} onClick={()=>void refresh()}>Kiểm tra lại phiên</button>}
 </>}{busy&&<p role="status">Đang xử lý...</p>}{error&&<p role="alert" className="text-red-700 break-words">{error}</p>}{notice&&<p role="status">{notice}</p>}</section>;
}
