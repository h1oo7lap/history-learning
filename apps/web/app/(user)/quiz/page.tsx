'use client';

import React, { useState } from 'react';
import { BookOpen, FileCheck2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useQuizzes } from '@/features/quizzes/hooks';
import { useGrades, useMe } from '@/features/auth/hooks';
import { QuizCard } from '@/features/quizzes/components/QuizCard';
import { QuizCardSkeleton } from '@/features/quizzes/components/QuizCardSkeleton';
import { cn } from '@/lib/cn';

type QuizTab = 'PRACTICE' | 'LESSON';

export default function StudentQuizzesPage() {
  const [activeTab, setActiveTab] = useState<QuizTab>('PRACTICE');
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
    type: activeTab,
    gradeId: effectiveGradeId,
  });

  const isPracticeTab = activeTab === 'PRACTICE';

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 md:py-10">
      <PageHeader
        title="Luyện đề & Kiểm tra"
        description={
          isPracticeTab
            ? 'Các đề luyện thi tổng hợp luôn mở, giúp bạn tự kiểm tra kiến thức và làm lại không giới hạn.'
            : 'Quiz gắn với từng bài học — mở khóa ngay sau khi bạn hoàn thành bài học tương ứng.'
        }
        className="mb-6"
      />

      {/* Thanh chuyển tab & bộ lọc khối lớp */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-line">
        <div
          role="tablist"
          aria-label="Phân loại bài kiểm tra"
          className="inline-flex items-center gap-1 p-1 rounded-md bg-paper border border-line self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isPracticeTab}
            onClick={() => setActiveTab('PRACTICE')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-sm font-medium transition-colors',
              isPracticeTab
                ? 'bg-seal text-paper shadow-sm'
                : 'text-muted hover:text-ink',
            )}
          >
            <FileCheck2 size={15} aria-hidden="true" />
            <span>Luyện đề</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isPracticeTab}
            onClick={() => setActiveTab('LESSON')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-sm font-medium transition-colors',
              !isPracticeTab
                ? 'bg-seal text-paper shadow-sm'
                : 'text-muted hover:text-ink',
            )}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Quiz bài học</span>
          </button>
        </div>

        {/* Bộ lọc khối lớp */}
        {grades.length > 0 && (
          <div className="flex items-center gap-2">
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

      {/* Trạng thái 1: Đang tải dữ liệu */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <QuizCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Trạng thái 2: Lỗi tải dữ liệu */}
      {isError && !isLoading && (
        <ErrorState
          title="Không thể tải danh sách đề thi"
          description="Đã xảy ra lỗi khi kết nối tới máy chủ. Vui lòng thử lại sau ít phút."
          onRetry={() => refetch()}
        />
      )}

      {/* Trạng thái 3: Danh sách rỗng */}
      {!isLoading && !isError && quizzes?.length === 0 && (
        <EmptyState
          icon={isPracticeTab ? FileCheck2 : BookOpen}
          title={isPracticeTab ? 'Chưa có đề luyện thi nào' : 'Chưa có quiz bài học nào'}
          description={
            isPracticeTab
              ? 'Hiện tại chưa có đề luyện thi độc lập cho khối lớp đang chọn. Bạn có thể chuyển sang khối lớp khác hoặc xem mục Quiz bài học.'
              : 'Hiện tại chưa có bài quiz gắn bài học nào cho khối lớp đang chọn. Hãy hoàn thành các bài học để mở khóa!'
          }
          action={{
            label: 'Khám phá bài học',
            href: '/lessons',
          }}
        />
      )}

      {/* Trạng thái 4: Hiển thị danh sách thẻ */}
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
