import "@/components/ui/heritage-learning.css";
import React from 'react';
import Link from 'next/link';
import {
  Lock,
  Clock,
  HelpCircle,
  BookOpen,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { StudentQuizItemDto } from '../api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatTimeLimit } from '@/lib/quiz';

export interface QuizCardProps {
  quiz: StudentQuizItemDto;
}

function formatLessonLabel(lesson: { title: string; displayOrder?: number }) {
  return lesson.displayOrder && lesson.displayOrder > 0
    ? `Bài ${lesson.displayOrder}: ${lesson.title}`
    : lesson.title;
}

export function QuizCard({ quiz }: QuizCardProps) {
  const { status, lastAttempt } = quiz;
  const sortedLessons = [...(quiz.lessons ?? [])].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
  );
  const primaryLesson = sortedLessons[0];
  const firstLessonSlug = primaryLesson?.slug;

  return (
    <Card className="hl-card hl-quiz-card flex flex-col h-full rounded-2xl overflow-hidden border-t-4 border-t-[#b49a63] motion-safe:transition-all motion-safe:hover:-translate-y-1 hover:shadow-pop">
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {/* Khối lớp */}
            {quiz.grade && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-muted/10 text-muted">
                {quiz.grade.name}
              </span>
            )}

            {/* Thứ tự bài học liên kết */}
            {primaryLesson?.displayOrder && primaryLesson.displayOrder > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-seal/10 text-seal">
                {sortedLessons.length === 1
                  ? `Bài ${primaryLesson.displayOrder}`
                  : `Bài ${primaryLesson.displayOrder}+`}
              </span>
            )}

            {/* Trạng thái bài quiz (Q13) */}
            {status === 'LOCKED' && (
              <Badge variant="neutral" className="gap-1">
                <Lock size={12} aria-hidden="true" />
                <span>Chưa mở</span>
              </Badge>
            )}

            {status === 'AVAILABLE' && (
              <Badge variant="warning" dot>
                <span>Sẵn sàng</span>
              </Badge>
            )}

            {status === 'DONE' && lastAttempt && (
              <Badge
                variant={lastAttempt.passed ? 'success' : 'danger'}
                className="gap-1"
              >
                {lastAttempt.passed ? (
                  <CheckCircle2 size={12} aria-hidden="true" />
                ) : (
                  <XCircle size={12} aria-hidden="true" />
                )}
                <span>{lastAttempt.passed ? 'Đã đạt' : 'Chưa đạt'}</span>
              </Badge>
            )}
          </div>

          {/* Thời lượng làm bài */}
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Clock size={13} aria-hidden="true" />
            <span>{formatTimeLimit(quiz.timeLimit)}</span>
          </span>
        </div>

        <CardTitle className="line-clamp-2 hover:text-seal transition-colors">
          {status === 'LOCKED' ? (
            <span>{quiz.title}</span>
          ) : (
            <Link href={`/quiz/${quiz.id}`}>{quiz.title}</Link>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-4">
        {quiz.description ? (
          <p className="text-sm text-muted line-clamp-2 leading-relaxed">
            {quiz.description}
          </p>
        ) : (
          <div />
        )}

        {/* Thông tin số câu và điểm số lần trước */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/60 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <HelpCircle size={13} aria-hidden="true" />
            <span>{quiz.questionCount} câu hỏi</span>
          </span>

          {status === 'DONE' && lastAttempt && (
            <span className="font-medium text-ink">
              Điểm gần nhất:{' '}
              <strong className={lastAttempt.passed ? 'text-success' : 'text-danger'}>
                {lastAttempt.score}/{lastAttempt.totalScore}
              </strong>
            </span>
          )}
        </div>

        {/* Liên kết bài học khi sẵn sàng hoặc đã làm */}
        {status !== 'LOCKED' && primaryLesson && (
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <BookOpen size={13} className="shrink-0 text-bronze-ink" aria-hidden="true" />
            <Link
              href={`/lessons/${primaryLesson.slug}`}
              className="truncate hover:text-seal transition-colors"
              title={formatLessonLabel(primaryLesson)}
            >
              {formatLessonLabel(primaryLesson)}
            </Link>
          </div>
        )}

        {/* Thông báo điều kiện mở khóa khi LOCKED (Q12) */}
        {status === 'LOCKED' && sortedLessons.length > 0 && (
          <div className="rounded-md bg-paper border border-line p-2.5 text-xs text-ink-soft">
            <div className="flex items-start gap-1.5">
              <BookOpen size={14} className="shrink-0 text-bronze-ink mt-0.5" aria-hidden="true" />
              <div className="leading-snug">
                <span>Cần học xong {sortedLessons.length > 1 ? 'các bài' : 'bài'}: </span>
                <span className="inline-flex flex-wrap gap-1 mt-0.5">
                  {sortedLessons.map((lesson, idx) => (
                    <span key={lesson.id}>
                      <Link
                        href={`/lessons/${lesson.slug}`}
                        className="font-medium text-seal underline hover:text-seal-dark"
                      >
                        {formatLessonLabel(lesson)}
                      </Link>
                      {idx < sortedLessons.length - 1 && ', '}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="pt-3">
        {status === 'LOCKED' && firstLessonSlug && (
          <Button asChild variant="secondary" size="sm" className="w-full gap-1.5">
            <Link href={`/lessons/${firstLessonSlug}`}>
              <span>Đến bài học</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        )}

        {status === 'AVAILABLE' && (
          <Button asChild variant="primary" size="sm" className="w-full gap-1.5">
            <Link href={`/quiz/${quiz.id}`}>
              <span>Làm bài</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        )}

        {status === 'DONE' && lastAttempt && (
          <div className="w-full flex items-center gap-2">
            <Button asChild variant="secondary" size="sm" className="flex-1">
              <Link href={`/quiz/attempts/${lastAttempt.id}`}>
                <span>Xem lại</span>
              </Link>
            </Button>
            <Button asChild variant="primary" size="sm" className="flex-1 gap-1.5">
              <Link href={`/quiz/${quiz.id}`}>
                <RotateCcw size={14} aria-hidden="true" />
                <span>Làm lại</span>
              </Link>
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
