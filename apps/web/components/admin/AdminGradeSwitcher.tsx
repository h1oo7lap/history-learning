'use client';

import React from 'react';

export interface AdminGradeItem {
  id: string;
  name: string;
  code?: string;
}

export interface AdminGradeSwitcherProps {
  grades: AdminGradeItem[];
  selectedGradeId: string;
  onSelectGrade: (gradeId: string) => void;
  entityName?: string;
  isLoading?: boolean;
}

export function AdminGradeSwitcher({grades,selectedGradeId,onSelectGrade,entityName='nội dung',isLoading=false}: AdminGradeSwitcherProps) {
 const [showTest,setShowTest]=React.useState(false);
 const official=grades.filter(g=>/^GRADE_(4|5|6|7|8|9|10|11|12)$/.test(g.code??''));
 const other=grades.filter(g=>!official.some(o=>o.id===g.id));
 if(isLoading||!grades.length)return null;
 const testSelected=other.some(g=>g.id===selectedGradeId);
 const button=(g:AdminGradeItem)=><button key={g.id} type="button" aria-pressed={selectedGradeId===g.id} onClick={()=>onSelectGrade(g.id)} className={`btn btn-sm ${selectedGradeId===g.id?'btn-primary':'btn-ghost'}`}>{g.name}</button>;
 return <section className="card p-4 mb-5 space-y-3"><h2 className="font-bold">Khối lớp biên soạn</h2><p className="text-sm text-muted">Lọc {entityName} theo phạm vi dữ liệu hiện tại.</p>{[{label:'Tiểu học',codes:[4,5]},{label:'THCS',codes:[6,7,8,9]},{label:'THPT',codes:[10,11,12]}].map(group=><div key={group.label} className="flex flex-wrap items-center gap-2"><span className="w-24 text-sm font-semibold">{group.label}</span>{group.codes.flatMap(n=>official.filter(g=>g.code===`GRADE_${n}`).map(button))}</div>)}<div className="flex flex-wrap gap-3 items-center border-t border-line pt-3"><button type="button" className="btn btn-sm btn-ghost" onClick={()=>setShowTest(!showTest)} aria-expanded={showTest}>{showTest?'Ẩn':'Hiện'} lớp ngoài chương trình ({other.length})</button><button type="button" className="btn btn-sm btn-ghost" aria-pressed={selectedGradeId==='ALL'} onClick={()=>onSelectGrade('ALL')}>Tất cả trong phạm vi</button></div>{(showTest||testSelected)&&<select aria-label="Lớp ngoài chương trình" className="input w-full" value={testSelected?selectedGradeId:''} onChange={e=>{if(e.target.value)onSelectGrade(e.target.value)}}><option value="">Chọn lớp ngoài chương trình</option>{other.map(g=><option key={g.id} value={g.id}>{g.name} · {g.code}</option>)}</select>}</section>;
}
