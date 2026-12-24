'use client';

import React, { use, useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useQuizzes, useStartQuiz } from '@/features/quizzes/hooks';
import type { StartQuizResponseDto } from '@/features/quizzes/api';
import { QuizIntro } from '@/features/quizzes/components/QuizIntro';
import { QuizTaking } from '@/features/quizzes/components/QuizTaking';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { api, ApiClientError } from '@/lib/api-client';

export default function StudentQuizRunnerPage({
  params,
}: {
  params: Promise<{ quizId: string }>;
}) {
  const { quizId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const nodeId = searchParams.get('campaignNodeId');
  const campaignId = searchParams.get('campaignId');
  const campaignQuery =
    campaignId && nodeId
      ? `?${new URLSearchParams({ campaignId, campaignNodeId: nodeId }).toString()}`
      : '';
  const campaignBack =
    campaignId && nodeId && /^[a-zA-Z0-9_-]+$/.test(campaignId) && /^[a-zA-Z0-9_-]+$/.test(nodeId)
      ? `/campaigns/${encodeURIComponent(campaignId)}?stage=${encodeURIComponent(nodeId)}#stage-${encodeURIComponent(nodeId)}`
      : null;
  const gradeId = nodeId ? undefined : searchParams.get('gradeId') || undefined;

  // Dữ liệu intro lấy từ cache useQuizzes (Adjustment 5)
  const { data: quizzes, isLoading: isQuizzesLoading } = useQuizzes(gradeId);
  const quiz = quizzes?.find((q) => q.id === quizId);

  const startQuizMutation = useStartQuiz();
  const [activeAttemptData, setActiveAttemptData] = useState<StartQuizResponseDto | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const recoveryKey = `quiz_active_${quizId}_${nodeId ?? 'standalone'}`;
  const [recovering, setRecovering] = useState(true);
  const [recoveryFailed, setRecoveryFailed] = useState(false);
  const [retryRecovery, setRetryRecovery] = useState(0);
  const autoStartedRef = useRef(false);
  const forgetAttempt = () => { try { sessionStorage.removeItem(recoveryKey); } catch {} };
  useEffect(() => {
    let cancelled = false;
    setRecovering(true);
    setRecoveryFailed(false);
    setActiveAttemptData(null);
    async function recover() {
      try {
        const id = sessionStorage.getItem(recoveryKey);
        if (!id) return;
        const data = await api.get<StartQuizResponseDto | null>(`quizzes/attempts/${encodeURIComponent(id)}/recovery`, { quizId, ...(nodeId ? { nodeId } : {}) });
        if (cancelled) return;
        if (data) setActiveAttemptData(data);
        else sessionStorage.removeItem(recoveryKey);
      } catch {
        if (!cancelled) setRecoveryFailed(true);
      } finally {
        if (!cancelled) setRecovering(false);
      }
    }
    void recover();
    return () => { cancelled = true; };
  }, [recoveryKey, quizId, nodeId, retryRecovery]);

  useEffect(() => {
    autoStartedRef.current = false;
  }, [quizId, nodeId]);

  // Bấm bắt đầu làm bài mới gọi startQuiz (Adjustment 5)
  const handleStart = useCallback(async () => {
    setErrorCode(null);
    if (nodeId) {
      try {
        const lesson = await api.get<{ quiz?: { id: string } | null }>(`campaigns/nodes/${encodeURIComponent(nodeId)}/lesson`);
        if (lesson.quiz?.id !== quizId) { toast.error('Quiz không thuộc Node này.'); return; }
      } catch { toast.error('Không thể xác minh Quiz của Campaign.'); return; }
    }

    startQuizMutation.mutate(nodeId ? { quizId, nodeId } : quizId, {
      onSuccess: (data) => {
        try { sessionStorage.setItem(recoveryKey, data.attemptId); } catch {}
        setActiveAttemptData(data);
      },
      onError: (err: unknown) => {
        if (err instanceof ApiClientError) {
          setErrorCode(err.errorCode);
          if (err.errorCode === 'LESSON_NOT_COMPLETED') {
            toast.error('Bạn cần hoàn thành bài học trước khi làm quiz!');
          } else if (err.errorCode === 'QUIZ_NOT_PUBLISHED') {
            toast.error('Quiz này hiện chưa được xuất bản hoặc không khả dụng.');
          } else {
            toast.error(err.message || 'Không thể bắt đầu làm bài.');
          }
        } else {
          toast.error('Đã xảy ra lỗi khi bắt đầu bài làm.');
        }
      },
    });
  }, [nodeId, quizId, recoveryKey, startQuizMutation]);

  useEffect(() => {
    if (!nodeId || recovering || recoveryFailed || activeAttemptData || errorCode || autoStartedRef.current) {
      return;
    }
    autoStartedRef.current = true;
    void handleStart();
  }, [nodeId, recovering, recoveryFailed, activeAttemptData, errorCode, handleStart]);

  if (recovering) return <div role="status" className="p-6">Đang kiểm tra phiên làm bài…</div>;
  if (recoveryFailed) return <div className="p-6 space-y-3"><p>Không thể kiểm tra phiên làm bài.</p><button type="button" onClick={() => setRetryRecovery(n => n + 1)}>Thử lại</button></div>;

  // Trạng thái 1: Đang tải thông tin quiz từ danh sách
  if (!nodeId && isQuizzesLoading) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="border-line">
          <CardHeader className="space-y-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-20 rounded-md" />
              <Skeleton className="h-20 rounded-md" />
              <Skeleton className="h-20 rounded-md" />
            </div>
            <Skeleton className="h-12 w-full rounded-md mt-6" />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Trạng thái 2: Không tìm thấy quiz trong danh sách khả dụng
  if (!nodeId && !quiz && !isQuizzesLoading) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <ErrorState
          title="Không tìm thấy bài quiz"
          description="Bài quiz này không tồn tại, chưa xuất bản hoặc không thuộc khối lớp của bạn."
          retryHref="/quiz"
          retryLabel="Về danh sách bài quiz"
        />
      </div>
    );
  }

  // Trạng thái 3: Đã bắt đầu -> hiển thị màn làm bài
  if (activeAttemptData) {
    return (
      <QuizTaking
        quizId={quizId}
        attemptData={activeAttemptData}
        onSubmitted={(attemptId) => { forgetAttempt(); router.push(`/quiz/attempts/${attemptId}${campaignQuery}`); }}
        onExpired={() => { forgetAttempt(); router.push(campaignBack ?? '/quiz'); }}
      />
    );
  }

  if (nodeId) {
    return <div className="max-w-xl mx-auto py-12 px-4">
      <Card className="p-6 space-y-4">
        <h1 className="text-xl font-bold">Bài kiểm tra Campaign</h1>
        <p>Hệ thống sẽ sử dụng phiên bản bài kiểm tra được liên kết với Node.</p>
        <button type="button" disabled={startQuizMutation.isPending} onClick={handleStart} className="rounded-md border px-4 py-2">
          {startQuizMutation.isPending ? 'Đang tải…' : 'Bắt đầu làm bài'}
        </button>
      </Card>
    </div>;
  }

  // Trạng thái 4: Màn hình giới thiệu thể lệ bài quiz
  return (
    <QuizIntro
      quiz={quiz!}
      onStart={handleStart}
      isStarting={startQuizMutation.isPending}
      errorCode={errorCode}
    />
  );
}
