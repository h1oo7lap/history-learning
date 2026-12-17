import { Calendar, Clock, Target } from 'lucide-react';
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
        {[
          { href: '/admin/users', icon: '', label: 'Người dùng' },
          { href: '/admin/topics', icon: '', label: 'Chủ đề' },
          { href: '/admin/periods', icon: <Clock size={18} aria-hidden="true" />, label: 'Giai đoạn' },
          { href: '/admin/characters', icon: '‍', label: 'Nhân vật' },
          { href: '/admin/events', icon: <Calendar size={18} aria-hidden="true" />, label: 'Sự kiện' },
          { href: '/admin/lessons', icon: '', label: 'Bài học' },
          { href: '/admin/quizzes', icon: '', label: 'Quiz' },
          { href: '/admin/videos', icon: '▶', label: 'Video lịch sử' },
          { href: '/admin/atlas', icon: '⌖', label: 'Historical Atlas' },
          { href: '/admin/campaigns', icon: <Target size={18} aria-hidden="true" />, label: 'Hành trình' },
          { href: '/admin/cards', icon: '', label: 'Thẻ lịch sử' },
          { href: '/admin/revisions', icon: '▤', label: 'Phiên bản bài học / Quiz' },
        ].map(({ href, icon, label }) => (
          <Link
            key={href}
            href={href}
            id={`admin-link-${label}`}
            className="card card-hover"
            style={{ padding: '1.5rem', textDecoration: 'none', display: 'block' }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{icon}</div>
            <div style={{ fontWeight: 600, color: 'var(--foreground)' }}>{label}</div>
          </Link>
        ))}
      </div>
    </div>
 );
}
