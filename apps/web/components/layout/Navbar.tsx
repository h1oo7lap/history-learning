'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { History, User, Settings, LogOut, ChevronDown, Award, Menu, X, LayoutDashboard, Bookmark, Trophy } from 'lucide-react';
import { useMe, useLogout } from '@/features/auth/hooks';
import { Button, buttonStyles } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LevelProgress } from '@/components/gamification/LevelProgress';
import { cn } from '@/lib/cn';

export interface NavItem {
  href: string;
  label: string;
  /** Chỉ hiển thị khi đã đăng nhập (true) hoặc cho tất cả (undefined/false) */
  authRequired?: boolean;
}

/**
 * Danh sách mục điều hướng trên thanh Navbar.
 * QUY TẮC: Chỉ trỏ tới các trang ĐÃ TỒN TẠI trong apps/web/app.
 * Khi các tính năng sau được xây dựng xong trong lộ trình, hãy mở thêm:
 * - { href: '/missions', label: 'Nhiệm vụ', authRequired: true }
 * - { href: '/collection', label: 'Bộ sưu tập', authRequired: true }
 * - { href: '/ai', label: 'Hỏi đáp AI', authRequired: true }
 */
export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Trang chủ' },
  { href: '/campaigns', label: 'Hành trình', authRequired: true },
  { href: '/lessons', label: 'Bài học' },
  { href: '/videos', label: 'Video', authRequired: true },
  { href: '/collection', label: 'Bộ sưu tập', authRequired: true },
  { href: '/exams', label: 'Luyện đề', authRequired: true },
  { href: '/quiz', label: 'Quiz bài học', authRequired: true },
  { href: '/chat', label: 'Hỏi đáp', authRequired: true },
];

