import React from 'react';
import Link from 'next/link';
import {
  Clock,
  HelpCircle,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  XCircle,
  FileText,
} from 'lucide-react';
import type { StudentExamItemDto } from '../api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatTimeLimit } from '@/lib/quiz';

export interface ExamCardProps {
  exam: StudentExamItemDto;
}

export function ExamCard({ exam }: ExamCardProps) {
  const { status, lastAttempt } = exam;

  return (
    <Card className="flex flex-col h-full transition-shadow duration-150 hover:shadow-pop">
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {exam.grade && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-muted/10 text-muted">
                {exam.grade.name}
              </span>
            )}

            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-seal/10 text-seal inline-flex items-center gap-1">
              <FileText size={11} aria-hidden="true" />
              <span>Đề luyện thi</span>
            </span>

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

          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Clock size={13} aria-hidden="true" />
            <span>{formatTimeLimit(exam.timeLimit)}</span>
          </span>
        </div>

        <CardTitle className="line-clamp-2 hover:text-seal transition-colors">
          <Link href={`/exams/${exam.id}`}>{exam.title}</Link>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-4">
        {exam.description ? (
          <p className="text-sm text-muted line-clamp-2 leading-relaxed">
            {exam.description}
          </p>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/60 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <HelpCircle size={13} aria-hidden="true" />
            <span>{exam.questionCount} câu hỏi</span>
          </span>

          {lastAttempt && (
            <span className="font-medium text-ink">
              Điểm gần nhất: {lastAttempt.score}/{lastAttempt.totalScore} ({lastAttempt.percentage}%)
            </span>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-2 flex flex-col gap-2">
        {status === 'DONE' && lastAttempt ? (
          <div className="w-full flex items-center gap-2">
            <Button asChild variant="secondary" size="sm" className="flex-1">
              <Link href={`/exams/attempts/${lastAttempt.id}`}>
                <span>Xem lại</span>
              </Link>
            </Button>
            <Button asChild variant="primary" size="sm" className="flex-1 gap-1.5">
              <Link href={`/exams/${exam.id}`}>
                <RotateCcw size={14} aria-hidden="true" />
                <span>Làm lại</span>
              </Link>
            </Button>
          </div>
        ) : (
          <Button asChild variant="primary" size="sm" className="w-full gap-1.5">
            <Link href={`/exams/${exam.id}`}>
              <span>Bắt đầu thi</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
