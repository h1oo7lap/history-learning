import React from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import type { StudentQuizItemDto } from '../api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatTimeLimit } from '@/lib/quiz';

export interface QuizIntroProps {
  quiz: StudentQuizItemDto;
  onStart: () => void;
  isStarting: boolean;
  errorCode?: string | null;
}

export function QuizIntro({ quiz, onStart, isStarting, errorCode }: QuizIntroProps) {
  const isLessonLocked = errorCode === 'LESSON_NOT_COMPLETED' || quiz.status === 'LOCKED';
  const hasLessons = Boolean(quiz.lessons && quiz.lessons.length > 0);

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <Link
        href="/quiz"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-6 transition-colors"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Về danh sách bài quiz</span>
      </Link>

      <Card className="border-line shadow-card overflow-hidden rounded-2xl">
        <CardHeader className="space-y-3 p-6 md:p-8 bg-[#173b33]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {quiz.grade && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-sm bg-white/10 text-[#fff8e8]">
                  🎓 {quiz.grade.name}
                </span>
              )}

              {hasLessons ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e7c47d] bg-white/10 px-2.5 py-1 rounded-sm border border-bronze/20">
                  <BookOpen size={13} aria-hidden="true" />
                  <span>
                    {quiz.lessons.length === 1
                      ? `Bài học: ${quiz.lessons[0].title}`
                      : `${quiz.lessons.length} bài học liên kết`}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e7c47d] bg-white/10 px-2.5 py-1 rounded-sm border border-bronze/20">
                  <span>Toàn khối lớp</span>
                </span>
              )}
            </div>

            {quiz.lastAttempt && (
              <Badge variant={quiz.lastAttempt.passed ? 'success' : 'danger'}>
                {quiz.lastAttempt.passed ? 'Lần trước: Đạt' : 'Lần trước: Chưa đạt'} (
                {quiz.lastAttempt.score}/{quiz.lastAttempt.totalScore}đ)
              </Badge>
            )}
          </div>

          <CardTitle className="text-2xl md:text-3xl font-serif tracking-tight" style={{ color: "#fff8e8" }}>
            {quiz.title}
          </CardTitle>

          {quiz.description && (
            <p className="text-sm md:text-base text-[#f4ead4] leading-relaxed">
              {quiz.description}
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-6" style={{ paddingTop: "24px" }}>
          {/* Lưới các quy định của bài quiz */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-line bg-paper p-5 text-center">
              <div className="w-8 h-8 rounded-full bg-line/60 mx-auto flex items-center justify-center text-ink-soft mb-2">
                <HelpCircle size={16} aria-hidden="true" />
              </div>
              <div className="text-xs text-muted">Số câu hỏi</div>
              <div className="font-serif text-lg font-bold text-ink mt-0.5">
                {quiz.questionCount} câu
              </div>
            </div>

            <div className="rounded-xl border border-line bg-paper p-5 text-center">
              <div className="w-8 h-8 rounded-full bg-line/60 mx-auto flex items-center justify-center text-ink-soft mb-2">
                <Clock size={16} aria-hidden="true" />
              </div>
              <div className="text-xs text-muted">Thời gian làm</div>
              <div className="font-serif text-lg font-bold text-ink mt-0.5">
                {formatTimeLimit(quiz.timeLimit)}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-paper p-5 text-center">
              <div className="w-8 h-8 rounded-full bg-line/60 mx-auto flex items-center justify-center text-ink-soft mb-2">
                <Award size={16} aria-hidden="true" />
              </div>
              <div className="text-xs text-muted">Điều kiện đạt</div>
              <div className="font-serif text-lg font-bold text-ink mt-0.5">
                ≥ 60% điểm
              </div>
            </div>
          </div>

          {/* Lưu ý quy định làm bài */}
          <div className="rounded-md bg-paper border border-line/80 p-4 text-xs text-muted space-y-1.5 leading-relaxed">
            <div className="font-medium text-ink-soft">Lưu ý trước khi làm bài:</div>
            <ul className="list-disc list-inside space-y-1 text-ink-soft">
              <li>
                Nếu bài có thời gian, đồng hồ sẽ bắt đầu tính ngay khi bạn bấm nút &quot;Bắt đầu&quot;.
              </li>
              <li>
                Đáp án được tự động lưu tạm trên trình duyệt nếu bạn vô tình tải lại trang.
              </li>
              <li>
                Hệ thống sẽ tự động nộp bài khi hết giờ nếu bạn chưa kịp nhấn nộp.
              </li>
            </ul>
          </div>

          {/* Cảnh báo chưa hoàn thành bài học (Q12 / Adjustment 4) */}
          {isLessonLocked && (
            <div className="rounded-md bg-danger/10 border border-danger/30 p-4 text-sm text-danger flex items-start gap-3">
              <AlertCircle size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2 flex-1">
                <div className="font-semibold">Bạn chưa hoàn thành các bài học liên kết!</div>
                <p className="text-xs text-ink-soft leading-relaxed">
                  Quy tắc học tập yêu cầu bạn cần học xong và hoàn thành tất cả bài đọc liên kết trước khi làm bài kiểm tra.
                </p>
                {hasLessons && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {quiz.lessons.map((l) => (
                      <Button asChild variant="secondary" size="sm" key={l.id} className="gap-1.5">
                        <Link href={`/lessons/${l.slug}`}>
                          <span>Đến bài: {l.title}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="pt-4 border-t border-line/60 flex flex-col sm:flex-row gap-3">
          <Button asChild variant="ghost" size="md" className="w-full sm:w-auto">
            <Link href="/quiz">Quay lại</Link>
          </Button>

          {quiz.lastAttempt && (
            <Button asChild variant="secondary" size="md" className="w-full sm:w-auto">
              <Link href={`/quiz/attempts/${quiz.lastAttempt.id}`}>
                Xem kết quả lần trước
              </Link>
            </Button>
          )}

          {!isLessonLocked && (
            <Button
              variant="primary"
              size="lg"
              className="w-full sm:flex-1 gap-2"
              onClick={onStart}
              loading={isStarting}
            >
              {quiz.status === 'DONE' ? (
                <>
                  <RotateCcw size={18} aria-hidden="true" />
                  <span>Làm lại bài thi</span>
                </>
              ) : (
                <>
                  <span>Bắt đầu làm bài</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
