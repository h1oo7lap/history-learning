'use client';
import {createContext,useContext,useState,type ReactNode} from 'react';
import type {DataScope} from '@/lib/admin-data-scope';
const Context=createContext<{scope:DataScope;setScope:(s:DataScope)=>void}>({scope:'official',setScope:()=>{}});
export function AdminScopeProvider({children}:{children:ReactNode}){const [scope,setScope]=useState<DataScope>('official');return <Context.Provider value={{scope,setScope}}>{children}</Context.Provider>}
export const useAdminScope=()=>useContext(Context);
export function ScopeSelector(){const {scope,setScope}=useAdminScope();return <label className="block px-5 pb-3 text-xs">Phạm vi dữ liệu<select className="mt-1 w-full rounded p-2 bg-[#fff8e7] text-[#173b33]" value={scope} onChange={e=>setScope(e.target.value as DataScope)}><option value="official">Chính thức</option><option value="test">Ngoài chương trình / TEST</option><option value="all">Tất cả</option></select></label>}
export function ScopedContent({children}:{children:ReactNode}){const {scope}=useAdminScope();return <div key={scope}>{children}</div>}
