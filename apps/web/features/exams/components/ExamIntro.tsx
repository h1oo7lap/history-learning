import React from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  Clock,
  Award,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  FileText,
} from 'lucide-react';
import type { StudentExamItemDto } from '../api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatTimeLimit } from '@/lib/quiz';

export interface ExamIntroProps {
  exam: StudentExamItemDto;
  onStart: () => void;
  isStarting: boolean;
}

export function ExamIntro({ exam, onStart, isStarting }: ExamIntroProps) {
  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <Link
        href="/exams"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-6 transition-colors"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Về danh sách đề luyện thi</span>
      </Link>

      <Card className="border-line shadow-card">
        <CardHeader className="space-y-3 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {exam.grade && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-sm bg-muted/10 text-ink">
                  🎓 {exam.grade.name}
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-seal bg-seal/10 px-2.5 py-1 rounded-sm border border-seal/20">
                <FileText size={13} aria-hidden="true" />
                <span>Đề luyện thi tổng hợp</span>
              </span>
            </div>

            {exam.lastAttempt && (
              <Badge variant={exam.lastAttempt.passed ? 'success' : 'danger'}>
                {exam.lastAttempt.passed ? 'Lần trước: Đạt' : 'Lần trước: Chưa đạt'} (
                {exam.lastAttempt.score}/{exam.lastAttempt.totalScore}đ)
              </Badge>
            )}
          </div>

          <CardTitle className="text-2xl md:text-3xl font-serif text-ink tracking-tight">
            {exam.title}
          </CardTitle>

          {exam.description && (
            <p className="text-sm md:text-base text-muted leading-relaxed">
              {exam.description}
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-6 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md border border-line bg-paper p-3.5 text-center">
              <div className="w-8 h-8 rounded-full bg-line/60 mx-auto flex items-center justify-center text-ink-soft mb-2">
                <HelpCircle size={16} aria-hidden="true" />
              </div>
              <div className="text-xs text-muted">Số câu hỏi</div>
              <div className="font-serif text-lg font-bold text-ink mt-0.5">
                {exam.questionCount} câu
              </div>
            </div>

            <div className="rounded-md border border-line bg-paper p-3.5 text-center">
              <div className="w-8 h-8 rounded-full bg-line/60 mx-auto flex items-center justify-center text-ink-soft mb-2">
                <Clock size={16} aria-hidden="true" />
              </div>
              <div className="text-xs text-muted">Thời gian làm</div>
              <div className="font-serif text-lg font-bold text-ink mt-0.5">
                {formatTimeLimit(exam.timeLimit)}
              </div>
            </div>

            <div className="rounded-md border border-line bg-paper p-3.5 text-center">
              <div className="w-8 h-8 rounded-full bg-line/60 mx-auto flex items-center justify-center text-ink-soft mb-2">
                <Award size={16} aria-hidden="true" />
              </div>
              <div className="text-xs text-muted">Điều kiện đạt</div>
              <div className="font-serif text-lg font-bold text-ink mt-0.5">
                ≥ {exam.passScore}% điểm
              </div>
            </div>
          </div>

          <div className="rounded-md bg-paper border border-line/80 p-4 text-xs text-muted space-y-1.5 leading-relaxed">
            <div className="font-medium text-ink-soft">Lưu ý trước khi làm bài:</div>
            <ul className="list-disc list-inside space-y-1 text-ink-soft">
              <li>
                Nếu đề có thời gian, đồng hồ sẽ bắt đầu tính ngay khi bạn bấm nút &quot;Bắt đầu&quot;.
              </li>
              <li>
                Đáp án được tự động lưu tạm trên trình duyệt nếu bạn vô tình tải lại trang.
              </li>
              <li>
                Hệ thống sẽ tự động nộp bài khi hết giờ nếu bạn chưa kịp nhấn nộp.
              </li>
            </ul>
          </div>
        </CardContent>

        <CardFooter className="pt-2 flex flex-col sm:flex-row gap-3">
          {exam.lastAttempt && (
            <Button asChild variant="secondary" className="w-full sm:w-auto">
              <Link href={`/exams/attempts/${exam.lastAttempt.id}`}>
                Xem kết quả lần trước
              </Link>
            </Button>
          )}

          <Button
            variant="primary"
            size="lg"
            onClick={onStart}
            loading={isStarting}
            disabled={exam.questionCount === 0}
            className="w-full sm:flex-1 gap-2"
          >
            {exam.lastAttempt ? (
              <>
                <RotateCcw size={18} aria-hidden="true" />
                <span>Làm lại đề thi</span>
              </>
            ) : (
              <>
                <span>Bắt đầu làm đề</span>
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
