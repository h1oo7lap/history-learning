'use client';
import React, { useRef, useState } from 'react';
import type { UserCollectionHistoryCardDto } from '@history-learning/shared';
import { RotateCw, Maximize2, X, Sparkles } from 'lucide-react';
import styles from './interactive-card.module.css';
const colors = { COMMON: '#c6a15b', RARE: '#70b9d9', EPIC: '#b998ef', LEGENDARY: '#ffd16a' };
export function InteractiveCardViewer({card,image,preview}: {card: UserCollectionHistoryCardDto; image?: string | null; preview: boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [flipped,setFlipped] = useState(false);
  const [failed,setFailed] = useState<string | null>(null);
  const [tilt,setTilt] = useState({x:0,y:0});
  const reset = () => setTilt({x:0,y:0});
  return <>
    <button ref={trigger} type="button" className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#c6a15b] px-3 py-3 font-semibold text-sm" onClick={()=>{setFlipped(false);reset();dialog.current?.showModal();}}><Maximize2 size={16}/> Khám phá thẻ 3D</button>
    <dialog ref={dialog} aria-label={`Khám phá ${card.name}`} className={styles.dialog} onClose={()=>{reset();trigger.current?.focus();}} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
      <div className={styles.panel}>
        <div className="flex items-center justify-between gap-3"><p className="text-xs font-bold tracking-widest text-[#e7c47d]">KHO TÀNG SỬ VIỆT</p><button type="button" autoFocus aria-label="Đóng xem thẻ" className="rounded-full p-3 hover:bg-white/10" onClick={()=>dialog.current?.close()}><X size={22}/></button></div>
        <h2 className="font-serif text-xl font-bold">{card.name}</h2>
        <div className={styles.stage} onPointerLeave={reset} onPointerMove={e=>{if(e.pointerType!=='mouse'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=e.currentTarget.getBoundingClientRect();setTilt({x:((r.top+r.height/2-e.clientY)/r.height)*16,y:((e.clientX-r.left-r.width/2)/r.width)*16});}}>
          <div className={styles.tilt} style={{'--rx':`${tilt.x}deg`,'--ry':`${tilt.y}deg`,'--edge':colors[card.rarity]} as React.CSSProperties}>
            <div className={`${styles.flip} ${flipped?styles.flipped:''}`}>
              <div className={styles.face} aria-hidden={flipped}>
                {image && failed!==image ? <img src={image} alt={card.name} onError={()=>setFailed(image)} referrerPolicy="no-referrer"/> : <div className={styles.placeholder}><Sparkles size={48}/>Chưa có ảnh tư liệu</div>}
                <div className={styles.shine} aria-hidden="true"/>
              </div>
              <div className={`${styles.face} ${styles.back}`} aria-hidden={!flipped}><div className={styles.backContent}><Sparkles size={32}/><h3 className="font-serif text-lg font-bold">{card.name}</h3><p className="text-sm whitespace-pre-wrap">{card.description || card.shortDescription || 'Kỷ vật hành trình lịch sử'}</p><p className="text-xs">Đã sở hữu</p></div></div>
            </div>
          </div>
        </div>
        {preview && <p className="text-xs text-[#e7c47d]">Minh họa chủ đề · Bản xem thử nội bộ</p>}
        <button type="button" aria-pressed={flipped} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e7c47d] p-3 font-bold text-[#173b33]" onClick={()=>{reset();setFlipped(v=>!v);}}><RotateCw size={18}/>{flipped?'Xem mặt trước':'Lật xem mặt sau'}</button>
        <p className="text-xs text-center">Di chuột để nghiêng thẻ · Nhấn nút để lật · Esc để đóng</p>
      </div>
    </dialog>
  </>;
}
