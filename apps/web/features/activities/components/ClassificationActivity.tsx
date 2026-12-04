'use client';
import { assignGroup, type ClassificationConfig, type ClassificationAnswer } from '../renderer-registry';
export function ClassificationActivity({config, choice, disabled, onChoice}: {config: ClassificationConfig; choice: ClassificationAnswer; disabled: boolean; onChoice: (answer: ClassificationAnswer) => void}) {
  return <fieldset disabled={disabled} className="min-w-0 space-y-3">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">Phân loại</legend>
    <p className="break-words text-sm text-stone-600">{config.instructions}</p>
    <p role="status">Đã phân loại {choice.length}/{config.payload.items.length} đối tượng</p>
    {config.payload.items.map(item => <label key={item.id} className="grid min-w-0 gap-2 rounded-xl border border-[#d9c7a6] bg-[#fffdf7] p-4 sm:grid-cols-2 sm:items-center">
      <span className="min-w-0 break-words font-medium">{item.label}</span>
      <select className="w-full min-w-0 rounded-lg border p-2" value={choice.find(a => a.itemId === item.id)?.groupId ?? ''} onChange={e => onChoice(assignGroup(choice, item.id, e.target.value))}>
        <option value="">Chọn nhóm</option>
        {config.payload.groups.map(group => <option key={group.id} value={group.id}>{group.label}</option>)}
      </select>
    </label>)}
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => onChoice([])}>Đặt lại</button>
  </fieldset>;
}
