"use client";
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
const themes: Record<string,string> = {campaigns:'journey',lessons:'library',collection:'collection',quiz:'quiz',dashboard:'dashboard',profile:'profile',chat:'ai',videos:'video'};
export function HeritageMotion() {
 const pathname = usePathname();
 useEffect(() => {
  if (pathname.startsWith('/admin')) return;
  const theme = themes[pathname.split('/')[1] ?? ''];

  const body = document.body;
  if (theme) body.dataset.heritageScene = theme;
  body.dataset.heritageCursor = 'true';
  const glow = document.createElement('div');
  glow.className = 'hv-glow'; glow.setAttribute('aria-hidden','true'); body.append(glow);
  const atmosphere = document.createElement('div');
  atmosphere.className = 'hv-atmosphere'; atmosphere.setAttribute('aria-hidden','true');
  if (theme) {
    for (const name of ['hv-landscape','hv-mist']) { const layer=document.createElement('div'); layer.className=name; atmosphere.append(layer); }
    body.prepend(atmosphere);
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine) and (hover: hover)');
  let frame = 0; let px = 0; let py = 0;
  const update = () => { frame = 0; glow.style.transform=`translate3d(${px-50}px,${py-50}px,0)`; body.style.setProperty('--hv-scroll', `${Math.min(window.scrollY * .24, 180)}px`); };
  const schedule = () => { if (!frame && !motion.matches) frame = requestAnimationFrame(update); };
  const move = (e: PointerEvent) => { if (!fine.matches || motion.matches || e.pointerType === 'touch') return; px=e.clientX;py=e.clientY;glow.style.opacity='1'; schedule(); };
  const hide = () => {glow.style.opacity='0';};
  const click = (e: PointerEvent) => { if (!fine.matches || motion.matches || e.pointerType === 'touch' || e.button !== 0) return; const ring=document.createElement('span'); ring.className='hv-click'; ring.style.left=`${e.clientX}px`; ring.style.top=`${e.clientY}px`; body.append(ring); ring.addEventListener('animationend',()=>ring.remove(),{once:true}); };
  const seen = new WeakSet<Element>();
  const observer = new IntersectionObserver(entries => entries.forEach(e=>{if(e.isIntersecting){observer.unobserve(e.target); if(!motion.matches) e.target.animate([{opacity:.2,transform:'translateY(30px)'},{opacity:1,transform:'translateY(0)'}],{duration:720,easing:'cubic-bezier(.2,.7,.2,1)'});}}),{threshold:.12});
  const scan = () => theme && document.querySelectorAll('.heritage-card,.hl-card,.ui14-stage-art,.heritage-map,main > section,main > article').forEach(el=>{if(!seen.has(el)){seen.add(el);observer.observe(el);}});
  const mutations=new MutationObserver(() => { scan(); }); mutations.observe(body,{childList:true,subtree:true}); scan();
  document.documentElement.addEventListener('pointerleave',hide); window.addEventListener('blur',hide);
  window.addEventListener('pointermove',move,{passive:true}); window.addEventListener('pointerdown',click,{passive:true}); window.addEventListener('scroll',schedule,{passive:true}); schedule();
  return ()=>{delete body.dataset.heritageScene; delete body.dataset.heritageCursor; glow.remove(); atmosphere.remove(); document.documentElement.removeEventListener('pointerleave',hide); window.removeEventListener('blur',hide); observer.disconnect(); mutations.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('pointermove',move); window.removeEventListener('pointerdown',click); window.removeEventListener('scroll',schedule); body.querySelectorAll('.hv-click').forEach(e=>e.remove()); ['--hv-x','--hv-y','--hv-scroll'].forEach(k=>body.style.removeProperty(k));};
 },[pathname]);
 return null;
}
