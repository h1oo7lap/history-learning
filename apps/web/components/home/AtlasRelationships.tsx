'use client';
import {useState} from 'react';
import './atlas-relationships.css';
import {AtlasFamilyTree} from './AtlasFamilyTree';
type Relation={from:string;to:string;kind:'family'|'succession'|'service'|'event';label:string};
const relations:Relation[]=[
{from:'Trưng Trắc',to:'Trưng Nhị',kind:'family',label:'Chị em'},
{from:'Lý Bí',to:'Triệu Quang Phục',kind:'service',label:'Tướng lĩnh tiếp tục kháng chiến'},
{from:'Lê Lợi',to:'Nguyễn Trãi',kind:'service',label:'Lãnh tụ và mưu sĩ khởi nghĩa Lam Sơn'},
{from:'Nguyễn Nhạc',to:'Quang Trung',kind:'family',label:'Anh em'},
{from:'Gia Long',to:'Minh Mạng',kind:'succession',label:'Cha truyền ngôi cho con'},
{from:'Hồ Chí Minh',to:'Võ Nguyên Giáp',kind:'event',label:'Cùng lãnh đạo cuộc đấu tranh giành và bảo vệ độc lập'},
];
const labels={family:'Gia đình',succession:'Kế vị',service:'Vua – tướng / mưu sĩ',event:'Hoạt động lịch sử'};
export function AtlasRelationships({people,person,portraits,onSelect}:{people:string[];person:string;portraits:Record<string,{thumb:string;full:string}>;onSelect:(name:string)=>void}){
 const [view,setView]=useState<'relations'|'tree'>('relations');
 const [filter,setFilter]=useState<Relation['kind']|'all'>('all');
 const edges=relations.filter(r=>people.includes(r.from)&&people.includes(r.to));
 const visible=edges.filter(r=>filter==='all'||r.kind===filter);
 const node=(name:string)=><button type="button" className="ar-node" aria-pressed={person===name} onClick={()=>onSelect(name)}>{portraits[name]?<img src={portraits[name].thumb} alt="" loading="lazy"/>:<span className="ar-initial">{name.slice(0,1)}</span>}<span>{name}</span></button>;
 return <section className="ar-panel" aria-label="Quan hệ nhân vật"><h5>Khám phá quan hệ nhân vật</h5><div className="ar-filters"><button type="button" aria-pressed={view==='relations'} onClick={()=>setView('relations')}>Quan hệ</button><button type="button" aria-pressed={view==='tree'} onClick={()=>setView('tree')}>Phả hệ</button></div>{view==='tree'?<AtlasFamilyTree key={people.join("|")} people={people} person={person} portraits={portraits} onSelect={onSelect}/>:<><p>Chọn nhân vật để xem chi tiết. Chỉ hiển thị các quan hệ đã được khai báo.</p><div className="ar-filters"><button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>Tất cả</button>{(Object.keys(labels) as Relation['kind'][]).map(k=><button type="button" key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{labels[k]} ({edges.filter(r=>r.kind===k).length})</button>)}</div>{visible.map(r=><div className="ar-edge" key={r.from+r.to} data-kind={r.kind}>{node(r.from)}<div className="ar-link"><span>{r.label}</span><svg viewBox="0 0 120 18" aria-hidden="true"><path d="M2 9 H116" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={r.kind==='event'?'5 4':undefined}/>{r.kind==='succession'&&<path d="M108 3 L116 9 L108 15" fill="none" stroke="currentColor" strokeWidth="2"/>}</svg></div>{node(r.to)}</div>)}{!visible.length&&<p>Không có quan hệ thuộc loại đang chọn trong thời kỳ này.</p>}{filter==='all'&&<div className="ar-other">{people.filter(p=>!edges.some(r=>r.from===p||r.to===p)).map(p=><div key={p}>{node(p)}</div>)}</div>}</>}<small>Dữ liệu minh họa chọn lọc; cần đối chiếu nguồn sử liệu trước khi xuất bản chính thức.</small></section>;
}