export function Navbar() {
  const pathname = usePathname();
  const { data: user, isLoading } = useMe();
  const logout = useLogout();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi nhấp chuột ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Đóng mobile menu khi chuyển trang
  useEffect(() => {
    setMobileOpen(false);
    setDropdownOpen(false);
  }, [pathname]);

  // Đóng mobile menu khi chuyển sang desktop
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');

    const handleBreakpointChange = () => {
      if (desktop.matches) {
        setMobileOpen(false);
      }
    };

    handleBreakpointChange();

    desktop.addEventListener('change', handleBreakpointChange);

    return () => {
      desktop.removeEventListener('change', handleBreakpointChange);
    };
  }, []);

  // Khóa cuộn nền khi menu mobile mở
  useEffect(() => {
    if (mobileOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileOpen]);

  // Đóng menu khi nhấn Escape và trả focus về nút mở
  const closeMobileMenu = useCallback(() => {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dropdownOpen) setDropdownOpen(false);
        if (mobileOpen) closeMobileMenu();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dropdownOpen, mobileOpen, closeMobileMenu]);

  // Focus trap trong drawer mobile
  useEffect(() => {
    if (!mobileOpen || !drawerRef.current) return;

    const drawer = drawerRef.current;
    const focusableElements = drawer.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    firstElement?.focus();

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement?.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement?.focus();
          e.preventDefault();
        }
      }
    };

    drawer.addEventListener('keydown', handleTab);
    return () => drawer.removeEventListener('keydown', handleTab);
  }, [mobileOpen]);

  // Lọc link phù hợp trạng thái đăng nhập
  const visibleLinks = NAV_ITEMS.filter((item) => (item.authRequired ? !!user : true));

  const initials = user?.fullName
    ? user.fullName
      .trim()
      .split(' ')
      .slice(-2)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
    : 'U';

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (pathname === href) {
      e.preventDefault();
      setDropdownOpen(false);
      setMobileOpen(false);
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-16 w-full bg-gradient-to-r from-[#102c26] via-[#21483d] to-[#142f29] border-b-2 border-[#c6a15b] shadow-md text-[#fff9e9]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg viewBox="0 0 200 200" className="absolute -top-24 right-[8%] h-64 w-64 text-[#e9c57b] opacity-[0.16] motion-safe:animate-[spin_90s_linear_infinite]" fill="none" stroke="currentColor">
            {[98, 91, 75, 68, 45, 39].map((r) => <circle key={r} cx="100" cy="100" r={r} />)}
            {Array.from({ length: 16 }, (_, i) => <path key={i} d="M100 100 L94 65 L100 45 L106 65 Z M94 22 L100 12 L106 22 L100 28 Z" transform={`rotate(${i * 22.5} 100 100)`} fill="currentColor" />)}
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#fff0bd] to-transparent motion-safe:animate-pulse" />
        </div>
        <div className="relative max-w-screen-2xl mx-auto h-full min-w-0 px-3 sm:px-4 xl:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* ─── Logo ─── */}
          <Link
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            id="nav-logo"
            className="flex items-center gap-2.5 text-[#fff9e9] hover:text-[#f2d08d] transition-colors shrink-0 select-none group"
          >
            <div className="w-8 h-8 rounded-md bg-seal text-[#f5d694] border border-[#c6a15b] flex items-center justify-center shadow-card group-hover:bg-seal-dark transition-colors">
              <History size={18} aria-hidden="true" />
            </div>
            <span className="font-serif font-bold text-lg tracking-tight text-[#fff9e9]">
              Học Lịch Sử
            </span>
          </Link>

          {/* ─── Desktop Navigation Links ─── */}
          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-0 xl:gap-1 h-full min-w-0">
            {visibleLinks.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href + '/'));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleLinkClick(e, item.href)}
                  id={`nav-link-${item.href.replace('/', '') || 'home'}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'h-full flex items-center px-2 xl:px-3.5 text-sm xl:text-[15px] whitespace-nowrap font-sans border-b-2 transition-colors',
                    isActive
                      ? 'border-[#e6c58b] text-[#f2d08d] bg-white/10 font-semibold'
                      : 'border-transparent text-[#fff9e9] hover:text-[#f2d08d] hover:border-[#c6a15b] hover:bg-white/5 font-medium'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* ─── Right Actions ─── */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {isLoading ? (
              <div className="w-8 h-8 rounded-full bg-line/60 animate-pulse" />
            ) : user ? (
              <>
                {/* Level & EXP Badge */}
                <div className="hidden 2xl:flex shrink-0">
                  {user.level ? (
                    <Badge
                      variant="warning"
                      id="nav-level-exp-badge"
                      className="items-center gap-1.5 font-medium px-2.5 py-1 text-xs"
                    >
                      <Award
                        size={13}
                        className="text-bronze-ink shrink-0"
                        aria-hidden="true"
                      />

                      <span className="font-semibold text-ink">
                        Cấp {user.level.currentLevel.displayOrder}:{" "}
                        {user.level.currentLevel.name}
                      </span>

                      <span className="text-line-heavy">·</span>

                      <span className="text-bronze-ink font-semibold">
                        {user.level.totalExp.toLocaleString('vi-VN')} EXP
                      </span>
                    </Badge>
                  ) : typeof user.totalExp === 'number' ? (
                    <Badge
                      variant="warning"
                      id="nav-level-exp-badge"
                      className="items-center gap-1.5 font-medium px-2.5 py-1 text-xs"
                    >
                      <Award
                        size={13}
                        className="text-bronze-ink shrink-0"
                        aria-hidden="true"
                      />

                      <span className="text-bronze-ink font-semibold">
                        {user.totalExp.toLocaleString('vi-VN')} EXP
                      </span>
                    </Badge>
                  ) : null}
                </div>

                {/* User Dropdown */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    id="nav-user-menu-btn"
                    type="button"
                    onClick={() => setDropdownOpen((v) => !v)}
                    aria-expanded={dropdownOpen}
                    aria-haspopup="menu"
                    className="flex items-center gap-2 p-1 rounded-md hover:bg-white/10 border border-transparent hover:border-[#c6a15b] transition-colors cursor-pointer"
                  >
                    {user.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatar}
                        alt={user.fullName}
                        className="w-8 h-8 rounded-full object-cover border border-[#c6a15b]"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#21483d] border border-[#c6a15b] text-[#f2d08d] font-semibold text-xs flex items-center justify-center">
                        {initials}
                      </div>
                    )}
                    <span className="hidden sm:inline-block lg:hidden 2xl:inline-block text-sm font-medium text-[#fff9e9] max-w-[120px] truncate">
                      {user.fullName}
                    </span>
                    <ChevronDown
                      size={14}
                      className={cn(
                        'text-[#e6c58b] transition-transform duration-150',
                        dropdownOpen && 'rotate-180'
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Dropdown Menu */}
                  {dropdownOpen && (
                    <div
                      role="menu"
                      aria-orientation="vertical"
                      className="absolute right-0 top-full mt-1.5 w-64 max-w-[calc(100vw-5rem)] rounded-md border border-line bg-card shadow-pop py-1 z-50 text-sm font-sans"
                    >
                      <div className="px-3 py-2 border-b border-line/60 space-y-2">
                        <div>
                          <div className="font-semibold text-ink truncate">{user.fullName}</div>
                          <div className="text-xs text-muted truncate">{user.email}</div>
                          {user.grade && (
                            <div className="text-xs text-seal font-medium mt-0.5">
                              {user.grade.name}
                            </div>
                          )}
                        </div>

                        {user.level ? (
                          <LevelProgress level={user.level} variant="compact" />
                        ) : null}
                      </div>

                      <Link
                        id="nav-profile-link"
                        href="/profile"
                        onClick={(e) => handleLinkClick(e, '/profile')}
                        role="menuitem"
                        className="flex items-center gap-2 px-3 py-2 text-ink-soft hover:bg-paper hover:text-ink transition-colors"
                      >
                        <User size={15} aria-hidden="true" />
                        <span>Hồ sơ cá nhân</span>
                      </Link>

                      <Link
                        id="nav-dashboard-link"
                        href="/dashboard"
                        onClick={(e) => handleLinkClick(e, '/dashboard')}
                        role="menuitem"
                        className="flex items-center gap-2 px-3 py-2 text-ink-soft hover:bg-paper hover:text-ink transition-colors"
                      >
                        <LayoutDashboard size={15} aria-hidden="true" />
                        <span>Bảng điều khiển</span>
                      </Link>

                      <Link
                        id="nav-leaderboard-link"
                        href="/leaderboard"
                        onClick={(e) => handleLinkClick(e, '/leaderboard')}
                        role="menuitem"
                        className="flex items-center gap-2 px-3 py-2 text-ink-soft hover:bg-paper hover:text-ink transition-colors"
                      >
                        <Trophy size={15} aria-hidden="true" />
                        <span>Bảng xếp hạng</span>
                      </Link>

                      <Link
                        id="nav-collection-link"
                        href="/collection"
                        onClick={(e) => handleLinkClick(e, '/collection')}
                        role="menuitem"
                        className="flex items-center gap-2 px-3 py-2 text-ink-soft hover:bg-paper hover:text-ink transition-colors"
                      >
                        <Bookmark size={15} aria-hidden="true" />
                        <span>Bộ sưu tập</span>
                      </Link>

                      {user.role === 'ADMIN' && (
                        <Link
                          id="nav-admin-link"
                          href="/admin"
                          onClick={(e) => handleLinkClick(e, '/admin')}
                          role="menuitem"
                          className="flex items-center gap-2 px-3 py-2 text-ink-soft hover:bg-paper hover:text-ink transition-colors border-t border-line/40"
                        >
                          <Settings size={15} aria-hidden="true" />
                          <span>Khu vực Quản trị</span>
                        </Link>
                      )}

                      <div className="border-t border-line/60 my-1" />

                      <button
                        id="nav-logout-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setDropdownOpen(false);
                          logout.mutate();
                        }}
                        className="w-full text-left flex items-center gap-2 px-3 py-2 text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                      >
                        <LogOut size={15} aria-hidden="true" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Mobile Menu Toggle */}
                <button
                  ref={menuButtonRef}
                  id="nav-mobile-menu-btn"
                  type="button"
                  onClick={() => setMobileOpen((v) => !v)}
                  aria-expanded={mobileOpen}
                  aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
                  className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-md text-[#fff9e9] hover:bg-white/10 border border-transparent hover:border-[#c6a15b] transition-colors cursor-pointer"
                >
                  {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
                </button>
              </>
            ) : (
              <>
                <div className="hidden sm:flex items-center gap-2">
                  <Link
                    href="/login"
                    id="nav-login-btn"
                    className="rounded-md px-3 py-2 text-sm font-medium text-[#fff9e9] hover:bg-white/10"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    id="nav-register-btn"
                    className={buttonStyles({ variant: 'primary', size: 'sm' })}
                  >
                    Bắt đầu học
                  </Link>
                </div>

                {/* Mobile Menu Toggle for guests */}
                <button
                  ref={menuButtonRef}
                  id="nav-mobile-menu-btn"
                  type="button"
                  onClick={() => setMobileOpen((v) => !v)}
                  aria-expanded={mobileOpen}
                  aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
                  className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-md text-[#fff9e9] hover:bg-white/10 border border-transparent hover:border-[#c6a15b] transition-colors cursor-pointer"
                >
                  {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ─── Mobile Drawer ─── */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng di động"
          className="fixed inset-0 z-50 lg:hidden bg-ink/40 flex justify-end"
          onClick={closeMobileMenu}
        >
          <div
            ref={drawerRef}
            className="w-full max-w-xs h-full min-w-0 overflow-y-auto bg-paper border-l border-line p-4 sm:p-6 flex flex-col justify-between shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              {/* Header drawer */}
              <div className="flex items-center justify-between pb-4 border-b border-line mb-4">
                <span className="font-serif font-bold text-lg text-ink">Học Lịch Sử</span>
                <button
                  type="button"
                  onClick={closeMobileMenu}
                  aria-label="Đóng menu"
                  className="w-11 h-11 rounded-md flex items-center justify-center text-ink hover:bg-card border border-transparent hover:border-line transition-colors cursor-pointer"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              {/* Links */}
              <nav aria-label="Điều hướng di động" className="space-y-1">
                {visibleLinks.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== '/' && pathname.startsWith(item.href + '/'));

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={(e) => {
                        handleLinkClick(e, item.href);
                        closeMobileMenu();
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex items-center h-11 px-3 rounded-md text-[15px] font-sans transition-colors',
                        isActive
                          ? 'bg-seal/10 text-seal font-semibold'
                          : 'text-ink-soft hover:bg-card hover:text-ink font-medium'
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Bottom auth actions in drawer */}
            <div className="pt-4 border-t border-line space-y-3">
              {!user ? (
                <>
                  <Link
                    href="/login"
                    className={cn(buttonStyles({ variant: 'secondary', size: 'md' }), 'w-full')}
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    className={cn(buttonStyles({ variant: 'primary', size: 'md' }), 'w-full')}
                  >
                    Bắt đầu học
                  </Link>
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="font-semibold text-ink truncate">{user.fullName}</div>
                    <div className="text-xs text-muted truncate">{user.email}</div>
                    {user.grade && (
                      <div className="text-xs text-seal font-medium mt-0.5">
                        {user.grade.name}
                      </div>
                    )}
                  </div>

                  {user.level ? (
                    <LevelProgress level={user.level} variant="compact" />
                  ) : null}

                  <div className="space-y-0.5 pt-2 border-t border-line/60">
                    <Link
                      href="/dashboard"
                      onClick={() => closeMobileMenu()}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm text-ink-soft hover:bg-card hover:text-ink font-medium transition-colors"
                    >
                      <LayoutDashboard size={15} aria-hidden="true" />
                      <span>Bảng điều khiển</span>
                    </Link>
                    <Link
                      href="/leaderboard"
                      onClick={() => closeMobileMenu()}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm text-ink-soft hover:bg-card hover:text-ink font-medium transition-colors"
                    >
                      <Trophy size={15} aria-hidden="true" />
                      <span>Bảng xếp hạng</span>
                    </Link>
                    <Link
                      href="/collection"
                      onClick={() => closeMobileMenu()}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm text-ink-soft hover:bg-card hover:text-ink font-medium transition-colors"
                    >
                      <Bookmark size={15} aria-hidden="true" />
                      <span>Bộ sưu tập</span>
                    </Link>
                    <Link
                      href="/profile"
                      onClick={() => closeMobileMenu()}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm text-ink-soft hover:bg-card hover:text-ink font-medium transition-colors"
                    >
                      <User size={15} aria-hidden="true" />
                      <span>Hồ sơ cá nhân</span>
                    </Link>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-danger hover:bg-danger/10"
                    onClick={() => {
                      closeMobileMenu();
                      logout.mutate();
                    }}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
