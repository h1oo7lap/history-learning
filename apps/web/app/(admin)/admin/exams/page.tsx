'use client';

import { FileText } from 'lucide-react';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { DataTable, ConfirmDialog, actionButtons } from '@/components/admin-crud';
import { useAdminResource } from '@/components/admin-crud/useAdminResource';
import {
 useAdminExams,
 useCreateExam,
 useUpdateExam,
 useDeleteExam,
 useSetExamQuestions,
 useGradeOptions,
} from '@/features/admin/hooks';
import type {
 AdminExam,
 QuizStatus,
 CreateExamPayload,
 UpdateExamPayload,
 QuestionPayload,
} from '@/features/admin/api';
import type { QuizTabKey } from '@/app/(admin)/admin/quizzes/_components/types';
import { examColumns, ExamForm } from './_components';

export default function AdminExamsPage() {
 const resource = useAdminResource<AdminExam>();
 const [initialTab, setInitialTab] = useState<QuizTabKey>('basic');
 const { data: gradeOptions = [] } = useGradeOptions();
 const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);

 useEffect(() => {
    if (selectedGradeId === null && gradeOptions.length > 0) {
      setSelectedGradeId(gradeOptions[0].id);
    }
 }, [selectedGradeId, gradeOptions]);

 const activeGradeId = selectedGradeId ?? (gradeOptions[0]?.id || '');

 const { data, isLoading, isError } = useAdminExams({
    ...resource.query,
    status: resource.query.status as QuizStatus | '' | undefined,
    gradeId: activeGradeId && activeGradeId !== 'ALL' ? activeGradeId : undefined,
 });

 const createExam = useCreateExam();
 const updateExam = useUpdateExam();
 const deleteExam = useDeleteExam();
 const setExamQuestions = useSetExamQuestions();

 const isSaving =
    createExam.isPending ||
    updateExam.isPending ||
    setExamQuestions.isPending;

 const handleOpenCreate = () => {
    setInitialTab('basic');
    resource.openCreate();
 };

 const handleOpenEdit = (item: AdminExam) => {
    setInitialTab('basic');
    resource.openEdit(item);
 };

 const handleOpenQuestions = (item: AdminExam) => {
    setInitialTab('questions');
    resource.openEdit(item);
 };

 const handleSubmit = async (data: {
    examDto: CreateExamPayload | UpdateExamPayload;
    questions: QuestionPayload[];
 }) => {
    try {
      if (resource.editing) {
        await updateExam.mutateAsync({
          id: resource.editing.id,
          dto: data.examDto as UpdateExamPayload,
        });

        if (data.questions !== undefined) {
          await setExamQuestions.mutateAsync({
            id: resource.editing.id,
            questions: data.questions,
          });
        }

        toast.success('Cập nhật đề luyện thi và bộ câu hỏi thành công!');
      } else {
        const newExam = await createExam.mutateAsync(data.examDto as CreateExamPayload);

        if (data.questions && data.questions.length > 0) {
          await setExamQuestions.mutateAsync({
            id: newExam.id,
            questions: data.questions,
          });
        }

        toast.success('Tạo đề luyện thi mới thành công!');
      }
      resource.closeModal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Đã xảy ra lỗi khi lưu đề luyện thi');
    }
 };

 const handleDelete = async () => {
    if (!resource.deleteTarget) return;
    try {
      await deleteExam.mutateAsync(resource.deleteTarget.id);
      toast.success(`Đã xoá đề luyện thi "${resource.deleteTarget.title}"`);
      resource.setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi khi xoá đề luyện thi');
    }
 };

 return (
    <div>
      <DataTable<AdminExam>
        columns={examColumns}
        data={data}
        isLoading={isLoading}
        isError={isError}
        page={resource.page}
        pageSize={resource.pageSize}
        search={resource.search}
        statusFilter={resource.statusFilter}
        onPageChange={resource.setPage}
        onPageSizeChange={resource.setPageSize}
        onSearchChange={resource.setSearch}
        onStatusFilterChange={resource.setStatusFilter}
        statusOptions={[
          { value: 'DRAFT', label: 'Nháp' },
          { value: 'PUBLISHED', label: 'Đã xuất bản' },
          { value: 'ARCHIVED', label: 'Lưu trữ' },
        ]}
        entityLabel="Đề luyện thi"
        entityIcon={<FileText size={18} aria-hidden="true" />}
        searchPlaceholder="Tìm kiếm đề luyện thi..."
        extraFilters={
          <select
            aria-label="Lọc theo khối lớp"
            className="a15-control rounded-lg border border-line bg-card p-2 sm:w-48"
            value={activeGradeId}
            onChange={(e) => {
              setSelectedGradeId(e.target.value);
              resource.setPage(1);
            }}
          >
            <option value="ALL">Tất cả lớp</option>
            {gradeOptions.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        }
        createLabel="Tạo đề luyện thi"
        onCreate={handleOpenCreate}
        renderActions={(item) => (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => handleOpenQuestions(item)}
              title="Quản lý câu hỏi & đáp án"
              style={{
                padding: '0.25rem 0.55rem',
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                background: 'var(--surface-2)',
                borderRadius: 4,
              }}
            >
              <span></span>
              <span>{item._count?.questions ?? item.questions?.length ?? 0} câu</span>
            </button>
            {actionButtons<AdminExam>(handleOpenEdit, resource.confirmDelete)(item)}
          </div>
        )}
        idPrefix="exam"
      />

      <ExamForm
        open={resource.modalOpen}
        exam={resource.editing}
        initialTab={initialTab}
        defaultGradeId={activeGradeId && activeGradeId !== 'ALL' ? activeGradeId : undefined}
        isPending={isSaving}
        onSubmit={handleSubmit}
        onClose={resource.closeModal}
      />

      <ConfirmDialog
        open={!!resource.deleteTarget}
        title="Xoá đề luyện thi?"
        message={`Bạn có chắc muốn xoá đề luyện thi "${resource.deleteTarget?.title}"? Tất cả câu hỏi, đáp án và lịch sử làm bài liên quan sẽ bị xoá.`}
        confirmLabel="Xoá đề thi"
        loading={deleteExam.isPending}
        onConfirm={handleDelete}
        onCancel={resource.cancelDelete}
      />
    </div>
 );
}
