'use client';

import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useQuizzes } from '@/features/quizzes/hooks';
import { useGrades, useMe } from '@/features/auth/hooks';
import { QuizCard } from '@/features/quizzes/components/QuizCard';
import { QuizCardSkeleton } from '@/features/quizzes/components/QuizCardSkeleton';

export default function StudentQuizzesPage() {
  const [selectedGradeId, setSelectedGradeId] = useState<string>('');

  const { data: user } = useMe();
  const { data: grades = [] } = useGrades();

  // Mặc định dùng khối lớp của học sinh nếu chưa chọn bộ lọc
  const effectiveGradeId = selectedGradeId || user?.gradeId || 'ALL';

  const {
    data: quizzes,
    isLoading,
    isError,
    refetch,
  } = useQuizzes({
    type: 'LESSON',
    gradeId: effectiveGradeId,
  });

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 md:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-4 border-b border-line">
        <PageHeader
          title="Quiz bài học"
          description="Quiz gắn với từng bài học — mở khóa ngay sau khi bạn hoàn thành bài học tương ứng."
        />

        {grades.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="quiz-grade-filter" className="text-sm text-muted whitespace-nowrap">
              Khối lớp:
            </label>
            <select
              id="quiz-grade-filter"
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
          title="Không thể tải danh sách bài quiz"
          description="Đã xảy ra lỗi khi kết nối tới máy chủ. Vui lòng thử lại sau ít phút."
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && quizzes?.length === 0 && (
        <EmptyState
          icon={BookOpen}
          title="Chưa có quiz bài học nào"
          description="Hiện tại chưa có bài quiz gắn bài học nào cho khối lớp đang chọn. Hãy hoàn thành các bài học để mở khóa!"
          action={{
            label: 'Xem tất cả khối lớp',
            onClick: () => setSelectedGradeId('ALL'),
          }}
        />
      )}

      {!isLoading && !isError && quizzes && quizzes.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {quizzes.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} />
          ))}
        </div>
      )}
    </div>
  );
}
