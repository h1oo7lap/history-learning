'use client';
import { useState } from 'react';
import styles from './atlas-biography-card.module.css';
type Props={name:string;avatar?:string|null;birthYear?:number|null;deathYear?:number|null;biography?:string|null;description?:string|null};
const year=(n:number)=>n<0?`${-n} TCN`:String(n);
export function AtlasBiographyCard({name,avatar,birthYear,deathYear,biography,description}:Props){
 name = name.normalize("NFC");
 const [flipped,setFlipped]=useState(false);
 const [failed,setFailed]=useState(false);
 const dates=birthYear!=null&&deathYear!=null?`${year(birthYear)} – ${year(deathYear)}`:birthYear!=null?`Sinh năm ${year(birthYear)}`:deathYear!=null?`Mất năm ${year(deathYear)}`:null;
 return <div className={styles.shell}>
 <div className={styles.stage}><div className={`${styles.card} ${flipped?styles.flipped:''}`}>
 <div className={`${styles.face} ${styles.front}`} aria-hidden={flipped}>
 <div className={styles.portrait}>{avatar&&!failed?<img src={avatar} alt={name} onError={()=>setFailed(true)} loading="lazy"/>:<span>Chưa có ảnh chân dung</span>}</div>
 <div className={styles.top}><div className={styles.brand}>SỬ VIỆT</div><div className={styles.tag}>DÒNG CHẢY THỜI GIAN</div></div>
 <div className={styles.bottom}><h3>{name}</h3>{dates&&<p className={styles.years}>{dates}</p>}<div className={styles.ornament} aria-hidden="true">──── ✦ ────</div></div><div className={styles.shine} aria-hidden="true"/>
 </div>
 <div className={`${styles.face} ${styles.back}`} aria-hidden={!flipped}>
 <div className={styles.heading}><small>TIỂU SỬ NHÂN VẬT</small><h3>{name}</h3>{dates&&<p>{dates}</p>}</div>
 <div className={styles.bio} tabIndex={flipped?0:-1} role="region" aria-label={`Tiểu sử ${name}`}>
 {biography?.trim()?biography.trim().split(/\n+/).filter(Boolean).map((paragraph,i)=><p key={i}>{paragraph}</p>):<><p>Tiểu sử chi tiết chưa được cập nhật.</p>{description&&<p>{description}</p>}</>}
 </div><div className={styles.foot}>✦ SỬ VIỆT · DÒNG CHẢY TRI THỨC ✦</div>
 </div></div></div>
 <button type="button" className={styles.toggle} aria-pressed={flipped} onClick={()=>setFlipped(v=>!v)}>{flipped?'↻ Quay về mặt trước':'↻ Lật thẻ xem tiểu sử'}</button>
 </div>;
}
