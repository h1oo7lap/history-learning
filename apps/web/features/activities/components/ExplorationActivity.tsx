'use client';
import { useState } from 'react';
import { visitPoint, type ExplorationConfig, type ExplorationAnswer } from '../renderer-registry';
export function ExplorationActivity({config, choice, disabled, onChoice, review = false}: {config: ExplorationConfig; choice: ExplorationAnswer; disabled: boolean; onChoice: (answer: ExplorationAnswer) => void; review?: boolean}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const {points, imageUrl, imageAlt} = config.payload;
  function open(id: string) {
    if (disabled && !review) return;
    setSelected(id);
    if (!review) onChoice(visitPoint(config, choice, id));
  }
  return <section className="min-w-0 space-y-3">
    <h2 className="text-xl font-bold">Khám phá lịch sử</h2>
    <p className="break-words">{config.instructions}</p>
    <p role="status">Đã khám phá {choice.length}/{points.length} điểm</p>
    <progress className="w-full" value={choice.length} max={points.length} />
    {imageUrl && !imageFailed && <div className="relative overflow-hidden rounded-xl">
      <img src={imageUrl} alt={imageAlt ?? ''} className="block h-auto w-full" onError={() => setImageFailed(true)} />
      {points.map((p,i) => p.hotspot && <button key={p.id} type="button" disabled={disabled && !review} aria-label={p.label} className="absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#8a5429] text-white disabled:opacity-60" style={{left:`clamp(18px, ${p.hotspot.x}%, calc(100% - 18px))`,top:`clamp(18px, ${p.hotspot.y}%, calc(100% - 18px))`}} onClick={() => open(p.id)}>{choice.includes(p.id) ? '✓' : i+1}</button>)}
    </div>}
    {imageFailed && <p role="status">Không tải được ảnh. Hãy khám phá bằng danh sách bên dưới.</p>}
    {points.map((p,i) => <div key={p.id} className="min-w-0 rounded-xl border p-3">
      <button type="button" disabled={disabled && !review} aria-expanded={selected === p.id || review} className="w-full break-words text-left font-medium" onClick={() => open(p.id)}>{choice.includes(p.id) ? '✓' : i+1}. {p.label}</button>
      {(selected === p.id || review) && <p className="mt-2 whitespace-pre-wrap break-words">{p.description}</p>}
    </div>)}
    {!review && <button type="button" disabled={disabled} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => {setSelected(null);onChoice([]);}}>Đặt lại</button>}
  </section>;
}
