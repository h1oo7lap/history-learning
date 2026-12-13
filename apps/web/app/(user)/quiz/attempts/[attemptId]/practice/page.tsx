'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  usePracticeWrongQuestions,
  useSubmitPracticeWrong,
} from '@/features/quizzes/hooks';
import type { PracticeWrongResultDto } from '@/features/quizzes/api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';

export default function PracticeWrongQuestionsPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = use(params);

  const { data, isLoading, isError, refetch } = usePracticeWrongQuestions(attemptId);
  const submitPracticeMutation = useSubmitPracticeWrong(attemptId);

  // Trạng thái phiên làm bài ôn tập
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string[]>>({});
  const [practiceResult, setPracticeResult] = useState<PracticeWrongResultDto | null>(null);

  // 1. Trạng thái đang tải
  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto py-10 px-4 space-y-6">
        <Skeleton className="h-6 w-36" />
        <Card className="border-line">
          <CardHeader className="space-y-3">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-24 w-full rounded-md" />
            <div className="space-y-2 pt-2">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 2. Trạng thái lỗi
  if (isError || !data) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <ErrorState
          title="Không thể tải câu hỏi ôn tập"
          description="Lượt làm bài không tồn tại, chưa nộp hoặc bạn không có quyền truy cập."
          retryHref={`/quiz/attempts/${attemptId}`}
          retryLabel="Quay lại kết quả bài quiz"
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { quizTitle, quizId, questions } = data;
  const total = questions.length;

  // 3. Nếu không có câu sai nào (học sinh đạt 100% điểm)
  if (total === 0) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <Card className="border-line shadow-card text-center p-6 space-y-4">
          <div className="inline-flex p-3 rounded-full bg-success/10 text-success mx-auto">
            <Award size={36} aria-hidden="true" />
          </div>
          <CardTitle className="font-serif text-2xl text-ink">
            Xuất sắc! Không có câu sai
          </CardTitle>
          <p className="text-muted text-sm md:text-base leading-relaxed">
            Em đã trả lời chính xác tất cả các câu hỏi trong bài quiz này ở lượt thi trước nên không cần phải làm lại câu sai nào.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Button asChild variant="primary" size="md">
              <Link href={`/quiz/attempts/${attemptId}`}>
                <ArrowLeft size={16} aria-hidden="true" className="mr-1.5" />
                <span>Xem lại kết quả bài quiz</span>
              </Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Chọn hoặc bỏ chọn đáp án
  const handleSelectAnswer = (questionId: string, answerId: string, type: string) => {
    setSelectedAnswers((prev) => {
      const current = prev[questionId] ?? [];
      if (type === 'MULTIPLE_CHOICE') {
        const next = current.includes(answerId)
          ? current.filter((id) => id !== answerId)
          : [...current, answerId];
        return { ...prev, [questionId]: next };
      }
      // SINGLE_CHOICE hoặc TRUE_FALSE: Chọn 1 đáp án duy nhất
      return { ...prev, [questionId]: [answerId] };
    });
  };

  // Nộp bài làm ôn tập lên server để chấm điểm
  const handleSubmitPractice = () => {
    const payloadAnswers = Object.entries(selectedAnswers)
      .filter(([, ids]) => ids.length > 0)
      .map(([questionId, answerIds]) => ({
        questionId,
        answerIds,
      }));

    if (payloadAnswers.length === 0) {
      toast.warning('Em hãy chọn đáp án cho ít nhất 1 câu hỏi trước khi chấm điểm nhé!');
      return;
    }

    submitPracticeMutation.mutate(
      { answers: payloadAnswers },
      {
        onSuccess: (result) => {
          setPracticeResult(result);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        onError: () => {
          toast.error('Đã xảy ra sự cố khi chấm điểm ôn tập. Vui lòng thử lại!');
        },
      },
    );
  };

  // Làm lại phiên ôn tập
  const handleRetryPractice = () => {
    setSelectedAnswers({});
    setPracticeResult(null);
    setCurrentIndex(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ─────────────────────────────────────────────────────────────
  // 4. Màn hình kết quả sau khi chấm điểm ôn tập
  // ─────────────────────────────────────────────────────────────
  if (practiceResult) {
    const isAllCorrect = practiceResult.correctAnswers === practiceResult.totalQuestions;

    return (
      <div className="max-w-3xl mx-auto py-8 md:py-10 px-4 space-y-6">
        {/* Nút quay lại */}
        <Link
          href={`/quiz/attempts/${attemptId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Về trang kết quả bài thi gốc</span>
        </Link>

        {/* Card tổng kết ôn tập */}
        <Card className="border-line shadow-card overflow-hidden">
          <CardHeader className="border-b border-line/60 pb-5 space-y-2 bg-paper/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded bg-bronze/10 text-bronze-ink border border-bronze/20">
                Ôn tập câu hỏi sai
              </span>
              <Badge variant={isAllCorrect ? 'success' : 'neutral'} className="text-xs px-2.5 py-0.5">
                {isAllCorrect ? 'Nắm vững 100%' : 'Đã cải thiện'}
              </Badge>
            </div>
            <CardTitle className="text-2xl font-serif text-ink">
              Kết quả ôn tập: {quizTitle}
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-5 md:pt-6 pb-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-md bg-paper border border-line gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-xs text-muted font-medium">Số câu sửa đúng</div>
                <div className="text-2xl md:text-3xl font-serif font-bold text-seal">
                  {practiceResult.correctAnswers} <span className="text-base font-normal text-muted">/ {practiceResult.totalQuestions} câu</span>
                </div>
              </div>
              <p className="text-sm text-ink max-w-md text-center sm:text-right leading-relaxed">
                {isAllCorrect
                  ? 'Tuyệt vời! Em đã sửa đúng toàn bộ các câu hỏi đã làm sai trước đó và nắm rất chắc kiến thức.'
                  : `Em đã sửa đúng ${practiceResult.correctAnswers}/${practiceResult.totalQuestions} câu. Hãy đọc kỹ phần giải thích chi tiết bên dưới để hiểu rõ hơn nhé!`}
              </p>
            </div>
          </CardContent>

          <CardFooter className="pt-5 md:pt-6 pb-5 md:pb-6 mt-0 border-t border-line/60 flex flex-wrap items-center justify-between gap-3 bg-paper/30">
            <Button asChild variant="ghost" size="md">
              <Link href={`/quiz/attempts/${attemptId}`}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Về kết quả bài quiz</span>
              </Link>
            </Button>

            <div className="flex items-center gap-3 flex-wrap">
              {!isAllCorrect && (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleRetryPractice}
                  className="gap-2"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Luyện tập lại lần nữa</span>
                </Button>
              )}
              <Button asChild variant="primary" size="md" className="gap-2">
                <Link href={`/quiz/${quizId}`}>
                  <span>Làm lại toàn bộ bài thi</span>
                </Link>
              </Button>
            </div>
          </CardFooter>
        </Card>

        {/* Danh sách từng câu hỏi và giải thích đáp án */}
        <div className="space-y-4 pt-2">
          <h2 className="font-serif text-lg font-bold text-ink flex items-center gap-2">
            <BookOpen size={18} className="text-seal" aria-hidden="true" />
            <span>Chi tiết câu hỏi và lời giải thích</span>
          </h2>

          {practiceResult.questions.map((q, idx) => {
            const isCorrect = q.isUserCorrect;

            return (
              <Card
                key={q.id}
                className={`border transition-colors ${
                  isCorrect ? 'border-success/40 bg-card' : 'border-danger/40 bg-card'
                }`}
              >
                <CardHeader className="pb-3 border-b border-line/60">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted">
                      Câu {idx + 1}
                    </span>
                    <Badge variant={isCorrect ? 'success' : 'danger'} className="text-xs px-2 py-0.5">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 size={13} className="mr-1" aria-hidden="true" />
                          Đã sửa đúng
                        </>
                      ) : (
                        <>
                          <XCircle size={13} className="mr-1" aria-hidden="true" />
                          Chưa chính xác
                        </>
                      )}
                    </Badge>
                  </div>
                  <div className="font-serif text-base md:text-lg text-ink font-semibold mt-1">
                    {q.content}
                  </div>
                </CardHeader>

                <CardContent className="pt-5 md:pt-6 pb-4 space-y-3">
                  <div className="space-y-2">
                    {q.answers.map((ans, aIdx) => {
                      const letter = String.fromCharCode(65 + aIdx);
                      const isChosen = q.selectedAnswerIds.includes(ans.id);
                      const isRightOption = ans.isCorrect;

                      let itemStyle = 'border-line bg-paper/50 text-ink';
                      if (isRightOption) {
                        itemStyle = 'border-success/60 bg-success/10 text-success font-medium';
                      } else if (isChosen && !isRightOption) {
                        itemStyle = 'border-danger/60 bg-danger/10 text-danger';
                      }

                      return (
                        <div
                          key={ans.id}
                          className={`flex items-start gap-3 p-3 rounded-md border text-sm transition-colors ${itemStyle}`}
                        >
                          <span className="font-mono font-bold shrink-0">{letter}.</span>
                          <span className="flex-1">{ans.content}</span>
                          {isRightOption && (
                            <span className="text-xs font-medium text-success shrink-0 flex items-center gap-1">
                              <Check size={14} aria-hidden="true" />
                              Đáp án đúng
                            </span>
                          )}
                          {isChosen && !isRightOption && (
                            <span className="text-xs font-medium text-danger shrink-0 flex items-center gap-1">
                              <XCircle size={14} aria-hidden="true" />
                              Đã chọn
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Lời giải thích đáp án */}
                  {q.explanation && (
                    <div className="mt-3 p-3 rounded-md bg-paper border border-line text-xs md:text-sm text-ink space-y-1">
                      <div className="font-semibold text-seal flex items-center gap-1.5">
                        <Sparkles size={14} aria-hidden="true" />
                        <span>Giải thích kiến thức:</span>
                      </div>
                      <p className="text-muted leading-relaxed pl-5">
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 5. Màn hình làm bài luyện tập câu sai
  // ─────────────────────────────────────────────────────────────
  const currentQ = questions[currentIndex];
  if (!currentQ) return null;

  const currentSelected = selectedAnswers[currentQ.id] ?? [];
  const answeredCount = Object.values(selectedAnswers).filter((ids) => ids.length > 0).length;

  return (
    <div className="max-w-3xl mx-auto py-8 md:py-10 px-4 space-y-6">
      {/* Nút quay lại */}
      <div className="flex items-center justify-between">
        <Link
          href={`/quiz/attempts/${attemptId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Về kết quả bài quiz</span>
        </Link>
        <span className="text-xs text-muted">
          Đã chọn: <strong className="text-ink">{answeredCount}/{total}</strong> câu
        </span>
      </div>

      {/* Thẻ câu hỏi luyện tập */}
      <Card className="border-line shadow-card overflow-hidden">
        <CardHeader className="border-b border-line/60 pb-4 space-y-2 bg-paper/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-bronze/10 text-bronze-ink border border-bronze/20">
              Luyện tập câu sai
            </span>
            <span className="text-xs font-mono font-medium text-muted">
              Câu {currentIndex + 1} / {total}
            </span>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Badge variant="neutral" className="text-[11px] px-2 py-0.5">
              {currentQ.type === 'MULTIPLE_CHOICE'
                ? 'Nhiều lựa chọn'
                : currentQ.type === 'TRUE_FALSE'
                  ? 'Đúng / Sai'
                  : 'Một lựa chọn'}
            </Badge>
          </div>

          <CardTitle className="text-lg md:text-xl font-serif text-ink leading-snug pt-1">
            {currentQ.content}
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-5 md:pt-6 pb-6 space-y-3">
          <div className="space-y-2.5">
            {currentQ.answers.map((ans, aIdx) => {
              const letter = String.fromCharCode(65 + aIdx);
              const isSelected = currentSelected.includes(ans.id);

              return (
                <button
                  key={ans.id}
                  type="button"
                  onClick={() => handleSelectAnswer(currentQ.id, ans.id, currentQ.type)}
                  className={`w-full text-left flex items-start gap-3 p-3.5 rounded-md border text-sm md:text-base transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal ${
                    isSelected
                      ? 'border-seal bg-seal/10 text-ink shadow-sm font-medium'
                      : 'border-line bg-card hover:bg-paper/80 text-ink'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono font-bold shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-seal text-paper'
                        : 'bg-muted/15 text-muted'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 pt-0.5 leading-relaxed">{ans.content}</span>
                </button>
              );
            })}
          </div>
        </CardContent>

        <CardFooter className="pt-5 md:pt-6 pb-5 md:pb-6 mt-0 border-t border-line/60 flex items-center justify-between gap-3 bg-paper/30">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="gap-1.5"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Câu trước</span>
          </Button>

          <div className="flex items-center gap-2">
            {currentIndex < total - 1 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentIndex((prev) => Math.min(total - 1, prev + 1))}
                className="gap-1.5"
              >
                <span>Câu tiếp</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            ) : null}

            <Button
              variant="primary"
              size="md"
              onClick={handleSubmitPractice}
              disabled={submitPracticeMutation.isPending}
              className="gap-2 font-medium"
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{submitPracticeMutation.isPending ? 'Đang chấm điểm...' : 'Chấm điểm ôn tập'}</span>
            </Button>
          </div>
        </CardFooter>
      </Card>

      {/* Palette điều hướng nhanh giữa các câu hỏi */}
      {total > 1 && (
        <div className="p-4 rounded-md border border-line bg-card space-y-2">
          <div className="text-xs text-muted font-medium">Danh sách câu hỏi ôn tập:</div>
          <div className="flex flex-wrap gap-2">
            {questions.map((q, idx) => {
              const isAnswered = (selectedAnswers[q.id]?.length ?? 0) > 0;
              const isCurrent = idx === currentIndex;

              let btnStyle = 'border-line text-muted bg-paper';
              if (isCurrent) {
                btnStyle = 'border-seal bg-seal text-paper font-bold';
              } else if (isAnswered) {
                btnStyle = 'border-bronze bg-bronze/10 text-bronze-ink font-semibold';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-8 h-8 rounded border text-xs font-mono transition-colors ${btnStyle}`}
                  title={`Câu ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
