'use client';
import { initialOrdering, moveOrdering, type OrderingConfig, type OrderingAnswer } from '../renderer-registry';
export function OrderingActivity({config, choice, disabled, onChoice}: {config: OrderingConfig; choice: OrderingAnswer; disabled: boolean; onChoice: (answer: OrderingAnswer) => void}) {
  const button = 'min-h-11 min-w-11 rounded-lg border px-3 py-2 disabled:opacity-40';
  return <fieldset disabled={disabled} className="min-w-0 space-y-3">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">Sắp xếp thứ tự</legend>
    <p className="break-words text-sm text-stone-600">{config.instructions}</p>
    <ol className="space-y-2" aria-label="Thứ tự hiện tại">
      {choice.map((id, index) => <li key={id} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#d9c7a6] bg-[#fffdf7] p-3">
        <span className="shrink-0 font-bold">{index + 1}.</span>
        <span className="min-w-0 flex-1 break-words">{config.payload.items.find(item => item.id === id)?.label ?? id}</span>
        <div className="flex shrink-0 flex-col gap-1">
          <button type="button" className={button} disabled={disabled || index === 0} aria-label={`Di chuyển mục ${index + 1} lên`} onClick={() => onChoice(moveOrdering(choice, index, -1))}>↑</button>
          <button type="button" className={button} disabled={disabled || index === choice.length - 1} aria-label={`Di chuyển mục ${index + 1} xuống`} onClick={() => onChoice(moveOrdering(choice, index, 1))}>↓</button>
        </div>
      </li>)}
    </ol>
    <button type="button" className={button} onClick={() => onChoice(initialOrdering(config))}>Đặt lại thứ tự</button>
  </fieldset>;
}
