'use client';
import { useEffect, useRef, useState } from 'react';
import type { AtlasProfileResponseDto } from '@history-learning/shared';
import { atlasApi } from '@/features/atlas/api';
import { AtlasBiographyCard } from './AtlasBiographyCard';
import styles from './atlas-biography-card.module.css';
export function AtlasBiographyLauncher({name,image}:{name:string;image?:string}) {
 const dialog=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false);
 const [result,setResult]=useState<AtlasProfileResponseDto|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  setResult(null);setError(false);
  atlasApi.getProfile({kind:'character',name},controller.signal).then(r=>{if(!controller.signal.aborted)setResult(r)}).catch(()=>{if(!controller.signal.aborted)setError(true)});
  return()=>controller.abort();
 },[open,name]);
 const p=result?.profile;
 return <><button type="button" className={styles.launch} onClick={()=>{dialog.current?.showModal();setOpen(true)}}>Xem thẻ nhân vật</button>
 <dialog ref={dialog} className={styles.dialog} aria-label={`Thẻ nhân vật ${name}`} onClose={()=>setOpen(false)}>
 <button type="button" className={styles.close} onClick={()=>dialog.current?.close()}>Đóng ×</button>
 {open&&(error?<p role="status">Không tải được hồ sơ. Hãy đóng và mở lại.</p>:!result?<p role="status">Đang tải thẻ…</p>:!p?<p>Chưa có hồ sơ nhân vật.</p>:<AtlasBiographyCard key={name} name={p.name} avatar={p.avatar||image} birthYear={p.birthYear} deathYear={p.deathYear} biography={p.biography} description={p.shortDescription}/>)}
 </dialog></>;
}
