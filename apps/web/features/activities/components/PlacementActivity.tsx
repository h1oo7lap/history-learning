'use client';
import { useState } from 'react';
import { placeItem, removePlacement, type PlacementConfig, type PlacementAnswer } from '../renderer-registry';
const dragType = 'application/x-history-placement';
export function PlacementActivity({config, choice, disabled, onChoice}: {config: PlacementConfig; choice: PlacementAnswer; disabled: boolean; onChoice: (answer: PlacementAnswer) => void}) {
  const [selected, setSelected] = useState('');
  function place(itemId: string, slotId: string) {
    if (disabled || !config.payload.items.some(i => i.id === itemId)) return;
    onChoice(placeItem(config, choice, itemId, slotId));
    setSelected('');
  }
  return <fieldset disabled={disabled} className="min-w-0 space-y-4">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">Đặt vật phẩm</legend>
    <p className="break-words">{config.instructions}</p>
    <p role="status">Đã đặt {choice.length}/{config.payload.items.length} vật phẩm</p>
    <p className="text-sm">Kéo vật phẩm vào vị trí hoặc chọn vật phẩm rồi chọn vị trí trong danh sách.</p>
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
      {config.payload.items.map(item => <button key={item.id} type="button" aria-pressed={selected === item.id} draggable={!disabled}
        onDragStart={e => {if (disabled) {e.preventDefault(); return;} e.dataTransfer.setData(dragType, item.id); e.dataTransfer.effectAllowed = 'move';}}
        onClick={() => setSelected(item.id)} className={`min-w-0 break-words rounded-xl border p-3 ${selected === item.id ? 'border-[#8a5429] bg-amber-100' : 'bg-white'}`}>
        {item.label}<span className="block text-xs">{choice.some(a => a.itemId === item.id) ? 'Đã đặt' : 'Chưa đặt'}</span>
      </button>)}
    </div>
    <div className="relative h-64 min-w-0 rounded-xl border bg-stone-100 p-5" aria-label="Sơ đồ vị trí"><div className="relative h-full w-full">
      {config.payload.slots.map((slot, index) => <button key={slot.id} type="button" aria-label={`${slot.label}, vị trí ${index + 1}`} title={slot.label}
        style={{left: `${slot.x}%`, top: `${slot.y}%`, transform: 'translate(-50%, -50%)'}}
        className={`absolute flex h-8 w-8 items-center justify-center rounded-full border text-sm font-bold ${choice.some(a => a.slotId === slot.id) ? 'bg-emerald-100' : 'bg-white'}`}
        onClick={() => place(selected, slot.id)} onDragOver={e => {if (!disabled) e.preventDefault();}} onDrop={e => {e.preventDefault(); place(e.dataTransfer.getData(dragType), slot.id);}}>{index + 1}</button>)}
      </div>
    </div>
    <div className="space-y-2">
      {config.payload.slots.map((slot, index) => <div key={slot.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border p-2"
        onDragOver={e => {if (!disabled) e.preventDefault();}} onDrop={e => {e.preventDefault(); place(e.dataTransfer.getData(dragType), slot.id);}}>
        <button type="button" onClick={() => place(selected, slot.id)} className="min-w-0 flex-1 break-words rounded-lg p-2 text-left">
          {index + 1}. {slot.label}<span className="block text-sm">{config.payload.items.find(i => i.id === choice.find(a => a.slotId === slot.id)?.itemId)?.label ?? 'Chưa đặt'}</span>
        </button>
        <button type="button" disabled={disabled || !choice.some(a => a.slotId === slot.id)} onClick={() => onChoice(removePlacement(choice, slot.id))} className="rounded-lg border px-3 py-2 disabled:opacity-50">Gỡ</button>
      </div>)}
    </div>
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => {setSelected(''); onChoice([]);}}>Đặt lại</button>
  </fieldset>;
}
