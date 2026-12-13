'use client';

import {AdminScopeProvider,ScopeSelector,ScopedContent} from '@/components/admin/AdminScopeProvider';
import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useMe } from '@/features/auth/hooks';
import { Loader2, ShieldX, LayoutDashboard, Users, FolderOpen, Clock, UserRound, CalendarDays, Map, BookOpen, ListChecks, ClipboardList, Film, Layers, Route, Award } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const NAV_ICONS = { '/admin': LayoutDashboard, '/admin/users': Users, '/admin/topics': FolderOpen, '/admin/periods': Clock, '/admin/characters': UserRound, '/admin/events': CalendarDays, '/admin/atlas': Map, '/admin/lessons': BookOpen, '/admin/quizzes': ListChecks, '/admin/exams': ClipboardList, '/admin/videos': Film, '/admin/revisions': Layers, '/admin/campaigns': Route, '/admin/cards': Award };
const ADMIN_GROUPS = [
  { label: 'Hệ thống', links: [{ href: '/admin', label: 'Tổng quan' }, { href: '/admin/users', label: 'Người dùng' }] },
  { label: 'Kho tư liệu', links: [{ href: '/admin/topics', label: 'Chủ đề' }, { href: '/admin/periods', label: 'Giai đoạn' }, { href: '/admin/characters', label: 'Nhân vật' }, { href: '/admin/events', label: 'Sự kiện' }, { href: '/admin/atlas', label: 'Historical Atlas' }] },
  { label: 'Học tập', links: [{ href: '/admin/lessons', label: 'Bài học' }, { href: '/admin/quizzes', label: 'Quiz' }, { href: '/admin/exams', label: 'Đề luyện thi' }, { href: '/admin/videos', label: 'Video lịch sử' }, { href: '/admin/revisions', label: 'Phiên bản bài học / Quiz' }, { href: '/admin/campaigns', label: 'Hành trình' }] },
  { label: 'Gamification', links: [{ href: '/admin/cards', label: 'Thẻ lịch sử' }] },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isLoading, isError } = useMe();

  useEffect(() => {
    if (!isLoading && (isError || !user)) {
      router.replace('/login');
    }
  }, [isLoading, isError, user, router]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-3 bg-paper text-ink">
        <div className="w-12 h-12 rounded-md bg-seal text-paper flex items-center justify-center shadow-card">
          <Loader2 size={24} className="animate-spin" aria-hidden="true" />
        </div>
        <span className="text-sm font-sans text-muted">Đang xác thực quyền quản trị...</span>
      </div>
    );
  }

  if (!user) return null;

  // Forbidden for non-admin
  if (user.role !== 'ADMIN') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-center p-8 bg-paper text-ink">
        <div className="w-16 h-16 rounded-full bg-danger/10 text-danger flex items-center justify-center">
          <ShieldX size={32} aria-hidden="true" />
        </div>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">
          Không có quyền truy cập
        </h1>
        <p className="text-sm text-muted max-w-md leading-relaxed">
          Bạn không có quyền truy cập vào trang quản trị. Khu vực này chỉ dành riêng cho quản trị viên.
        </p>
        <Button asChild variant="primary" size="md">
          <Link href="/">Về trang chủ</Link>
        </Button>
      </div>
    );
  }

  return (
    <AdminScopeProvider><div className="a15-shell flex flex-col lg:flex-row min-h-screen bg-paper text-ink font-sans">
      {/* Admin sidebar */}
      <aside className="a15-sidebar w-full lg:w-64 shrink-0 bg-[#173b33] text-[#fff8e7] border-b lg:border-r border-[#c6a15b] py-2 lg:py-3 lg:sticky lg:top-0 lg:h-screen overflow-y-auto">
        <div className="px-5 pb-3 border-b border-[#c6a15b]/40 mb-3">
          <Link href="/admin" className="flex items-center gap-3 text-[#fff8e7] hover:text-[#e6c58b] transition-colors"> <img src="/brand/logo-sv.webp" alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" /><div className="min-w-0">
            <span className="font-serif font-bold text-lg tracking-tight block">
              Quản trị hệ thống
            </span>
            <span className="font-serif font-bold text-lg text-[#C5A059]">Sử Việt CMS</span></div>
          </Link>
        </div>

        <ScopeSelector/><nav aria-label="Menu quản trị" className="grid grid-cols-1 sm:grid-cols-2 lg:block gap-3 px-3">
          {ADMIN_GROUPS.map(group => (
            <section key={group.label} className="mb-1">
              <h2 className="px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#e6c58b]">{group.label}</h2>
              {group.links.map(({ href, label }) => {
            const Icon = NAV_ICONS[href as keyof typeof NAV_ICONS];
            const isActive = pathname === href || (href !== '/admin' && pathname.startsWith(href + '/'));

            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center min-h-9 py-1.5 px-3 rounded-md text-sm transition-colors',
                  isActive
                    ? 'bg-[#e6c58b] text-[#173b33] font-semibold border-l-2 border-[#fff8e7]'
                    : 'text-[#fff8e7] hover:bg-white/10 font-medium'
                )}
              >
                {Icon && <Icon size={17} aria-hidden="true" />} {label}
              </Link>
            );
              })}
            </section>
          ))}

          <div className="pt-2 mt-2 border-t border-[#c6a15b]/40">
            <Link
              href="/"
              className="flex items-center h-10 px-3 rounded-md text-sm text-[#e6c58b] hover:bg-white/10 transition-colors"
            >
              ← Về trang học sinh
            </Link>
          </div>
        </nav>
      </aside>

      {/* Main content */}
      <main className="a15-main flex-1 min-w-0 p-3 md:p-8 overflow-x-auto bg-paper">
        <div className="a15-top"><span>SỬ VIỆT / CMS</span><strong>{ADMIN_GROUPS.flatMap(group => group.links).find(link => link.href === pathname)?.label ?? "Quản trị hệ thống"}</strong><span className="a15-role">Quản trị viên</span></div><ScopedContent>{children}</ScopedContent>
      </main>
    </div></AdminScopeProvider>
  );
}
