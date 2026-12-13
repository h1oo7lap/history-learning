'use client';

import type { CSSProperties, ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { AuthHeroContent } from './AuthHero';

export interface AuthShellProps {
  children: ReactNode;
  title?: string;
  description?: string;
  cardStyle?: CSSProperties;
  compact?: boolean;
}

export function AuthLogo({ center = false }: { center?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2.5 ${center ? 'justify-center mb-8' : 'mb-6'}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: center ? 'center' : undefined,
        gap: '0.625rem',
        marginBottom: center ? '2rem' : '1.5rem',
      }}
    >
      <img src="/brand/logo-sv.webp" alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
      <span
        className="font-serif font-bold text-2xl text-[#C5A059]"
        style={{
          fontFamily: 'var(--font-serif), Georgia, serif',
          fontWeight: 700,
          fontSize: '1.5rem',
          color: '#C5A059',
        }}
      >
        Sử Việt
      </span>
    </div>
  );
}

export function AuthShell({ children, title, description, cardStyle, compact = false }: AuthShellProps) {
  return (
    <div className={`auth-layout auth-heritage${compact ? ' auth-compact' : ''}`}>
      {/* Hero panel */}
      <div className="auth-hero">
        <div className="history-auth-drum" aria-hidden="true" />
        <div className="history-auth-glow" aria-hidden="true" />
        <AuthHeroContent />
      </div>

      {/* Form panel */}
      <div className="auth-form-panel">
        <div className="auth-form-card" style={cardStyle}>
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#285e50] hover:underline"><ArrowLeft size={16} /> Về trang chủ</Link>
          {title ? (
            <div style={{ marginBottom: '2rem' }}>
              <h1
                style={{
                  fontSize: '1.75rem',
                  fontWeight: 800,
                  marginBottom: '0.375rem',
                  color: 'var(--foreground)',
                }}
              >
                {title}
              </h1>
              {description ? (
                <p style={{ color: 'var(--muted)', fontSize: '0.9375rem' }}>
                  {description}
                </p>
              ) : null}
            </div>
          ) : null}
          {children}
        </div>
      </div>

      <style>{`
        .auth-heritage .auth-hero { background-color: #173b33; }
        .auth-heritage .auth-hero::before { background: linear-gradient(145deg, #102d27b3, #102d27e6); }
        .auth-heritage .auth-form-panel { min-width: 0; background: #f8f4eb; }
        .auth-heritage .auth-form-card { box-sizing: border-box; max-width: 510px; padding: clamp(1rem, 3vw, 2rem); background: #fffdf7; border: 1px solid #dfd2b8; border-radius: 20px; box-shadow: 0 12px 40px #493a2010; }
        .auth-heritage .input { min-width: 0; max-width: 100%; }
        .auth-heritage input:focus-visible, .auth-heritage button:focus-visible, .auth-heritage a:focus-visible { outline: 2px solid #327260; outline-offset: 3px; }
        @media (max-width: 480px) { .auth-heritage .auth-form-panel { padding: 12px; } .auth-heritage .auth-form-card { padding: 16px; } }
        .auth-heritage.auth-compact .auth-form-panel { padding-block: 12px; }
        @media (min-width: 1024px) and (max-height: 900px) {
          .auth-heritage.auth-compact .history-auth-content { padding-block: 16px; }
        }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
