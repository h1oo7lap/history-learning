'use client';
import type { GridMove } from '@history-learning/shared';
import { gridState, availableGridMoves, appendGridMove, type GridConfig, type GridAnswer } from '../renderer-registry';
const keys: Record<string, GridMove> = {arrowup:'UP',w:'UP',arrowdown:'DOWN',s:'DOWN',arrowleft:'LEFT',a:'LEFT',arrowright:'RIGHT',d:'RIGHT'};
const controls: {move:GridMove; label:string; symbol:string}[] = [{move:'UP',label:'Lên',symbol:'↑'},{move:'LEFT',label:'Trái',symbol:'←'},{move:'DOWN',label:'Xuống',symbol:'↓'},{move:'RIGHT',label:'Phải',symbol:'→'}];
export function GridNavigationActivity({config,choice,disabled,onChoice}: {config:GridConfig;choice:GridAnswer;disabled:boolean;onChoice:(answer:GridAnswer)=>void}) {
  const p=config.payload;
  const state=gridState(config,choice);
  const available=availableGridMoves(config,choice);
  const move=(direction:GridMove)=>{if(!disabled && available.includes(direction)) onChoice(appendGridMove(config,choice,direction));};
  const same=(a:{x:number;y:number},b:{x:number;y:number})=>a.x===b.x&&a.y===b.y;
  return <fieldset disabled={disabled} className="min-w-0 space-y-4">
    <legend className="mb-3 text-xl font-serif font-bold text-[#173b33]">Di chuyển và thu thập</legend>
    <p className="break-words">{config.instructions}</p>
    <p role="status">Số bước: {choice.length}/{p.maxMoves} · Vật phẩm: {state?.collectedIds.length ?? 0}/{p.collectibles.length}</p>
    <p className="text-sm">Chọn bản đồ để dùng phím mũi tên hoặc WASD, hoặc dùng các nút điều hướng.</p>
    <div tabIndex={disabled?-1:0} aria-label="Bản đồ điều hướng" className="mx-auto grid w-full max-w-lg gap-px rounded-lg border p-1 focus-visible:outline focus-visible:outline-2" style={{gridTemplateColumns:`repeat(${p.width}, minmax(0, 1fr))`}} onKeyDown={e=>{if(disabled||e.altKey||e.ctrlKey||e.metaKey)return;const direction=keys[e.key.toLowerCase()];if(direction){e.preventDefault();if(!e.repeat)move(direction);}}}>
      {Array.from({length:p.width*p.height},(_,i)=>{
        const cell={x:i%p.width,y:Math.floor(i/p.width)};
        const player=state&&same(cell,state.position), wall=p.obstacles.some(o=>same(o,cell)), goal=same(cell,p.goal), start=same(cell,p.start);
        const item=p.collectibles.find(c=>same(c,cell));const collected=item&&state?.collectedIds.includes(item.id);
        const label=player?'Người chơi':wall?'Vật cản':goal?'Đích':start?'Xuất phát':item?(collected?'Đã thu thập '+item.label:item.label):'Ô trống';
        return <div key={i} title={label} aria-label={`Hàng ${cell.y+1}, cột ${cell.x+1}: ${label}`} className={`flex aspect-square min-w-0 items-center justify-center rounded-sm text-xs font-bold sm:text-base ${player?'bg-blue-700 text-white':wall?'bg-slate-700 text-white':goal?'bg-amber-200 text-amber-950':'bg-emerald-50 text-emerald-900'}`}>{player?'●':wall?'■':goal?'⚑':start?'S':item?(collected?'✓':'◆'):''}</div>;
      })}
    </div>
    <p className="text-sm">● Người chơi · ■ Vật cản · ⚑ Đích · S Xuất phát · ◆ Vật phẩm · ✓ Đã thu thập</p>
    {state&&<p role="status">Vị trí: hàng {state.position.y+1}, cột {state.position.x+1}</p>}
    <div className="mx-auto grid w-full max-w-[12rem] grid-cols-3 gap-2">
      {controls.map(c=><button key={c.move} type="button" aria-label={c.label} disabled={disabled||!available.includes(c.move)} className={`min-h-11 rounded-lg border text-xl disabled:opacity-40 ${c.move==='UP'?'col-start-2':c.move==='LEFT'?'col-start-1':''}`} onClick={()=>move(c.move)}>{c.symbol}</button>)}
    </div>
    {p.collectibles.length>0&&<ul className="space-y-1">{p.collectibles.map(c=><li key={c.id} className="break-words">{state?.collectedIds.includes(c.id)?'✓':'○'} {c.label}</li>)}</ul>}
    {!state?<p role="alert">Đường đi không hợp lệ.</p>:state.completed?<p role="status">Đã đến đích và thu thập đủ vật phẩm. Hãy nộp kết quả.</p>:choice.length>=p.maxMoves?<p role="status">Đã hết số bước.</p>:null}
    <button type="button" disabled={disabled||!choice.length} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={()=>{if(!disabled)onChoice([]);}}>Đặt lại</button>
  </fieldset>;
}
