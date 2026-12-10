'use client';
import { useState } from 'react';
import { previewCardArt } from '@/features/collection/components/previewCardArt';
import { cardImageOptions } from '@/lib/historyCardAssets';
export function HistoricalCardImage({image,slug,name,preview,className,backdrop}: {image?:string|null;slug?:string;name:string;preview?:string;className?:string;backdrop?:boolean}) {
  const [failed,setFailed]=useState<string[]>([]);
  const src=cardImageOptions(image,slug,preview ?? (slug ? previewCardArt[slug] : undefined)).find(v=>!failed.includes(v));
  return src ? <>{backdrop&&<img src={src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl opacity-60" referrerPolicy="no-referrer" />}<img src={src} alt={name} className={className} onError={()=>setFailed(old=>[...old,src])} referrerPolicy="no-referrer" /></> : <span className="text-xs text-[#a58b60]">Chưa có ảnh tư liệu</span>;
}
