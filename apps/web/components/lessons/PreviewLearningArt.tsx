'use client';
import { useState } from 'react';
export function PreviewLearningArt({src, className = ''}: {src: string; className?: string}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <div className={`overflow-hidden bg-[#193c35] ${className.includes("absolute") ? "" : "relative"} ${className}`}>
    <img src={src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-xl" />
    <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-contain motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03]" />
    <span className="absolute bottom-1 right-1 rounded bg-black/75 px-2 py-1 text-[10px] text-white">Minh họa · Bản thử nội bộ</span>
  </div>;
}
