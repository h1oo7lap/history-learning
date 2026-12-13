'use client';

import React, { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, RotateCcw, Award, CheckCircle2, XCircle } from 'lucide-react';
import {
  useExamAttemptReview,
  useExamAiFeedback,
  getExamReward,
} from '@/features/exams/hooks';
import { RewardSummary } from '@/components/gamification/RewardSummary';
import { ReviewQuestionItem } from '@/features/quizzes/components/ReviewQuestionItem';
import { QuizAiFeedbackCard } from '@/features/quizzes/components/QuizAiFeedbackCard';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';

export default function ExamAttemptReviewPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = use(params);
  const reward = getExamReward(attemptId);
  const { data: reviewData, isLoading, isError, refetch } = useExamAttemptReview(attemptId);
  const aiFeedbackMutation = useExamAiFeedback(attemptId);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-10 px-4 space-y-6">
        <Skeleton className="h-6 w-36" />
        <Card className="border-line">
          <CardHeader className="space-y-3">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Skeleton className="h-20 rounded-md" />
              <Skeleton className="h-20 rounded-md" />
              <Skeleton className="h-20 rounded-md" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError || !reviewData) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <ErrorState
          title="Không thể xem kết quả đề thi"
          description="Lượt làm bài không tồn tại, chưa được nộp hoặc bạn không có quyền truy cập."
          retryHref="/exams"
          retryLabel="Về danh sách đề luyện thi"
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { attempt, exam, questions } = reviewData;
  const percentage =
    attempt.totalScore > 0 ? Math.round((attempt.score / attempt.totalScore) * 100) : 0;
  const wrongCount = Math.max(0, attempt.totalQuestions - attempt.correctAnswers);
  const hasWrongQuestions = wrongCount > 0;

  return (
    <div className="max-w-4xl mx-auto py-8 md:py-10 px-4 space-y-8">
      <Link
        href="/exams"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Về danh sách đề luyện thi</span>
      </Link>

      <Card className="border-line shadow-card overflow-hidden">
        <CardHeader className="border-b border-line/60 pb-5 space-y-3 bg-paper/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {exam.grade && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded bg-muted/10 text-ink">
                  🎓 {exam.grade.name}
                </span>
              )}
              <span className="text-xs font-medium text-seal bg-seal/10 px-2.5 py-1 rounded border border-seal/20">
                Đề luyện thi
              </span>
            </div>

            <Badge variant={attempt.passed ? 'success' : 'danger'} className="text-sm px-3 py-1 gap-1.5">
              {attempt.passed ? (
                <>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Đạt yêu cầu</span>
                </>
              ) : (
                <>
                  <XCircle size={15} aria-hidden="true" />
                  <span>Chưa đạt yêu cầu</span>
                </>
              )}
            </Badge>
          </div>

          <CardTitle className="text-2xl md:text-3xl font-serif text-ink">
            Kết quả: {exam.title}
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-5 md:pt-6 pb-6 space-y-6">
          {reward && (
            <RewardSummary
              type="quiz"
              expGained={reward.expGained}
              totalExp={reward.totalExp}
              leveledUp={reward.leveledUp}
              currentLevel={reward.currentLevel}
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="p-4 rounded-md border border-line bg-paper">
              <div className="text-xs text-muted font-medium mb-1">Điểm số đạt được</div>
              <div className="font-serif text-2xl md:text-3xl font-bold text-ink">
                {attempt.score} <span className="text-sm font-normal text-muted">/ {attempt.totalScore}</span>
              </div>
            </div>

            <div className="p-4 rounded-md border border-line bg-paper">
              <div className="text-xs text-muted font-medium mb-1">Tỷ lệ chính xác</div>
              <div className={`font-serif text-2xl md:text-3xl font-bold ${attempt.passed ? 'text-success' : 'text-seal'}`}>
                {percentage}%
              </div>
            </div>

            <div className="p-4 rounded-md border border-line bg-paper">
              <div className="text-xs text-muted font-medium mb-1">Số câu trả lời đúng</div>
              <div className="font-serif text-2xl md:text-3xl font-bold text-success">
                {attempt.correctAnswers} <span className="text-sm font-normal text-muted">/ {attempt.totalQuestions}</span>
              </div>
            </div>
          </div>
        </CardContent>

        <CardFooter className="pt-5 md:pt-6 pb-5 md:pb-6 mt-0 border-t border-line/60 flex flex-wrap items-center justify-between gap-3 bg-paper/30">
          <Button asChild variant="ghost" size="md">
            <Link href="/exams">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Về danh sách</span>
            </Link>
          </Button>

          <div className="flex items-center gap-3 flex-wrap">
            {hasWrongQuestions && (
              <Button asChild variant="secondary" size="md" className="gap-2 border-seal/30 text-seal hover:bg-seal/10">
                <Link href={`/exams/attempts/${attempt.id}/practice`}>
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Luyện tập câu sai ({wrongCount})</span>
                </Link>
              </Button>
            )}

            <Button asChild variant="primary" size="md" className="gap-2">
              <Link href={`/exams/${exam.id}`}>
                <RotateCcw size={16} aria-hidden="true" />
                <span>Làm lại đề thi này</span>
              </Link>
            </Button>
          </div>
        </CardFooter>
      </Card>

      <QuizAiFeedbackCard
        attemptId={attempt.id}
        aiFeedback={attempt.aiFeedback}
        isPerfectScore={attempt.totalScore > 0 && attempt.score === attempt.totalScore}
        customMutation={aiFeedbackMutation}
        perfectScoreMessage="Xuất sắc! Em đã trả lời chính xác toàn bộ các câu hỏi trong đề luyện thi này và nắm rất vững kiến thức!"
      />

      <section aria-label="Chi tiết từng câu hỏi" className="space-y-5">
        <h2 className="font-serif text-xl font-bold text-ink tracking-tight flex items-center gap-2">
          <Award size={20} className="text-seal" aria-hidden="true" />
          <span>Chi tiết câu trả lời và giải thích</span>
        </h2>

        <div className="space-y-4">
          {questions.map((question, index) => (
            <ReviewQuestionItem
              key={question.id}
              question={question}
              index={index}
            />
          ))}
        </div>
      </section>

      <div className="flex items-center justify-between pt-6 border-t border-line flex-wrap gap-3">
        <Button asChild variant="secondary" size="md">
          <Link href="/exams">Về danh sách đề luyện thi</Link>
        </Button>

        <div className="flex items-center gap-3 flex-wrap">
          {hasWrongQuestions && (
            <Button asChild variant="secondary" size="md" className="gap-2 border-seal/30 text-seal hover:bg-seal/10">
              <Link href={`/exams/attempts/${attempt.id}/practice`}>
                <RotateCcw size={16} aria-hidden="true" />
                <span>Luyện tập câu sai ({wrongCount})</span>
              </Link>
            </Button>
          )}

          <Button asChild variant="primary" size="md" className="gap-2">
            <Link href={`/exams/${exam.id}`}>
              <RotateCcw size={16} aria-hidden="true" />
              <span>Làm lại đề thi</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
