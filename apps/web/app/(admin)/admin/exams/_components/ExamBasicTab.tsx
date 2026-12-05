'use client';

import { useGradeOptions } from '@/features/admin/hooks';
import type { QuizStatus } from '@/features/admin/api';

export interface ExamBasicTabProps {
  title: string;
  setTitle: (val: string) => void;
  description: string;
  setDescription: (val: string) => void;
  status: QuizStatus;
  setStatus: (val: QuizStatus) => void;
  gradeId: string;
  setGradeId: (val: string) => void;
  errors: Record<string, string>;
  clearError: (field: string) => void;
}

export function ExamBasicTab({
  title,
  setTitle,
  description,
  setDescription,
  status,
  setStatus,
  gradeId,
  setGradeId,
  errors,
  clearError,
}: ExamBasicTabProps) {
  const { data: gradeOptions = [] } = useGradeOptions();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <label className="label" htmlFor="exam-title" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
          Tiêu đề đề luyện thi <span style={{ color: '#dc2626' }}>*</span>
        </label>
        <input
          id="exam-title"
          className={`input${errors.title ? ' error' : ''}`}
          placeholder="Ví dụ: Đề luyện thi tổng hợp Lịch sử lớp 12 - Đề số 1"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            clearError('title');
          }}
          style={{ fontSize: '0.92rem' }}
        />
        {errors.title && <p className="field-error">{errors.title}</p>}
        <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
          Tên hiển thị trên danh sách Luyện đề và trang làm bài của học sinh.
        </p>
      </div>

      <div>
        <label className="label" htmlFor="exam-grade" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
          Khối lớp áp dụng <span style={{ color: '#dc2626' }}>*</span>
        </label>
        <select
          id="exam-grade"
          className={`input${errors.gradeId ? ' error' : ''}`}
          value={gradeId}
          onChange={(e) => {
            setGradeId(e.target.value);
            clearError('gradeId');
          }}
          style={{ fontSize: '0.88rem' }}
        >
          <option value="">-- Chọn khối lớp --</option>
          {gradeOptions.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        {errors.gradeId && <p className="field-error">{errors.gradeId}</p>}
        <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
          Đề luyện thi luôn mở cho học sinh tự ôn tập, không yêu cầu hoàn thành bài học trước.
        </p>
      </div>

      <div>
        <label className="label" htmlFor="exam-desc" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
          Mô tả &amp; Hướng dẫn làm bài
        </label>
        <textarea
          id="exam-desc"
          className="input"
          rows={3}
          placeholder="Mô tả phạm vi kiến thức, cấu trúc đề thi hoặc lời khuyên cho học sinh trước khi bắt đầu..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ resize: 'vertical', fontSize: '0.88rem' }}
        />
      </div>

      <div>
        <label className="label" htmlFor="exam-status" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
          Trạng thái đề thi
        </label>
        <select
          id="exam-status"
          className="input"
          value={status}
          onChange={(e) => setStatus(e.target.value as QuizStatus)}
          style={{ fontSize: '0.88rem' }}
        >
          <option value="DRAFT">📝 Bản nháp (DRAFT) — Chưa hiển thị cho học sinh</option>
          <option value="PUBLISHED">📢 Đã xuất bản (PUBLISHED) — Học sinh có thể làm bài</option>
          <option value="ARCHIVED">📦 Lưu trữ (ARCHIVED) — Tạm dừng đề thi</option>
        </select>
        <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
          Lưu ý: Để chuyển sang &ldquo;Đã xuất bản&rdquo;, đề thi phải có ít nhất 1 câu hỏi và đáp án hợp lệ.
        </p>
      </div>
    </div>
  );
}
