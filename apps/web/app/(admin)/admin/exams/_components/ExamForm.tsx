'use client';

import { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useAdminExam } from '@/features/admin/hooks';
import type {
  AdminExam,
  CreateExamPayload,
  UpdateExamPayload,
  QuizStatus,
  QuestionPayload,
} from '@/features/admin/api';
import type { QuizTabKey, QuizTabItem } from '@/app/(admin)/admin/quizzes/_components/types';
import { QuizSettingsTab } from '@/app/(admin)/admin/quizzes/_components/QuizSettingsTab';
import { QuizQuestionsTab } from '@/app/(admin)/admin/quizzes/_components/QuizQuestionsTab';
import { ExamBasicTab } from './ExamBasicTab';

export interface ExamFormProps {
  open: boolean;
  exam: AdminExam | null;
  initialTab?: QuizTabKey;
  defaultGradeId?: string;
  isPending: boolean;
  onSubmit: (data: {
    examDto: CreateExamPayload | UpdateExamPayload;
    questions: QuestionPayload[];
  }) => Promise<void>;
  onClose: () => void;
}

export function ExamForm({
  open,
  exam,
  initialTab = 'basic',
  defaultGradeId,
  isPending,
  onSubmit,
  onClose,
}: ExamFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeTab, setActiveTab] = useState<QuizTabKey>(initialTab);

  const { data: examDetail, isLoading: examDetailLoading } = useAdminExam(
    open && exam ? exam.id : null,
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState('2700');
  const [passScore, setPassScore] = useState('60');
  const [status, setStatus] = useState<QuizStatus>('DRAFT');
  const [gradeId, setGradeId] = useState('');
  const [questions, setQuestions] = useState<QuestionPayload[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const n = { ...prev };
      delete n[field];
      return n;
    });
  };

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open) {
      setActiveTab(initialTab);
      setErrors({});

      if (exam) {
        setTitle(exam.title);
        setDescription(exam.description ?? '');
        setTimeLimit(exam.timeLimit != null ? String(exam.timeLimit) : '');
        setPassScore(String(exam.passScore ?? 60));
        setStatus(exam.status);
        setGradeId(exam.gradeId ?? '');
      } else {
        setTitle('');
        setDescription('');
        setTimeLimit('2700');
        setPassScore('60');
        setStatus('DRAFT');
        setGradeId(defaultGradeId ?? '');
        setQuestions([]);
      }

      if (!el.open) el.showModal();
    } else {
      if (el.open) el.close();
    }
  }, [open, exam, initialTab, defaultGradeId]);

  useEffect(() => {
    if (examDetail?.questions) {
      setQuestions(
        examDetail.questions.map((q) => ({
          content: q.content,
          type: q.type,
          points: q.points,
          explanation: q.explanation,
          displayOrder: q.displayOrder,
          answers: (q.answers || []).map((a) => ({
            content: a.content,
            isCorrect: a.isCorrect,
            displayOrder: a.displayOrder,
          })),
        })),
      );
    }
  }, [examDetail]);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!title.trim()) {
      errs.title = 'Tiêu đề không được để trống';
    }

    if (!gradeId) {
      errs.gradeId = 'Vui lòng chọn khối lớp cho đề luyện thi';
    }

    const ps = Number(passScore);
    if (isNaN(ps) || ps < 0 || ps > 100) {
      errs.passScore = 'Điểm đạt phải từ 0 đến 100%';
    }

    if (timeLimit && (isNaN(Number(timeLimit)) || Number(timeLimit) < 0)) {
      errs.timeLimit = 'Thời gian làm bài không hợp lệ';
    }

    if (status === 'PUBLISHED') {
      if (questions.length === 0) {
        toast.error('Đề thi chưa có câu hỏi nào. Không thể xuất bản!');
        setActiveTab('questions');
        return false;
      }

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i]!;
        if (!q.content.trim()) {
          toast.error(`Câu ${i + 1}: Nội dung câu hỏi không được để trống.`);
          setActiveTab('questions');
          return false;
        }
        if (!q.answers || q.answers.length < 2) {
          toast.error(`Câu ${i + 1}: Cần ít nhất 2 đáp án lựa chọn.`);
          setActiveTab('questions');
          return false;
        }
        if (!q.answers.some((a) => a.isCorrect)) {
          toast.error(`Câu ${i + 1}: Chưa chọn đáp án đúng.`);
          setActiveTab('questions');
          return false;
        }
        if (q.answers.some((a) => !a.content.trim())) {
          toast.error(`Câu ${i + 1}: Có đáp án đang để trống nội dung.`);
          setActiveTab('questions');
          return false;
        }
      }
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      if (errs.title || errs.gradeId) {
        setActiveTab('basic');
      } else if (errs.passScore || errs.timeLimit) {
        setActiveTab('settings');
      }
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const examDto: CreateExamPayload | UpdateExamPayload = {
      gradeId,
      title: title.trim(),
      description: description.trim() || null,
      timeLimit: timeLimit ? Number(timeLimit) : null,
      passScore: Number(passScore) || 60,
      status,
    };

    await onSubmit({ examDto, questions });
  };

  if (!open) return null;

  const tabs: QuizTabItem[] = [
    { key: 'basic', label: 'Thông tin cơ bản', icon: '📋' },
    { key: 'settings', label: 'Cài đặt & Điểm số', icon: '⚙️' },
    {
      key: 'questions',
      label: 'Bộ câu hỏi',
      icon: '❓',
      badge: questions.length,
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      style={{
        border: 'none',
        borderRadius: 12,
        padding: 0,
        background: 'transparent',
        maxWidth: 820,
        width: '96vw',
        position: 'fixed',
        margin: 0,
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
      }}
    >
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1.2rem 1.5rem',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.4rem' }}>📝</span>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                {exam ? 'Chỉnh sửa đề luyện thi' : 'Tạo đề luyện thi mới'}
              </h2>
              <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: '0.1rem' }}>
                Quản lý thông tin đề thi, thời gian, điểm đạt và bộ câu hỏi trắc nghiệm
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            title="Đóng modal"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: '1.25rem',
              color: 'var(--muted)',
              lineHeight: 1,
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 6,
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0',
            borderBottom: '1px solid var(--border)',
            padding: '0 1.25rem',
            background: 'var(--surface-2)',
            flexShrink: 0,
          }}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.75rem 1.1rem',
                  fontSize: '0.86rem',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--brand-600)' : 'var(--muted)',
                  borderBottom: isActive ? '2px solid var(--brand-600)' : '2px solid transparent',
                  background: isActive ? 'var(--surface)' : 'transparent',
                  borderTopLeftRadius: isActive ? 6 : 0,
                  borderTopRightRadius: isActive ? 6 : 0,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  borderLeft: 'none',
                  borderRight: 'none',
                  borderTop: 'none',
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: 999,
                      background: isActive ? 'var(--brand-100)' : 'var(--border)',
                      color: isActive ? 'var(--brand-700)' : 'var(--foreground)',
                      fontWeight: 600,
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
            {exam && examDetailLoading && activeTab === 'questions' ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--muted)' }}>
                Đang tải bộ câu hỏi...
              </div>
            ) : (
              <>
                {activeTab === 'basic' && (
                  <ExamBasicTab
                    title={title}
                    setTitle={setTitle}
                    description={description}
                    setDescription={setDescription}
                    status={status}
                    setStatus={setStatus}
                    gradeId={gradeId}
                    setGradeId={setGradeId}
                    errors={errors}
                    clearError={clearError}
                  />
                )}
                {activeTab === 'settings' && (
                  <QuizSettingsTab
                    timeLimit={timeLimit}
                    setTimeLimit={setTimeLimit}
                    passScore={passScore}
                    setPassScore={setPassScore}
                    questions={questions}
                    errors={errors}
                    clearError={clearError}
                  />
                )}
                {activeTab === 'questions' && (
                  <QuizQuestionsTab
                    questions={questions}
                    setQuestions={setQuestions}
                  />
                )}
              </>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--border)',
              background: 'var(--surface-2)',
              flexShrink: 0,
            }}
          >
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={isPending}>
              Huỷ bỏ
            </button>
            <button type="submit" className="btn btn-primary" disabled={isPending}>
              {isPending ? 'Đang lưu...' : exam ? 'Lưu thay đổi' : 'Tạo đề thi'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
