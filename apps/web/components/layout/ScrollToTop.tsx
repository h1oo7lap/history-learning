'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { usePathname } from 'next/navigation';

export function ScrollToTop() {
  const pathname = usePathname();
  const prevPathname = useRef(pathname);

  useEffect(() => {
    if (prevPathname.current !== pathname) {
      prevPathname.current = pathname;

      // Không can thiệp nếu URL chuyển đến một thẻ neo hash cụ thể
      if (typeof window !== 'undefined' && !window.location.hash) {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: 'instant',
        });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;

        const mains = document.querySelectorAll('main');
        mains.forEach((m) => {
          m.scrollTop = 0;
          m.scrollLeft = 0;
        });

        const frameId = requestAnimationFrame(() => {
          window.scrollTo({
            top: 0,
            left: 0,
            behavior: 'instant',
          });
        });

        return () => cancelAnimationFrame(frameId);
      }
    }
  }, [pathname]);

  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > 300);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname]);

  // Trang chủ đã có nút HistoryMotion riêng.
  if (pathname === '/' || !visible) return null;

  return (
    <button
      type="button"
      className="living-top transition-colors hover:!bg-[#245348] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c6a15b]"
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      onClick={() => window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })}
    >
      <ArrowUp size={22} aria-hidden="true" />
    </button>
  );
}
