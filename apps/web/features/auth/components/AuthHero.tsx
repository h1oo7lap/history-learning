'use client';

import { GraduationCap } from 'lucide-react';

// Bộ sinh số giả ngẫu nhiên có hạt giống: cùng seed thì cùng kết quả,
// nên server và trình duyệt tạo ra đúng cùng một bộ sao (hết lỗi hydration).
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number, digits = 2) => Number(n.toFixed(digits));

export const STARS = (() => {
  const rand = mulberry32(20261006);
  return Array.from({ length: 60 }, () => ({
    left: `${round(rand() * 100)}%`,
    top: `${round(rand() * 100)}%`,
    duration: `${round(2 + rand() * 4)}s`,
    delay: `${round(rand() * 3)}s`,
    maxOpacity: String(round(0.3 + rand() * 0.7)),
  }));
})();

export function AuthHeroContent() {
  return (
    <div className="history-auth-content relative z-10 w-full max-w-xl px-8 py-12 text-center">
      <div aria-hidden="true" className="history-auth-medallion mx-auto mb-8 flex h-36 w-36 items-center justify-center rounded-full border border-[#d7b778] bg-[#173b33]/80 shadow-lg">
        <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-dashed border-[#d7b778]">
          <GraduationCap size={54} color="#efd29b" strokeWidth={1.4} />
        </div>
      </div>
      <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-[#efd29b]">Dấu ấn nghìn năm</p>
      <h2 className="mb-5 font-serif text-4xl font-bold leading-tight text-[#fff8e7]">Khám phá lịch sử<br /><span className="text-[#efd29b]">Việt Nam</span></h2>
      <p className="mx-auto mb-8 max-w-md leading-relaxed text-[#f5ebd8]">Mỗi bài học là một dấu mốc trên hành trình tìm hiểu quá khứ, từ buổi đầu dựng nước đến thời đại hôm nay.</p>
      <div className="grid grid-cols-2 gap-3 text-sm text-[#fff8e7]">
        {['Bài học lịch sử', 'Quiz tương tác', 'Bộ sưu tập thẻ', 'Hành trình khám phá'].map(label => (
          <div key={label} className="rounded-xl border border-[#d7b778]/50 bg-[#173b33]/80 px-3 py-4">{label}</div>
        ))}
      </div>
    </div>
  );
}

export { AuthHeroContent as AuthHero };
