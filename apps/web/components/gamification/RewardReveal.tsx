'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { CampaignRewardPreview } from '@/features/campaigns/types';
import { HistoricalCardImage } from './HistoricalCardImage';
import styles from './reward-reveal.module.css';
export type RevealData = { exp: number; cardGranted: boolean; card: CampaignRewardPreview['card'] };
export function RewardReveal({reward,onClose}: {reward: RevealData; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened,setOpened] = useState(false);
  useEffect(() => { const el=dialog.current; if (el && !el.open) el.showModal(); return () => { if(el?.open) el.close(); }; }, []);
  const rarity = reward.card?.rarity.toUpperCase();
  const tone = rarity === 'LEGENDARY' ? '#ffd16a' : rarity === 'EPIC' ? '#c9a5ff' : rarity === 'RARE' ? '#8ed8ef' : '#e6c58b';
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();onClose();}} aria-labelledby="reveal-title" className={styles.dialog}>
    <div className={styles.body} style={{borderColor:tone}}>
      <button type="button" className={styles.close} onClick={onClose} aria-label="Đóng phần thưởng">×</button>
      <p className={styles.eyebrow}>CHIẾN TÍCH SỬ VIỆT</p>
      <h2 id="reveal-title">{opened ? 'Phần thưởng của bạn' : 'Đã nhận thưởng thành công'}</h2>
      <p>Phần thưởng đã được lưu. Mở phong ấn để xem chi tiết.</p>
      {!opened ? <button type="button" className={styles.seal} onClick={()=>setOpened(true)}><span aria-hidden="true">✦</span>Mở phong ấn</button> : <div className={styles.reveal} aria-live="polite">
        {reward.exp > 0 && <p className={styles.exp}>+{reward.exp} EXP</p>}
        {reward.cardGranted && <div className={styles.card} style={{borderColor:tone}}>
          {reward.card && <HistoricalCardImage key={reward.card.id} image={reward.card.image} slug={reward.card.slug} name={reward.card.name} />}
          <strong>{reward.card?.name ?? 'Thẻ lịch sử mới'}</strong>
          {rarity && <small>{rarity}</small>}
          <p>Đã thêm thẻ vào bộ sưu tập</p>
        </div>}
        {!reward.cardGranted && <p>Không có thẻ mới trong lần nhận thưởng này.</p>}
        <Link className={styles.action} href="/collection">Xem bộ sưu tập</Link>
      </div>}
      <button type="button" className={styles.skip} onClick={onClose}>Tiếp tục học</button>
    </div>
  </dialog>;
}
