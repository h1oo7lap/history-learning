'use client';

import { BannerParticles } from "../../../components/ui/BannerParticles";
import { GradeContextBanner } from '@/components/ui/GradeContextBanner';
import "@/components/ui/heritage-learning.css";
import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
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
    <div className="ui14-page container mx-auto max-w-6xl px-4 py-8 md:py-10">
      <header className="ui14-hero ui14-quiz hl-hero mb-8 rounded-2xl bg-[#173b33] p-6 md:p-10 text-[#fff8e8]">
        <BannerParticles />
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#e7c47d]">Thử thách kiến thức</p>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl md:text-4xl font-bold">Bộ câu hỏi lịch sử</h1>
            <p className="mt-3 text-[#f4ead4]">Luyện tập và kiểm tra kiến thức các bài học đã hoàn thành.</p>
          </div>
          {grades.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="quiz-grade-filter" className="text-sm text-[#f4ead4] whitespace-nowrap">
                Khối lớp:
              </label>
              <select
                id="quiz-grade-filter"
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
        itemLabel="bộ câu hỏi"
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
