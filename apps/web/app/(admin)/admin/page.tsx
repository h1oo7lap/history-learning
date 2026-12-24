import {
  BookOpen,
  Calendar,
  Clock,
  Compass,
  FolderKanban,
  HelpCircle,
  Layers,
  MapPin,
  PlayCircle,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import AdminStats from './AdminStats';

export const metadata: Metadata = {
 title: 'Quản trị viên',
};

export default function AdminIndexPage() {
 return (
    <div className="a15-dashboard">
      <section className="mb-6 rounded-2xl bg-[#173b33] p-6 md:p-8 text-[#fff8e7] border-b-4 border-[#c6a15b]">
      <p className="text-xs uppercase tracking-widest text-[#e6c58b] font-semibold mb-2">Trung tâm quản trị · Sử Việt</p>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>
        Bảng điều khiển quản trị
      </h1>
      <p style={{ color: '#fff8e7', marginBottom: 0 }}>
        Quản lý nội dung và người dùng của nền tảng Sử Việt.
      </p>
      </section>
      <AdminStats />
      <h2 className="font-serif text-xl font-bold mb-4">Quản lý nội dung</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {[
          { href: '/admin/users', Icon: Users, label: 'Người dùng' },
          { href: '/admin/topics', Icon: FolderKanban, label: 'Chủ đề' },
          { href: '/admin/periods', Icon: Clock, label: 'Giai đoạn' },
          { href: '/admin/characters', Icon: Sparkles, label: 'Nhân vật' },
          { href: '/admin/events', Icon: Calendar, label: 'Sự kiện' },
          { href: '/admin/lessons', Icon: BookOpen, label: 'Bài học' },
          { href: '/admin/quizzes', Icon: HelpCircle, label: 'Quiz' },
          { href: '/admin/videos', Icon: PlayCircle, label: 'Video lịch sử' },
          { href: '/admin/atlas', Icon: MapPin, label: 'Historical Atlas' },
          { href: '/admin/campaigns', Icon: Target, label: 'Hành trình' },
          { href: '/admin/cards', Icon: Compass, label: 'Thẻ lịch sử' },
          { href: '/admin/revisions', Icon: Layers, label: 'Phiên bản bài học / Quiz' },
        ].map(({ href, Icon, label }) => (
          <Link
            key={href}
            href={href}
            id={`admin-link-${label}`}
            className="group flex items-center gap-3.5 rounded-xl border border-[#e5dccb] bg-white p-4 no-underline shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-[#c6a15b] hover:shadow-md"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#173b33]/10 text-[#173b33] transition-colors group-hover:bg-[#173b33] group-hover:text-[#fff8e7]">
              <Icon size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 text-sm font-semibold text-[#2a2118] leading-snug">
              {label}
            </div>
          </Link>
        ))}
      </div>
    </div>
 );
}
