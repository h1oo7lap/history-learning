import { HistoricalCardImage } from '@/components/gamification/HistoricalCardImage';
import { CheckCircle2, Gift, Sparkles } from 'lucide-react';
import type { CampaignRewardPreview, CampaignRewardResult } from '../types';

export function rewardMessage(result: CampaignRewardResult): string {
  if (result.alreadyClaimed) return 'Bạn đã nhận phần thưởng này.';
  const items: string[] = [];
  if (result.expGained > 0) items.push(`+${result.expGained} EXP`);
  if (result.cardGranted) items.push('1 thẻ lịch sử mới');
  return items.length ? `Nhận thưởng thành công: ${items.join(' · ')}!` : 'Đã nhận thưởng.';
}

export function CampaignRewardPanel({ reward, claimed, completed, busy, onClaim, claimAllowed = true }: {
  reward: CampaignRewardPreview | null;
  claimed: boolean;
  completed: boolean;
  busy: boolean;
  claimAllowed?: boolean;
  onClaim: () => void;
}) {
  if (claimed) return <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> Đã nhận thưởng</p>;
  if (!reward) return null;
  const unavailable = !!reward.card && reward.card.status !== 'ACTIVE';
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-[#e8ddc9] bg-white/80 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#79522b]"><Gift size={16} /> Phần thưởng</p>
      {reward.expAmount > 0 && <p className="flex items-center gap-2 font-bold text-amber-800"><Sparkles size={18} /> +{reward.expAmount} EXP</p>}
      {reward.card && <div className="rounded-xl border border-[#c6a15b] bg-[#fff8e8] p-3"><HistoricalCardImage key={reward.card.id} image={reward.card.image} slug={reward.card.slug} name={reward.card.name} className="mb-2 h-28 w-full object-contain"/><p className="font-semibold text-[#392b20]">{reward.card.name}</p><p className="text-xs text-[#79654e]">{({ COMMON: 'Thường', RARE: 'Hiếm', EPIC: 'Sử thi', LEGENDARY: 'Huyền thoại' } as Record<string, string>)[reward.card.rarity] ?? reward.card.rarity} · Thẻ lịch sử</p></div>}
      {!claimAllowed ? <p className="text-sm text-stone-600">Không thể nhận thưởng trong trạng thái hiện tại.</p> : unavailable ? <p className="text-sm text-amber-900">Phần thưởng tạm thời không khả dụng.</p> : completed ? (
        <button type="button" disabled={busy} onClick={onClaim} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"><Gift size={16} /> {busy ? 'Vui lòng chờ...' : 'Nhận thưởng'}</button>
      ) : <p className="text-xs text-[#79654e]">Hoàn thành để nhận phần thưởng.</p>}
    </div>
  );
}
