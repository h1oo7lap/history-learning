'use client';

import React, { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useExam, useStartExam, saveExamReward } from '@/features/exams/hooks';
import { examsApi, type StartExamResponseDto } from '@/features/exams/api';
import { ExamIntro } from '@/features/exams/components/ExamIntro';
import { QuizTaking } from '@/features/quizzes/components/QuizTaking';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { ApiClientError } from '@/lib/api-client';

export default function ExamTakingPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = use(params);
  const router = useRouter();

  const { data: exam, isLoading, isError, refetch } = useExam(examId);
  const startMutation = useStartExam(examId);

  const [attemptData, setAttemptData] = useState<StartExamResponseDto | null>(null);

  const handleStart = () => {
    startMutation.mutate(undefined, {
      onSuccess: (data) => {
        setAttemptData(data);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      onError: (err) => {
        if (err instanceof ApiClientError) {
          toast.error(err.message || 'Không thể bắt đầu đề thi.');
        } else {
          toast.error('Lỗi kết nối khi bắt đầu làm đề.');
        }
      },
    });
  };

  const handleSubmitted = (attemptId: string) => {
    router.push(`/exams/attempts/${attemptId}`);
  };

  const handleExpired = () => {
    setAttemptData(null);
    refetch();
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto py-8 px-4">
        <Skeleton className="h-5 w-40 mb-6" />
        <Card className="border-line">
          <CardHeader className="space-y-3">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-24 rounded-md" />
              <Skeleton className="h-24 rounded-md" />
              <Skeleton className="h-24 rounded-md" />
            </div>
            <Skeleton className="h-12 w-full rounded-md" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError || !exam) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <ErrorState
          title="Không tìm thấy đề luyện thi"
          description="Đề luyện thi không tồn tại hoặc chưa được xuất bản."
          retryHref="/exams"
          retryLabel="Về danh sách đề luyện thi"
        />
      </div>
    );
  }

  if (attemptData) {
    return (
      <QuizTaking
        quizId={examId}
        attemptData={attemptData}
        onSubmitted={handleSubmitted}
        onExpired={handleExpired}
        submitFn={examsApi.submitExam}
        onSaveReward={saveExamReward}
      />
    );
  }

  return (
    <ExamIntro
      exam={exam}
      onStart={handleStart}
      isStarting={startMutation.isPending}
    />
  );
}
