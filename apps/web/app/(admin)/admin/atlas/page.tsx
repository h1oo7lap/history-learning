'use client';
import {useEffect,useState} from 'react';
import {api} from '@/lib/api-client';
type Kind='character'|'event'|'period';
type Target={id:string;name:string;slug:string};
type Alias={key:string;kind:Kind;name:string;targetId:string;enabled:boolean};
type Data={characters:Target[];events:Target[];periods:Target[];overrides:Alias[];defaults:Record<string,string>};
export default function AtlasAdmin(){
 const [data,setData]=useState<Data>();const [kind,setKind]=useState<Kind>('character');const [name,setName]=useState('');const [targetId,setTarget]=useState('');const [enabled,setEnabled]=useState(true);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 const load=()=>api.get<Data>('admin/atlas').then(setData);
 useEffect(()=>{load().catch(()=>setMessage('Không tải được dữ liệu Atlas.'));},[]);
 const targets=data?.[kind==='character'?'characters':kind==='event'?'events':'periods']??[];
 const edit=(a:Alias)=>{setKind(a.kind);setName(a.name);setTarget(a.targetId);setEnabled(a.enabled);};
 return <section className="space-y-4"><h1 className="text-2xl font-bold">Historical Atlas — Tên gọi khác</h1><p>Quản lý ánh xạ hồ sơ ACTIVE chính thức. Tắt ánh xạ sẽ quay về tìm theo tên chính xác.</p><p role="status">{message}</p><button type="button" onClick={()=>load().catch(()=>setMessage('Không tải được dữ liệu.'))}>Tải lại</button><form className="grid gap-3 max-w-xl" onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage('');try{await api.put('admin/atlas/aliases',{kind,name,targetId,enabled});await load();setMessage('Đã lưu ánh xạ.');}catch{setMessage('Không lưu hoặc tải lại được. Kiểm tra dữ liệu và quyền.');}finally{setBusy(false);}}}>
 <label>Loại hồ sơ<select className="block w-full border rounded p-2" value={kind} onChange={e=>{setKind(e.target.value as Kind);setTarget('');}}><option value="character">Nhân vật</option><option value="event">Sự kiện</option><option value="period">Thời kỳ</option></select></label>
 <label>Tên gọi khác<input className="block w-full border rounded p-2" required maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>Hồ sơ chính thức<select className="block w-full border rounded p-2" required value={targetId} onChange={e=>setTarget(e.target.value)}><option value="">Chọn hồ sơ</option>{targets.map(t=><option key={t.id} value={t.id}>{t.name} ({t.slug})</option>)}</select></label>
 <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Bật ánh xạ</label><button className="bg-[#173b33] text-white rounded p-2" disabled={busy||!data||!targetId}>Lưu ánh xạ</button></form>
 <h2 className="font-bold">Ánh xạ quản trị</h2>{data?.overrides.map(a=><div key={a.key} className="border rounded p-3 flex flex-wrap gap-3"><span>{a.name} — {a.enabled?'Bật':'Tắt'}</span><button className="underline" onClick={()=>edit(a)}>Chỉnh sửa</button></div>)}<h2 className="font-bold">Ánh xạ mặc định</h2>{Object.entries(data?.defaults??{}).map(([key,slug])=><div key={key}>{key} → {slug}</div>)}</section>;
}
