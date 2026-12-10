'use client';
import React, { useState } from 'react';
import { cardImageOptions, cardCandidates } from '@/lib/historyCardAssets';
import { previewCardArt } from './previewCardArt';
import { InteractiveCardViewer } from './InteractiveCardViewer';
import { Sparkles } from 'lucide-react';
import type { UserCollectionHistoryCardDto } from '@history-learning/shared';

const types = { CHARACTER: 'Nhân vật', EVENT: 'Sự kiện', ARTIFACT: 'Hiện vật', LOCATION: 'Địa danh' };
const rarities = { COMMON: 'Thường', RARE: 'Hiếm', EPIC: 'Sử thi', LEGENDARY: 'Huyền thoại' };
export function HistoryCard({ card }: { card: UserCollectionHistoryCardDto }) {
  const local = previewCardArt[card.slug] || cardCandidates[card.slug];
  const [failed, setFailed] = useState<string[]>([]);
  const image = cardImageOptions(card.image, card.slug, local).find(v => !failed.includes(v));
  return (
    <article className="group rounded-2xl border border-[#c6a15b] bg-card p-3 space-y-3 shadow-sm motion-safe:transition-transform motion-safe:hover:-translate-y-1">
      <div className="relative rounded-xl border border-[#c6a15b] bg-[#173b33] overflow-hidden">
        {image ? (
          <img src={image} onError={() => setFailed(old => [...old, image])} alt={card.name} className="block w-full h-auto" loading="lazy" referrerPolicy="no-referrer" />
        ) : <div className="flex aspect-[3/5] flex-col items-center justify-center gap-3 text-[#e7c47d]"><Sparkles aria-hidden="true" size={48} /><span className="text-xs">Chưa có ảnh tư liệu</span></div>}
      </div>
      {image && (image === local || image === cardCandidates[card.slug]) && <p className="text-xs text-muted">Minh họa chủ đề · Bản xem thử nội bộ</p>}
      <p className="inline-flex rounded-full border border-bronze/30 bg-bronze/10 px-3 py-1 text-xs font-semibold text-bronze-ink">{rarities[card.rarity]} · {types[card.type]}</p>
      <h3 className="font-serif text-lg font-bold text-ink">{card.name}</h3>
      {card.shortDescription && <p className="text-sm">{card.shortDescription}</p>}
      <p className="text-xs">Đã sở hữu{card.status !== 'ACTIVE' ? ' · Ngừng cấp mới' : ''}</p>
      <InteractiveCardViewer card={card} image={image} preview={Boolean(image && (image === local || image === cardCandidates[card.slug]))} />
      {card.description && <details><summary className="cursor-pointer text-sm">Chi tiết thẻ</summary><p className="whitespace-pre-wrap text-sm">{card.description}</p></details>}
    </article>
  );
}
