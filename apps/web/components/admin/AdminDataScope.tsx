import type { DataScope } from '@/lib/admin-data-scope';
export function AdminDataScope({value,onChange}:{value:DataScope;onChange:(value:DataScope)=>void}) {
 return <label className="card p-3 flex flex-wrap items-center gap-3"><span className="font-semibold">Phạm vi dữ liệu</span><select className="input" value={value} onChange={e=>onChange(e.target.value as DataScope)}><option value="official">Chương trình chính thức</option><option value="test">Ngoài chương trình / TEST</option><option value="all">Tất cả</option></select><span className="text-sm text-muted">Chỉ lọc hiển thị, không xóa dữ liệu.</span></label>;
}
