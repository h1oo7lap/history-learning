'use client';

import React from 'react';
import Link from 'next/link';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  BookOpen,
  ArrowRight,
  RotateCcw,
  Award,
  Clock,
  Loader2,
} from 'lucide-react';
import type { QuizAttemptAiFeedbackDto } from '../api';
import { useQuizAiFeedback } from '../hooks';
import { ApiClientError } from '@/lib/api-client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';

export interface QuizAiFeedbackMutation {
  mutate: () => void;
  isPending: boolean;
  error: Error | null;
  reset: () => void;
}

export interface QuizAiFeedbackCardProps {
  attemptId: string;
  aiFeedback?: QuizAttemptAiFeedbackDto | null;
  isPerfectScore?: boolean;
  customMutation?: QuizAiFeedbackMutation;
  perfectScoreMessage?: string;
}

export function QuizAiFeedbackCard({
  attemptId,
  aiFeedback,
  isPerfectScore = false,
  customMutation,
  perfectScoreMessage,
}: QuizAiFeedbackCardProps) {
  const defaultMutation = useQuizAiFeedback(attemptId);
  const { mutate: getAiFeedback, isPending, error, reset } = customMutation ?? defaultMutation;

  // 1. Trường hợp 100% điểm: Lời chúc cố định, không gọi API, không có nút gọi AI
  if (isPerfectScore) {
    return (
      <Card className="border-line shadow-card overflow-hidden bg-card">
        <CardHeader className="pb-3 border-b border-line/60 bg-paper/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-seal" aria-hidden="true" />
              <CardTitle className="font-serif text-lg font-bold text-ink">
                Đánh giá kết quả bài thi
              </CardTitle>
            </div>
            <Badge variant="success" className="text-xs px-2.5 py-0.5">
              Xuất sắc 100%
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-5 md:pt-6 pb-5 space-y-2">
          <div className="flex items-start gap-3 p-3.5 rounded-md bg-paper border border-line">
            <CheckCircle2 size={18} className="text-success shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm md:text-base text-ink leading-relaxed">
              {perfectScoreMessage ??
                'Xuất sắc! Em đã trả lời chính xác toàn bộ các câu hỏi trong bài quiz và nắm rất vững kiến thức. Hãy tiếp tục phát huy ở các bài học và bài kiểm tra tiếp theo nhé!'}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 2. Trạng thái đang phân tích: Nút disabled + Skeleton
  if (isPending) {
    return (
      <Card className="border-line shadow-card overflow-hidden bg-card">
        <CardHeader className="pb-3 border-b border-line/60 bg-paper/60">
          <div className="flex items-center gap-2">
            <Loader2 size={18} className="text-seal animate-spin" aria-hidden="true" />
            <CardTitle className="font-serif text-lg font-bold text-ink">
              AI đang phân tích bài làm...
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-5 md:pt-6 pb-6 space-y-4">
          <p className="text-sm text-muted">
            Trợ lý AI đang đối chiếu các câu làm sai với kiến thức bài học để đưa ra định hướng ôn tập cho em...
          </p>
          <div className="space-y-3">
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-20 w-full rounded-md" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // 3. Đã có nhận xét: Hiển thị 3 phần (Điểm mạnh, Cần củng cố, Gợi ý ôn tập kèm link)
  if (aiFeedback) {
    const formattedDate = aiFeedback.generatedAt
      ? new Date(aiFeedback.generatedAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
        })
      : null;

    return (
      <Card className="border-line shadow-card overflow-hidden bg-card">
        <CardHeader className="pb-3 border-b border-line/60 bg-paper/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-bronze-ink" aria-hidden="true" />
              <CardTitle className="font-serif text-lg font-bold text-ink">
                Nhận xét bài làm từ Trợ lý AI
              </CardTitle>
            </div>
            {formattedDate && (
              <span className="text-xs text-muted">
                Đã phân tích lúc {formattedDate}
              </span>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-5 md:pt-6 pb-6 space-y-5">
          {/* Điểm mạnh */}
          <div className="p-3.5 rounded-md bg-paper border border-line space-y-1.5">
            <div className="flex items-center gap-2 text-success font-medium text-sm">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span className="font-serif font-bold">Điểm mạnh</span>
            </div>
            <p className="text-sm md:text-base text-ink leading-relaxed pl-6">
              {aiFeedback.strengths}
            </p>
          </div>

          {/* Cần củng cố */}
          <div className="p-3.5 rounded-md bg-paper border border-line space-y-1.5">
            <div className="flex items-center gap-2 text-seal font-medium text-sm">
              <AlertCircle size={16} aria-hidden="true" />
              <span className="font-serif font-bold">Cần củng cố</span>
            </div>
            <p className="text-sm md:text-base text-ink leading-relaxed pl-6">
              {aiFeedback.weaknesses}
            </p>
          </div>

          {/* Gợi ý ôn tập */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-bronze-ink font-medium text-sm">
              <BookOpen size={16} aria-hidden="true" />
              <span className="font-serif font-bold">Gợi ý bài học ôn tập</span>
            </div>

            {aiFeedback.recommendations && aiFeedback.recommendations.length > 0 ? (
              <div className="space-y-2.5">
                {aiFeedback.recommendations.map((rec, idx) => (
                  <div
                    key={`${rec.lessonSlug}-${idx}`}
                    className="p-3.5 rounded-md bg-paper border border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-medium text-sm md:text-base text-ink font-serif">
                        {rec.lessonTitle}
                      </div>
                      <div className="text-xs md:text-sm text-muted">
                        {rec.reason}
                      </div>
                    </div>

                    <Button
                      asChild
                      variant="secondary"
                      size="sm"
                      className="shrink-0 gap-1.5 self-start sm:self-center"
                    >
                      <Link href={`/lessons/${rec.lessonSlug}`}>
                        <span>Đọc lại bài học</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted italic pl-6">
                Em có thể xem lại lý thuyết các bài học trong khối lớp hoặc ôn lại chi tiết từng câu hỏi bên dưới.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // 4. Trạng thái lỗi (hiển thị thông báo riêng theo mã lỗi)
  if (error) {
    const isApiClientError = error instanceof ApiClientError;
    const errCode = isApiClientError ? error.errorCode : undefined;

    let errorTitle = 'Không thể tạo nhận xét';
    let errorDescription = error.message || 'Đã xảy ra sự cố trong quá trình phân tích bài làm.';
    let canRetry = true;

    if (errCode === 'AI_RATE_LIMITED') {
      errorTitle = 'Đã hết lượt nhận xét hôm nay';
      errorDescription = 'Hệ thống hoặc tài khoản của em đã đạt giới hạn yêu cầu AI trong ngày. Vui lòng quay lại vào ngày mai nhé!';
      canRetry = false;
    } else if (errCode === 'AI_BUSY') {
      errorTitle = 'Trợ lý AI đang bận';
      errorDescription = 'Hệ thống trợ lý AI hiện đang quá tải hoặc phản hồi chậm. Em vui lòng thử lại sau ít phút nhé.';
      canRetry = true;
    } else if (errCode === 'AI_UNAVAILABLE') {
      errorTitle = 'Tính năng AI tạm thời đóng';
      errorDescription = 'Tính năng nhận xét AI hiện đang tạm tắt để nâng cấp. Em hãy ôn tập qua lời giải chi tiết bên dưới nhé.';
      canRetry = false;
    }

    return (
      <Card className="border-danger/30 shadow-card overflow-hidden bg-card">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            {errCode === 'AI_RATE_LIMITED' ? (
              <Clock size={20} className="text-muted shrink-0 mt-0.5" aria-hidden="true" />
            ) : errCode === 'AI_UNAVAILABLE' ? (
              <AlertTriangle size={20} className="text-muted shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle size={20} className="text-danger shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-sm md:text-base text-ink">
                {errorTitle}
              </h3>
              <p className="text-xs md:text-sm text-muted leading-relaxed">
                {errorDescription}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            {canRetry && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => getAiFeedback()}
                className="gap-1.5"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => reset()}
            >
              <span>Đóng</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 5. Trạng thái chưa yêu cầu: Hiển thị lời dẫn và nút bấm "Nhận xét bài làm bằng AI"
  return (
    <Card className="border-line shadow-card overflow-hidden bg-card">
      <CardContent className="p-5 pt-5 pb-5 md:p-6 md:pt-6 md:pb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="flex flex-1 min-w-0 items-center gap-4">
          <div className="p-3 rounded-md bg-bronze/10 text-bronze-ink shrink-0 border border-bronze/20">
            <Sparkles size={20} aria-hidden="true" />
          </div>
          <div className="space-y-2 min-w-0">
            <h3 className="font-serif font-bold text-base md:text-lg text-ink">
              Nhận xét bài làm bằng AI
            </h3>
            <p className="text-xs md:text-sm text-muted leading-relaxed max-w-xl">
              Trợ lý AI sẽ phân tích những câu em chưa làm đúng để chỉ ra lỗi sai và gợi ý bài học cụ thể cần ôn tập lại.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => getAiFeedback()}
          className="shrink-0 gap-2 w-full lg:w-auto self-stretch lg:self-center"
        >
          <Sparkles size={16} aria-hidden="true" />
          <span>Nhận xét bài làm bằng AI</span>
        </Button>
      </CardContent>
    </Card>
  );
}
