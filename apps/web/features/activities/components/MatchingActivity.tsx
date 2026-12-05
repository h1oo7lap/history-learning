'use client';
import { assignPair, type MatchingConfig, type MatchingAnswer } from '../renderer-registry';
export function MatchingActivity({config, choice, disabled, onChoice}: {config: MatchingConfig; choice: MatchingAnswer; disabled: boolean; onChoice: (answer: MatchingAnswer) => void}) {
  return <fieldset disabled={disabled} className="min-w-0 space-y-3">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">Ghép cặp</legend>
    <p className="text-sm text-stone-600">{config.instructions}</p>
    <p role="status">Đã ghép {choice.length}/{config.payload.leftItems.length} cặp</p>
    {config.payload.leftItems.map(item => <label key={item.id} className="grid gap-2 rounded-xl border border-[#d9c7a6] bg-[#fffdf7] p-4 sm:grid-cols-2 sm:items-center">
      <span className="break-words font-medium">{item.label}</span>
      <select className="w-full min-w-0 rounded-lg border p-2" value={choice.find(p => p.leftId === item.id)?.rightId ?? ''} onChange={e => onChoice(assignPair(choice, item.id, e.target.value))}>
        <option value="">Chọn cặp tương ứng</option>
        {config.payload.rightItems.map(right => <option key={right.id} value={right.id}>{right.label}</option>)}
      </select>
    </label>)}
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => onChoice([])}>Xóa các cặp</button>
  </fieldset>;
}
