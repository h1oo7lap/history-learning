'use client';
import type { DecisionPublicConfig } from '../types';
export function DecisionActivity({ config, choice, disabled, onChoice }: {config: DecisionPublicConfig; choice: string; disabled: boolean; onChoice: (id: string) => void}) {
  return <fieldset disabled={disabled} className="space-y-3">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">{config.payload.question}</legend>
    <p className="text-sm text-stone-600">{config.instructions}</p>
    {config.payload.options.map(option => <label key={option.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#d9c7a6] bg-[#fffdf7] p-4">
      <input type="radio" name="decision-option" checked={choice === option.id} onChange={() => onChoice(option.id)} />{option.label}
    </label>)}
  </fieldset>;
}
