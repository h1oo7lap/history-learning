'use client';

import React, { useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import { BannerParticles } from '../../../components/ui/BannerParticles';
import { GradeContextBanner } from '@/components/ui/GradeContextBanner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useExams } from '@/features/exams/hooks';
import { useGrades, useMe } from '@/features/auth/hooks';
import { ExamCard } from '@/features/exams/components/ExamCard';
import { QuizCardSkeleton } from '@/features/quizzes/components/QuizCardSkeleton';

export default function StudentExamsPage() {
  const [selectedGradeId, setSelectedGradeId] = useState<string>('');

  const { data: user } = useMe();
  const { data: grades = [] } = useGrades();

  const effectiveGradeId = selectedGradeId || user?.gradeId || 'ALL';

  const {
    data: exams,
    isLoading,
    isError,
    refetch,
  } = useExams({
    gradeId: effectiveGradeId,
  });

  return (
    <div className="ui14-page container mx-auto max-w-6xl px-4 py-8 md:py-10">
      <header className="ui14-hero ui14-quiz hl-hero mb-8 rounded-2xl bg-[#173b33] p-6 md:p-10 text-[#fff8e8]">
        <BannerParticles />
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#e7c47d]">Ôn tập tổng hợp</p>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl md:text-4xl font-bold">Luyện đề</h1>
            <p className="mt-3 text-[#f4ead4]">
              Các đề luyện thi tổng hợp luôn mở, giúp bạn tự kiểm tra kiến thức và làm lại không giới hạn.
            </p>
          </div>

          {grades.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="exam-grade-filter" className="text-sm text-[#f4ead4] whitespace-nowrap">
                Khối lớp:
              </label>
              <select
                id="exam-grade-filter"
                value={effectiveGradeId}
                onChange={(e) => setSelectedGradeId(e.target.value)}
                className="h-9 rounded-md border border-[#c6a15b]/50 bg-[#173b33] px-3 text-sm text-[#fff8e8] focus:outline-none focus:ring-2 focus:ring-[#e7c47d]"
              >
                <option value="ALL">Tất cả khối lớp</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      <GradeContextBanner
        itemLabel="đề luyện thi"
        userGradeId={user?.gradeId}
        userGradeName={grades.find((g) => g.id === user?.gradeId)?.name}
        activeGradeId={effectiveGradeId}
        activeGradeName={grades.find((g) => g.id === effectiveGradeId)?.name}
        onResetToUserGrade={() => setSelectedGradeId('')}
      />

      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <QuizCardSkeleton key={i} />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState
          title="Không thể tải danh sách đề luyện thi"
          description="Đã xảy ra lỗi khi kết nối tới máy chủ. Vui lòng thử lại sau ít phút."
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && exams?.length === 0 && (
        <EmptyState
          icon={FileCheck2}
          title="Chưa có đề luyện thi nào"
          description="Hiện tại chưa có đề luyện thi cho khối lớp đang chọn. Bạn có thể chuyển sang khối lớp khác hoặc học tiếp các bài học."
          action={{
            label: 'Xem tất cả khối lớp',
            onClick: () => setSelectedGradeId('ALL'),
          }}
        />
      )}

      {!isLoading && !isError && exams && exams.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {exams.map((exam) => (
            <ExamCard key={exam.id} exam={exam} />
          ))}
        </div>
      )}
    </div>
  );
}
