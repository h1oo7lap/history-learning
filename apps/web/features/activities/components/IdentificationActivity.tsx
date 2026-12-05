'use client';
import { useId, useState } from 'react';
import type { IdentificationConfig } from '../renderer-registry';
function VisualClue({url}: {url: string}) {
  const [failed, setFailed] = useState(false);
  return failed ? <p role="status">Không tải được hình ảnh nhận diện.</p> :
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Hình ảnh gợi ý nhận diện" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="max-h-80 w-full rounded-xl object-contain" />;
}
export function IdentificationActivity({config, choice, disabled, onChoice}: {config: IdentificationConfig; choice: string; disabled: boolean; onChoice: (answer: string) => void}) {
  const name = useId();
  return <fieldset disabled={disabled} className="min-w-0 space-y-3">
    <legend className="mb-3 break-words text-xl font-serif font-bold text-[#173b33]">{config.payload.question}</legend>
    <p className="break-words text-sm text-stone-600">{config.instructions}</p>
    {config.payload.clue && <p className="break-words rounded-xl border p-4">{config.payload.clue}</p>}
    {config.payload.imageUrl && <VisualClue key={config.payload.imageUrl} url={config.payload.imageUrl} />}
    {config.payload.options.map(option => <label key={option.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#d9c7a6] bg-[#fffdf7] p-4">
      <input type="radio" name={name} checked={choice === option.id} onChange={() => onChoice(option.id)} /><span className="min-w-0 break-words">{option.label}</span>
    </label>)}
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => onChoice('')}>Đặt lại</button>
  </fieldset>;
}
