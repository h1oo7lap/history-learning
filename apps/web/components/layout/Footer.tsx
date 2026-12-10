'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import styles from './Footer.module.css';

const groups = [
  { title: 'Khám phá lịch sử', links: [['Trang chủ', '/'], ['Hành trình lịch sử', '/campaigns'], ['Thư viện bài học', '/lessons'], ['Thư viện video', '/videos']] },
  { title: 'Học tập & trải nghiệm', links: [['Quiz', '/quiz'], ['Bộ sưu tập', '/collection'], ['Sử Quan AI', '/chat'], ['Tiến độ học tập', '/dashboard'], ['Tài khoản', '/profile']] },
];

export function Footer() {
  const pathname = usePathname();
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (pathname === href) { e.preventDefault(); scrollToTop(); }
  };
  return (
    <footer className={styles.footer}>
      <div className={styles.art} aria-hidden="true" />
      <div className={styles.overlay} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.grid}>
          <div>
            <p className={styles.eyebrow}>KHÁM PHÁ QUÁ KHỨ · KIẾN TẠO TƯƠNG LAI</p>
            <Link href="/" onClick={(e) => handleLinkClick(e, '/')} className={styles.brand}>
              <span className={styles.logo}><img src="/brand/logo-sv.webp" alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" /></span>
              <span>Sử Việt</span>
            </Link>
            <p className={styles.description}>Nền tảng học và ôn tập lịch sử Việt Nam dành cho học sinh từ lớp 4 đến lớp 12.</p>
            <p className={styles.motto}>Dòng chảy thời gian – Dòng chảy tri thức</p>
          </div>
          {groups.map(group => (
            <nav key={group.title} aria-label={group.title} className={styles.nav}>
              <h2>{group.title}</h2>
              {group.links.map(([label, href]) => (
                <Link key={href} href={href} onClick={(e) => handleLinkClick(e, href)} aria-current={pathname === href ? 'page' : undefined}>
                  {label}<ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className={styles.bottom}>
          <p>© {new Date().getFullYear()} Sử Việt. Bản quyền tư liệu thuộc về các tác giả và nguồn lưu trữ lịch sử.</p>
          <button type="button" onClick={scrollToTop} className={styles.top}>Lên đầu trang <ArrowUp size={16} aria-hidden="true" /></button>
        </div>
      </div>
    </footer>
  );
}
