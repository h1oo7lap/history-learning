'use client';

import React, { useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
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
    <div className="container mx-auto max-w-6xl px-4 py-8 md:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-4 border-b border-line">
        <PageHeader
          title="Luyện đề"
          description="Các đề luyện thi tổng hợp luôn mở, giúp bạn tự kiểm tra kiến thức và làm lại không giới hạn."
        />

        {grades.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="exam-grade-filter" className="text-sm text-muted whitespace-nowrap">
              Khối lớp:
            </label>
            <select
              id="exam-grade-filter"
              value={effectiveGradeId}
              onChange={(e) => setSelectedGradeId(e.target.value)}
              className="h-9 rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-seal"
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
