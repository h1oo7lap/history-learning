'use client';

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { DataTable, ConfirmDialog, actionButtons } from '@/components/admin-crud';
import { useAdminResource } from '@/components/admin-crud/useAdminResource';
import {
 useAdminLessons,
 useAdminLesson,
 useCreateLesson,
 useUpdateLesson,
 useDeleteLesson,
 useGradeOptions,
} from '@/features/admin/hooks';
import type {
 Lesson,
 CreateLessonPayload,
 UpdateLessonPayload,
 LessonStatus,
} from '@/features/admin/api';
import { lessonColumns, LessonForm } from './_components';
import {useAdminScope} from '@/components/admin/AdminScopeProvider';
import {isOfficialGrade,inScope} from '@/lib/admin-data-scope';

export default function AdminLessonsPage() {
 const resource = useAdminResource<Lesson>();
 const {scope}=useAdminScope();
 const { data: allGrades = [] } = useGradeOptions();
 const gradeOptions=allGrades.filter(g=>inScope(isOfficialGrade(g.code),scope));
 const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);

 // Mặc định lọc theo lớp đầu tiên trong danh sách (vd: Lớp 4)
 useEffect(() => {
    if (selectedGradeId === null && gradeOptions.length > 0) {
      setSelectedGradeId((gradeOptions.find(g => g.code === 'GRADE_4')?.id ?? 'ALL'));
    }
 }, [selectedGradeId, gradeOptions]);

 const activeGradeId = selectedGradeId ?? (gradeOptions.find(g => g.code === 'GRADE_4')?.id ?? 'ALL');

 // Extend query to support lesson-specific status filter values and default grade filter
 const lessonsQuery = {
    page: resource.page,
    pageSize: resource.pageSize,
    search: resource.search || undefined,
    status: (resource.statusFilter || undefined) as LessonStatus | undefined,
    gradeId: activeGradeId && activeGradeId !== 'ALL' ? activeGradeId : undefined,
 };

 const { data, isLoading, isError } = useAdminLessons(lessonsQuery);
 const createMutation = useCreateLesson();
 const updateMutation = useUpdateLesson();
 const deleteMutation = useDeleteLesson();

 // Fetch full lesson detail when editing
 const [editId, setEditId] = useState<string | null>(null);
 const { data: editLesson } = useAdminLesson(editId);

 const openEditWithDetail = useCallback((item: Lesson) => {
    setEditId(item.id);
 }, []);

 // Open modal once lesson detail is loaded
 useEffect(() => {
    if (editLesson && editId) {
      resource.openEdit(editLesson);
      setEditId(null);
    }
 }, [editLesson, editId, resource]);

 const handleSubmit = async (formData: CreateLessonPayload | UpdateLessonPayload) => {
    try {
      if (resource.editing) {
        await updateMutation.mutateAsync({
          id: resource.editing.id,
          dto: formData as UpdateLessonPayload,
        });
        toast.success('Cập nhật bài học thành công');
      } else {
        await createMutation.mutateAsync(formData as CreateLessonPayload);
        toast.success('Tạo bài học thành công');
      }
      resource.closeModal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Đã xảy ra lỗi');
    }
 };

 const handleDelete = async () => {
    if (!resource.deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(resource.deleteTarget.id);
      toast.success(`Đã lưu trữ bài học "${resource.deleteTarget.title}"`);
      resource.setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Thao tác thất bại');
    }
 };

 return (
    <div>
      <DataTable<Lesson>
        columns={lessonColumns}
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
        entityLabel="Bài học"
        entityIcon=""
        searchPlaceholder="Tìm kiếm bài học..."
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
        onCreate={resource.openCreate}
        renderActions={actionButtons<Lesson>(openEditWithDetail, resource.confirmDelete)}
        idPrefix="lesson"
      />

      <LessonForm
        open={resource.modalOpen}
        lesson={resource.editing}
        isPending={createMutation.isPending || updateMutation.isPending}
        onSubmit={handleSubmit}
        onClose={resource.closeModal}
      />

      <ConfirmDialog
        open={!!resource.deleteTarget}
        title="Lưu trữ bài học"
        message={`Bạn có chắc muốn lưu trữ bài học "${resource.deleteTarget?.title}"? Bài học sẽ chuyển sang trạng thái ARCHIVED.`}
        confirmLabel="Lưu trữ"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={resource.cancelDelete}
      />
    </div>
 );
}
