'use client';

import { CheckCircle2, Info } from 'lucide-react';

interface GradeContextBannerProps {
  itemLabel: string;
  userGradeId?: string | null;
  userGradeName?: string | null;
  activeGradeId: string;
  activeGradeName?: string | null;
  onResetToUserGrade?: () => void;
}

export function GradeContextBanner({
  itemLabel,
  userGradeId,
  userGradeName,
  activeGradeId,
  activeGradeName,
  onResetToUserGrade,
}: GradeContextBannerProps) {
  if (!userGradeId || !userGradeName) return null;

  const isViewingUserGrade = activeGradeId === userGradeId;

  if (isViewingUserGrade) {
    return (
      <div className="mb-6 p-4 rounded-md border border-seal/30 bg-seal/5 flex items-center justify-between flex-wrap gap-3">
        <div className="flex min-w-0 max-w-full items-center gap-2.5 text-sm text-ink">
          <CheckCircle2 size={18} className="text-seal shrink-0" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            Đang hiển thị {itemLabel} thuộc <strong>{userGradeName}</strong> (Khối lớp của bạn).
          </span>
        </div>
        <span className="text-xs text-muted">
          Bạn có thể chọn khối lớp khác ở mục Khối lớp phía trên để xem thêm.
        </span>
      </div>
    );
  }

  return (
    <div className="mb-6 p-4 rounded-md border border-bronze/40 bg-bronze/5 flex items-center justify-between flex-wrap gap-3">
      <div className="flex min-w-0 max-w-full items-center gap-2.5 text-sm text-ink">
        <Info size={18} className="text-bronze-ink shrink-0" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          Bạn đang xem {itemLabel} của{' '}
          <strong>{activeGradeId === 'ALL' ? 'Tất cả khối lớp' : activeGradeName || 'khối lớp khác'}</strong>. Khối lớp
          của bạn là <strong>{userGradeName}</strong>.
        </span>
      </div>
      {onResetToUserGrade && (
        <button
          type="button"
          onClick={onResetToUserGrade}
          className="text-xs font-semibold text-seal hover:underline whitespace-nowrap"
        >
          Quay về {userGradeName} →
        </button>
      )}
    </div>
  );
}
