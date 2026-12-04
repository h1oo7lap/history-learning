'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api} from '@/lib/api-client';
import './atlas-knowledge.css';
type Kind='character'|'event'|'period';
type Selection={kind:Kind;name:string;id?:string};
type Profile={id:string;name:string;avatar?:string|null;biography?:string|null;shortDescription?:string|null;description?:string|null;birthYear?:number|null;deathYear?:number|null;location?:string|null;startYear?:number|null;endYear?:number|null};
type Result={profile:Profile|null;lessons:{slug:string;title:string}[];related:{kind:Kind;id:string;name:string;slug:string}[]};
const labels={character:'Nhân vật',event:'Sự kiện',period:'Thời kỳ'};
const year=(n:number)=>n<0?`${-n} TCN`:String(n);
export function AtlasKnowledge({name,kind,image}:{name:string;kind:Kind;image?:string}){
 const [focus,setFocus]=useState<Selection>({name,kind});
 const [result,setResult]=useState<Result|null>(null);const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{const controller=new AbortController();setStatus('loading');setResult(null);api.get<Result>('atlas/profile',{kind:focus.kind,name:focus.id?undefined:focus.name,id:focus.id},controller.signal).then(r=>{if(!controller.signal.aborted){setResult(r);setStatus('ready');}}).catch(()=>{if(!controller.signal.aborted)setStatus('error');});return()=>controller.abort();},[focus]);
 const p=result?.profile;const related=result?.related??[];const lessons=result?.lessons??[];const photo=p?.avatar|| (focus.name===name&&focus.kind===kind?image:undefined);
 return <section className="ak-panel" aria-label="Hồ sơ và liên kết lịch sử"><header><small>KHÁM PHÁ KIẾN THỨC</small><h5>{p?.name||focus.name}</h5><span>{labels[focus.kind]}</span></header>{(focus.id||focus.name!==name||focus.kind!==kind)&&<button type="button" onClick={()=>setFocus({name,kind})}>← Về lựa chọn ban đầu</button>}{status==='loading'?<p role="status">Đang tải hồ sơ…</p>:status==='error'?<p role="status">Chưa kết nối được API Atlas. Sơ đồ hiện tại vẫn sử dụng được. <button type="button" onClick={()=>setFocus({...focus})}>Thử lại</button></p>:!p?<p>Chưa có hồ sơ khớp duy nhất trong CMS. Không tự suy diễn dữ liệu.</p>:<><div className="ak-profile">{photo&&<img src={photo} alt={`Minh họa ${focus.name}`} loading="lazy"/>}<div>{p.birthYear!=null&&<p>Năm sinh: {year(p.birthYear)}</p>}{p.deathYear!=null&&<p>Năm mất: {year(p.deathYear)}</p>}{p.location&&<p>Địa điểm: {p.location}</p>}<p>{p.shortDescription||p.description||'Chưa có mô tả.'}</p>{p.biography&&<details><summary>Đọc tiểu sử</summary><p className="ak-biography">{p.biography}</p></details>}</div></div><h6>Mạng lưới kiến thức</h6><p>Các mục cùng được liên kết trong bài học đã xuất bản, không mặc định là quan hệ huyết thống hoặc tham gia sự kiện.</p><div className="ak-graph"><div className="ak-center">{focus.name}</div>{related.map(r=><button type="button" key={`${r.kind}:${r.id}`} onClick={()=>setFocus({kind:r.kind,name:r.name,id:r.id})}><small>{labels[r.kind]}</small>{r.name}</button>)}</div>{!related.length&&<p>Chưa có liên kết kiến thức.</p>}<h6>Bài học liên quan</h6>{lessons.length?<div className="ak-lessons">{lessons.map(l=><Link key={l.slug} href={`/lessons/${encodeURIComponent(l.slug)}`}>{l.title} →</Link>)}</div>:<p>Chưa có bài học đã xuất bản được liên kết.</p>}</>}</section>;
}
