'use client';
import { useEffect, useState, useRef } from 'react';
import { ArrowUp, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
const eras = [
 ['Buổi đầu dựng nước','Văn Lang – Âu Lạc','illustrations/trong-dong-dong-son-e14cde393a62-thumb.webp'],
 ['40','Khởi nghĩa Hai Bà Trưng','illustrations/hai-ba-trung-393ba62f4c61-thumb.webp'],
 ['938','Chiến thắng Bạch Đằng','card-candidates/ngo-quyen-21322268cd6e-thumb.webp'],
 ['1010','Dời đô về Thăng Long','illustrations/chieu-doi-do-64c66ba6c971-thumb.webp'],
 ['Thế kỷ XIII','Hào khí Đông A','card-candidates/tran-hung-dao-8a69ce2bfea2-thumb.webp'],
 ['1428','Nhà Lê sơ','card-candidates/le-loi-9e3ea496a0ad-thumb.webp'],
 ['1789','Đại thắng mùa xuân Kỷ Dậu','card-candidates/quang-trung-0cdd31df08ca-thumb.webp'],
 ['1945','Cách mạng tháng Tám','card-candidates/ho-chi-minh-96611d55efa7-thumb.webp'],
 ['1986 – nay','Đổi mới và phát triển','illustrations/trong-dong-dong-son-e14cde393a62-thumb.webp'],
];
export function HistoryMotion() {
 const [visible,setVisible]=useState(false);
 useEffect(()=>{const update=()=>setVisible(window.scrollY>500);update();window.addEventListener('scroll',update,{passive:true});return()=>window.removeEventListener('scroll',update);},[]);
 return visible ? <button type="button" className="living-top" aria-label="Về đầu trang" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}><ArrowUp size={22}/></button>:null;
}
export function LivingGallery(){
 const [index,setIndex]=useState(0); const [playing,setPlaying]=useState(true); const [hover,setHover]=useState(false);
 useEffect(()=>{const m=window.matchMedia('(prefers-reduced-motion: reduce)'); const update=()=>{if(m.matches)setPlaying(false);};update();m.addEventListener('change',update);return()=>m.removeEventListener('change',update);},[]);
 useEffect(()=>{if(!playing||hover)return;const timer=window.setInterval(()=>{if(!document.hidden)setIndex(i=>(i+1)%eras.length);},6500);return()=>window.clearInterval(timer);},[playing,hover]);
 const move=(n:number)=>{setPlaying(false);setIndex(i=>(i+n+eras.length)%eras.length);};
 const era=eras[index];
 return <div className="living-gallery lg:col-span-2" onPointerEnter={()=>setHover(true)} onPointerLeave={()=>setHover(false)} onFocusCapture={()=>setHover(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHover(false);}}>
 <div className="living-scene" key={index} aria-hidden="true" style={{backgroundImage:`url('/history/${era[2]}')`}}/>
 <figure className="living-frame" key={`frame-${index}`}><img src={`/history/${era[2].replace("-thumb.webp","-full.webp")}`} alt="" style={{objectPosition:index===3?"70% center":"center 32%"}} width={360} height={320}/><figcaption><span>{era[0]}</span><strong>{era[1]}</strong><small>Tranh / họa tiết minh họa</small></figcaption></figure>
 <div className="living-controls"><button type="button" aria-label="Ảnh trước" onClick={()=>move(-1)}><ChevronLeft/></button><span>{index+1} / {eras.length}</span><button type="button" aria-label="Ảnh tiếp theo" onClick={()=>move(1)}><ChevronRight/></button><button type="button" aria-label={playing?'Dừng trình chiếu':'Phát trình chiếu'} onClick={()=>setPlaying(p=>!p)}>{playing?<Pause/>:<Play/>}</button></div>
 </div>;
}
export { HistoricalTimeline } from "./HistoricalAtlas";
export function HistoryBackdrop(){const ref=useRef<HTMLDivElement>(null);useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');let frame=0;const update=(e:PointerEvent)=>{if(media.matches||e.pointerType==='touch')return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{ref.current?.style.setProperty('--atlas-x',`${e.clientX}px`);ref.current?.style.setProperty('--atlas-y',`${e.clientY}px`);});};window.addEventListener('pointermove',update,{passive:true});return()=>{window.removeEventListener('pointermove',update);cancelAnimationFrame(frame);};},[]);return <div ref={ref} className="history-backdrop" aria-hidden="true"><i/><i/><b/></div>}
