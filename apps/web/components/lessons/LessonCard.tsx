'use client';

import "@/components/ui/heritage-learning.css";
import React, { useState } from 'react';
import Link from 'next/link';
import { PreviewLearningArt } from '@/components/lessons/PreviewLearningArt';
import { lessonArt } from '@/lib/previewLearningArt';
import { BookOpen, Clock, Lock, CheckCircle2 } from 'lucide-react';
import type { PublicLessonSummary } from '@/features/lessons/api';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDifficulty, formatGrade, optimizeCloudinaryUrl } from '@/lib/format';
import { cn } from '@/lib/cn';
import { LessonProgressBadge } from './LessonProgressBadge';

export interface LessonCardProps {
  lesson: PublicLessonSummary;
  className?: string;
}

const difficultyBadgeVariant: Record<string, BadgeVariant> = {
  EASY: 'success',
  MEDIUM: 'warning',
  HARD: 'danger',
};

export function LessonCard({ lesson, className }: LessonCardProps) {
  const [imageError, setImageError] = useState(false);

  const gradeText = lesson.grade
    ? formatGrade(lesson.grade)
    : lesson.grades?.[0]?.grade
      ? formatGrade(lesson.grades[0].grade)
      : '';
  const periodText = lesson.periods?.[0]?.period?.name ?? '';

  const topics = lesson.topics?.map((t) => t.topic) ?? [];
  const displayTopics = topics.slice(0, 2);

  const badgeVariant = difficultyBadgeVariant[lesson.difficulty] ?? 'default';
  const difficultyLabel = formatDifficulty(lesson.difficulty);

  const thumbnailUrl = lesson.thumbnail ? optimizeCloudinaryUrl(lesson.thumbnail, 640) : null;
  const unlockStatus = lesson.unlockStatus;
  const isLocked = unlockStatus === 'LOCKED';
  const unlockReq = lesson.unlockRequirement;

  const cardBody = (
    <Card
      interactive={!isLocked}
      className={cn(
        'relative h-full flex flex-col overflow-hidden',
        isLocked && 'opacity-85',
        className,
      )}
    >
      {/* Khung ảnh tỷ lệ cố định 16:10 */}
      <div className="relative aspect-[16/10] w-full bg-paper overflow-hidden border-b border-line shrink-0">
        {/* Lớp nền giấy dự phòng với biểu tượng sách */}
        <div className="hl-cover absolute inset-0 flex flex-col items-center justify-center bg-paper text-white p-4 select-none">
          <div className="absolute inset-0 bg-[url(/history/landscape.svg)] bg-cover bg-center" aria-hidden="true" />
          <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
          <BookOpen size={36} className="relative" aria-hidden="true" />
          <span className="relative text-xs font-serif mt-1.5 text-white">Học Lịch Sử</span>
        </div>

        {lessonArt[lesson.slug] && <PreviewLearningArt key={lesson.slug} src={lessonArt[lesson.slug]!} className="absolute inset-0" />}
        {!lessonArt[lesson.slug] && thumbnailUrl && !imageError && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={lesson.title}
            ref={(node) => {
              if (node && node.complete && node.naturalWidth === 0) {
                setImageError(true);
              }
            }}
            src={thumbnailUrl}
            onError={() => setImageError(true)}
            decoding="async"
            className={cn(
              'absolute inset-0 w-full h-full object-cover transition-transform duration-300',
              !isLocked && 'group-hover:scale-105',
              isLocked && 'grayscale-[35%]',
            )}
          />
        )}
      </div>

      {/* Thân thẻ */}
      <div className="p-4 md:p-5 flex flex-col flex-1">
        {/* Lớp · Bài X · Trạng thái (giống QuizCard) */}
        <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {gradeText && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-muted/10 text-muted">
                {gradeText}
              </span>
            )}
            {lesson.displayOrder > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-seal/10 text-seal shrink-0">
                Bài {lesson.displayOrder}
              </span>
            )}
            {unlockStatus === 'LOCKED' && (
              <Badge variant="neutral" className="gap-1">
                <Lock size={12} aria-hidden="true" />
                <span>Chưa mở</span>
              </Badge>
            )}
            {unlockStatus === 'AVAILABLE' && (
              <Badge variant="warning" dot>
                <span>Sẵn sàng</span>
              </Badge>
            )}
            {unlockStatus === 'IN_PROGRESS' && (
              <Badge variant="warning" dot>
                <span>Đang học</span>
              </Badge>
            )}
            {unlockStatus === 'COMPLETED' && (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>Đã xong</span>
              </Badge>
            )}
          </div>
          {periodText && (
            <span className="text-xs font-medium text-muted line-clamp-1">
              {periodText}
            </span>
          )}
        </div>

        {/* Tiêu đề tối đa 2 dòng */}
        <h2
          className={cn(
            'font-serif text-base md:text-lg font-bold text-ink transition-colors line-clamp-2 leading-snug mb-2',
            !isLocked && 'group-hover:text-seal',
          )}
        >
          {isLocked ? (
            <span>{lesson.title}</span>
          ) : (
            <Link
              href={`/lessons/${lesson.slug}`}
              className="hover:text-seal after:absolute after:inset-0 after:z-0 focus-visible:outline-none"
            >
              {lesson.title}
            </Link>
          )}
        </h2>

        {/* Tóm tắt tối đa 2 dòng */}
        {lesson.summary && (
          <p className="text-xs md:text-sm text-muted line-clamp-2 leading-relaxed mb-4 flex-1">
            {lesson.summary}
          </p>
        )}

        {/* Điều kiện mở khóa khi LOCKED */}
        {isLocked && unlockReq && (
          <div className="rounded-md bg-paper border border-line p-2.5 text-xs text-ink-soft mb-4">
            <div className="flex items-start gap-1.5">
              <Lock size={13} className="shrink-0 text-bronze-ink mt-0.5" aria-hidden="true" />
              <div className="leading-snug">
                {unlockReq.reason === 'PASS_PREV_QUIZ' ? (
                  <>
                    <span>Cần đạt quiz của </span>
                    <Link
                      href={`/lessons/${unlockReq.prevLesson.slug}`}
                      className="font-medium text-seal underline hover:text-seal-dark"
                    >
                      {unlockReq.prevLesson.displayOrder > 0
                        ? `Bài ${unlockReq.prevLesson.displayOrder}: ${unlockReq.prevLesson.title}`
                        : unlockReq.prevLesson.title}
                    </Link>
                    {unlockReq.pendingQuizzes && unlockReq.pendingQuizzes.length > 0 && (
                      <span>
                        {' '}
                        (
                        <Link
                          href={
                            unlockReq.pendingQuizzes.length === 1
                              ? `/quiz/${unlockReq.pendingQuizzes[0].id}`
                              : '/quiz'
                          }
                          className="font-medium text-seal underline hover:text-seal-dark"
                        >
                          Làm quiz ngay
                        </Link>
                        )
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span>Cần học xong </span>
                    <Link
                      href={`/lessons/${unlockReq.prevLesson.slug}`}
                      className="font-medium text-seal underline hover:text-seal-dark"
                    >
                      {unlockReq.prevLesson.displayOrder > 0
                        ? `Bài ${unlockReq.prevLesson.displayOrder}: ${unlockReq.prevLesson.title}`
                        : unlockReq.prevLesson.title}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Chủ đề/Tags (tối đa 2 nhãn) */}
        {displayTopics.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {displayTopics.map((topic) => (
              <span
                key={topic.id}
                className="inline-block text-[11px] font-medium text-ink-soft bg-line/40 px-2 py-0.5 rounded-sm"
              >
                {topic.name}
              </span>
            ))}
          </div>
        )}

        {/* Cuối thẻ: thời gian đọc + độ khó bằng chữ + tiến độ (fallback cho khách/lúc chưa có unlockStatus) */}
        <div className="pt-3 border-t border-line/50 flex items-center justify-between text-xs text-muted mt-auto gap-2">
          <span className="inline-flex items-center gap-1 font-medium shrink-0">
            <Clock size={13} aria-hidden="true" />
            <span>{lesson.estimatedTime} phút</span>
          </span>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {!unlockStatus && <LessonProgressBadge lessonId={lesson.id} />}
            <Badge variant={badgeVariant} dot>
              {difficultyLabel}
            </Badge>
          </div>
        </div>
      </div>
    </Card>
  );

  if (isLocked) {
    return <div className="h-full">{cardBody}</div>;
  }

  return (
    <div className="group h-full">
      {cardBody}
    </div>
  );
}

export function LessonCardSkeleton() {
  return (
    <Card className="h-full flex flex-col overflow-hidden">
      <Skeleton className="aspect-[16/10] w-full rounded-none" />
      <div className="p-4 md:p-5 flex flex-col flex-1 space-y-3">
        <Skeleton className="h-3 w-1/3" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
        <div className="space-y-1 flex-1">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
        <div className="flex gap-1.5 pt-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="pt-3 border-t border-line/50 flex items-center justify-between">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-5 w-16 rounded-sm" />
        </div>
      </div>
    </Card>
  );
}
