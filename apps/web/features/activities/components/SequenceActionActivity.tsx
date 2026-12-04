'use client';
import { sequenceState, availableSequenceActions, appendSequenceAction, type SequenceConfig, type SequenceAnswer } from '../renderer-registry';
export function SequenceActionActivity({config, choice, disabled, onChoice}: {config: SequenceConfig; choice: SequenceAnswer; disabled: boolean; onChoice: (answer: SequenceAnswer) => void}) {
  const state = config.payload.states.find(s => s.id === sequenceState(config, choice));
  const actions = availableSequenceActions(config, choice);
  return <fieldset disabled={disabled} className="min-w-0 space-y-4">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">Thực hiện nhiệm vụ</legend>
    <p className="break-words">{config.instructions}</p>
    <p role="status">Đã thực hiện {choice.length}/{config.payload.maxActions} hành động</p>
    {state ? <section aria-live="polite" className="min-w-0 rounded-xl border p-4">
      <h2 className="break-words font-bold">{state.label}</h2><p className="break-words">{state.description}</p>
    </section> : <p role="alert">Chuỗi hành động không hợp lệ.</p>}
    <div className="grid min-w-0 gap-2 sm:grid-cols-2">
      {actions.map(action => <button key={action.id} type="button" className="min-w-0 break-words rounded-xl border p-3 text-left disabled:opacity-50" onClick={() => {if (!disabled) onChoice(appendSequenceAction(config, choice, action.id));}}>{action.label}</button>)}
    </div>
    {state && !actions.length && <p>{choice.length >= config.payload.maxActions ? 'Đã hết số bước.' : 'Không còn hành động tiếp theo.'} Bạn có thể nộp kết quả hoặc đặt lại.</p>}
    <section className="min-w-0 rounded-xl border p-3"><h3 className="font-semibold">Lịch sử hành động</h3>
      {choice.length ? <ol className="list-decimal space-y-1 pl-5">{choice.map((id,index) => <li key={index} className="break-words">{config.payload.actions.find(a => a.id === id)?.label ?? id}</li>)}</ol> : <p>Chưa thực hiện hành động.</p>}
    </section>
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" disabled={disabled || !choice.length} onClick={() => {if (!disabled) onChoice([]);}}>Đặt lại</button>
  </fieldset>;
}
