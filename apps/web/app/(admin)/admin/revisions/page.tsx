'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, Pencil, Plus, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, ConfirmDialog, type ColumnDef, type PaginatedData } from '@/components/admin-crud';
import { useAdminResource } from '@/components/admin-crud/useAdminResource';
import { useAdminScope } from '@/components/admin/AdminScopeProvider';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { useGradeOptions } from '@/features/admin/hooks';
import { isOfficialGrade, inScope, isFixtureSlug } from '@/lib/admin-data-scope';
import { api } from '@/lib/api-client';

type RevisionSummary = {
  id: string;
  title: string;
  version: number;
  status: string;
};

type Item = {
  id: string;
  title: string;
  slug?: string;
  grade?: { code: string };
  lesson?: { slug: string; grade: { code: string } };
  revisions: RevisionSummary[];
};

type Answer = { content: string; isCorrect: boolean };
type Question = {
  content: string;
  type: string;
  points: number;
  explanation?: string | null;
  answers: Answer[];
};
type Draft = {
  id: string;
  title: string;
  content?: string;
  contentJson?: unknown;
  questions?: Question[];
};

type ContentKind = 'lessons' | 'quizzes';

function DraftForm({
  initial,
  path,
  kind,
  onClose,
}: {
  initial: Draft;
  path: string;
  kind: ContentKind;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const questions = draft.questions ?? [];

  function changeQuestion(i: number, q: Question) {
    setDraft((old) => ({
      ...old,
      questions: (old.questions ?? []).map((x, j) => (j === i ? q : x)),
    }));
  }

  async function save() {
    setBusy(true);
    try {
      await api.patch(
        path,
        kind === 'lessons'
          ? { title: draft.title, content: draft.content }
          : { title: draft.title, questions },
      );
      toast.success('Đã lưu bản nháp');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không thể lưu bản nháp');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-line bg-card p-4">
      <label className="block space-y-1 text-sm font-medium">
        <span>Tiêu đề</span>
        <input
          className="a15-control w-full rounded-lg border border-line bg-bg px-3 py-2"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
      </label>

      {kind === 'lessons' ? (
        <label className="block space-y-1 text-sm font-medium">
          <span>Nội dung</span>
          {draft.contentJson != null && (
            <p className="text-xs font-normal text-muted">
              Bài học có nội dung cấu trúc: chỉ sửa tiêu đề.
            </p>
          )}
          <textarea
            className="a15-control w-full rounded-lg border border-line bg-bg p-3 font-normal"
            rows={10}
            readOnly={draft.contentJson != null}
            value={draft.content ?? ''}
            onChange={(e) => setDraft({ ...draft, content: e.target.value })}
          />
        </label>
      ) : (
        <div className="space-y-3">
          {questions.map((q, i) => (
            <div key={i} className="space-y-2 rounded-lg border border-line bg-bg p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Câu {i + 1}</span>
                <button
                  type="button"
                  className="text-xs text-danger hover:underline"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      questions: questions.filter((_, j) => j !== i),
                    })
                  }
                >
                  Xóa câu hỏi
                </button>
              </div>
              <input
                aria-label={`Nội dung câu ${i + 1}`}
                className="a15-control w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
                value={q.content}
                onChange={(e) => changeQuestion(i, { ...q, content: e.target.value })}
              />
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label={`Loại câu ${i + 1}`}
                  className="a15-control rounded-lg border border-line bg-card px-2 py-1.5 text-sm"
                  value={q.type}
                  onChange={(e) => changeQuestion(i, { ...q, type: e.target.value })}
                >
                  {['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <span>Điểm</span>
                  <input
                    type="number"
                    min={1}
                    className="a15-control w-20 rounded-lg border border-line bg-card px-2 py-1.5 text-sm"
                    value={q.points}
                    onChange={(e) =>
                      changeQuestion(i, { ...q, points: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
              <div className="space-y-2">
                {q.answers.map((a, j) => (
                  <div key={j} className="flex flex-wrap items-center gap-2">
                    <input
                      aria-label="Đáp án đúng"
                      type="checkbox"
                      checked={a.isCorrect}
                      onChange={(e) =>
                        changeQuestion(i, {
                          ...q,
                          answers: q.answers.map((x, k) =>
                            k === j ? { ...x, isCorrect: e.target.checked } : x,
                          ),
                        })
                      }
                    />
                    <input
                      className="a15-control min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-1.5 text-sm"
                      value={a.content}
                      onChange={(e) =>
                        changeQuestion(i, {
                          ...q,
                          answers: q.answers.map((x, k) =>
                            k === j ? { ...x, content: e.target.value } : x,
                          ),
                        })
                      }
                    />
                    <button
                      type="button"
                      className="text-xs text-muted hover:text-danger"
                      onClick={() =>
                        changeQuestion(i, {
                          ...q,
                          answers: q.answers.filter((_, k) => k !== j),
                        })
                      }
                    >
                      Xóa
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="text-xs font-medium text-accent hover:underline"
                  onClick={() =>
                    changeQuestion(i, {
                      ...q,
                      answers: [...q.answers, { content: '', isCorrect: false }],
                    })
                  }
                >
                  + Thêm đáp án
                </button>
              </div>
              <textarea
                className="a15-control w-full rounded-lg border border-line bg-card p-2 text-sm"
                placeholder="Giải thích"
                value={q.explanation ?? ''}
                onChange={(e) =>
                  changeQuestion(i, { ...q, explanation: e.target.value })
                }
              />
            </div>
          ))}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              setDraft({
                ...draft,
                questions: [
                  ...questions,
                  {
                    content: '',
                    type: 'SINGLE_CHOICE',
                    points: 1,
                    answers: [
                      { content: '', isCorrect: true },
                      { content: '', isCorrect: false },
                    ],
                  },
                ],
              })
            }
          >
            + Thêm câu hỏi
          </button>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={busy}
          onClick={() => void save()}
        >
          {busy ? 'Đang lưu...' : 'Lưu bản nháp'}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={busy}
          onClick={onClose}
        >
          Đóng
        </button>
      </div>
    </section>
  );
}

function Editor({
  path,
  kind,
  onClose,
}: {
  path: string;
  kind: ContentKind;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['revision-detail', path],
    queryFn: () => api.get<Draft>(path),
  });

  if (q.isError) {
    return (
      <p role="alert" className="text-sm text-danger">
        Không tải được bản nháp
      </p>
    );
  }
  if (!q.data) {
    return <p className="text-sm text-muted">Đang tải bản nháp...</p>;
  }
  return <DraftForm key={path} initial={q.data} path={path} kind={kind} onClose={onClose} />;
}

export default function AdminRevisionsPage() {
  const resource = useAdminResource<Item>();
  const { scope } = useAdminScope();
  const { data: allGrades = [] } = useGradeOptions();
  const gradeOptions = useMemo(
    () => allGrades.filter((g) => inScope(isOfficialGrade(g.code), scope)),
    [allGrades, scope],
  );

  const [kind, setKind] = useState<ContentKind>('lessons');
  const [selectedGradeCode, setSelectedGradeCode] = useState<string>('ALL');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [editingRevisionId, setEditingRevisionId] = useState<string>('');
  const [publishTarget, setPublishTarget] = useState<RevisionSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const libraryQuery = useQuery({
    queryKey: ['admin-revision-library'],
    queryFn: () =>
      api.get<{ lessons: Item[]; quizzes: Item[] }>('admin/campaigns/revision-library'),
  });

  const gradeNameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of allGrades) {
      map.set(g.code, g.name);
    }
    return map;
  }, [allGrades]);

  const filteredItems = useMemo(() => {
    const raw = libraryQuery.data?.[kind] ?? [];
    const searchLower = resource.search.trim().toLowerCase();

    return raw.filter((item) => {
      const gradeCode = item.grade?.code ?? item.lesson?.grade.code;
      const slug = item.slug ?? item.lesson?.slug ?? '';
      if (!inScope(isOfficialGrade(gradeCode) && !isFixtureSlug(slug), scope)) {
        return false;
      }
      if (selectedGradeCode !== 'ALL' && gradeCode !== selectedGradeCode) {
        return false;
      }
      if (searchLower && !item.title.toLowerCase().includes(searchLower)) {
        return false;
      }
      if (resource.statusFilter === 'HAS_DRAFT') {
        return item.revisions.some((r) => r.status === 'DRAFT');
      }
      if (resource.statusFilter === 'PUBLISHED_ONLY') {
        return (
          item.revisions.length > 0 &&
          !item.revisions.some((r) => r.status === 'DRAFT')
        );
      }
      if (resource.statusFilter === 'EMPTY') {
        return item.revisions.length === 0;
      }
      return true;
    });
  }, [
    libraryQuery.data,
    kind,
    scope,
    selectedGradeCode,
    resource.search,
    resource.statusFilter,
  ]);

  const paginatedData: PaginatedData<Item> | undefined = useMemo(() => {
    if (!libraryQuery.data) return undefined;
    const total = filteredItems.length;
    const totalPages = Math.max(1, Math.ceil(total / resource.pageSize));
    const safePage = Math.min(resource.page, totalPages);
    const start = (safePage - 1) * resource.pageSize;
    return {
      items: filteredItems.slice(start, start + resource.pageSize),
      page: safePage,
      pageSize: resource.pageSize,
      total,
      totalPages,
    };
  }, [libraryQuery.data, filteredItems, resource.page, resource.pageSize]);

  const selectedItem = useMemo(
    () =>
      selectedItemId
        ? (libraryQuery.data?.[kind] ?? []).find((x) => x.id === selectedItemId) ?? null
        : null,
    [libraryQuery.data, kind, selectedItemId],
  );

  async function runRevisionAction(itemId: string, suffix: string, successMessage: string) {
    setBusy(true);
    try {
      await api.post(`admin/${kind}/${itemId}/revisions/${suffix}`);
      await libraryQuery.refetch();
      toast.success(successMessage);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Thao tác thất bại');
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnDef<Item>[] = [
    {
      key: 'title',
      header: 'Tiêu đề',
      minWidth: 240,
      render: (item) => <span className="font-medium text-ink">{item.title}</span>,
    },
    {
      key: 'grade',
      header: 'Khối lớp',
      nowrap: true,
      render: (item) => {
        const code = item.grade?.code ?? item.lesson?.grade.code;
        return code ? gradeNameByCode.get(code) ?? code : '—';
      },
    },
    {
      key: 'count',
      header: 'Số phiên bản',
      align: 'center',
      nowrap: true,
      render: (item) => item.revisions.length,
    },
    {
      key: 'latest',
      header: 'Phiên bản mới nhất',
      minWidth: 180,
      render: (item) => {
        const latest = item.revisions[0];
        if (!latest) return <span className="text-muted">Chưa có</span>;
        return (
          <span>
            v{latest.version} · {latest.title}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Trạng thái',
      nowrap: true,
      render: (item) => {
        const latest = item.revisions[0];
        if (!latest) {
          return <span className="text-xs text-muted">Chưa có</span>;
        }
        return <StatusBadge status={latest.status} />;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <DataTable<Item>
        columns={columns}
        data={paginatedData}
        isLoading={libraryQuery.isLoading}
        isError={libraryQuery.isError}
        page={resource.page}
        pageSize={resource.pageSize}
        search={resource.search}
        statusFilter={resource.statusFilter}
        onPageChange={resource.setPage}
        onPageSizeChange={resource.setPageSize}
        onSearchChange={resource.setSearch}
        onStatusFilterChange={resource.setStatusFilter}
        statusOptions={[
          { value: 'HAS_DRAFT', label: 'Có bản nháp' },
          { value: 'PUBLISHED_ONLY', label: 'Đã xuất bản' },
          { value: 'EMPTY', label: 'Chưa có phiên bản' },
        ]}
        entityLabel="Phiên bản"
        eyebrow="KHO NỘI DUNG / PHIÊN BẢN"
        description="Chọn bài học hoặc quiz để xem lịch sử phiên bản, tạo bản nháp và xuất bản."
        entityIcon=""
        searchPlaceholder="Tìm kiếm theo tiêu đề..."
        hasExtraFilters={selectedGradeCode !== 'ALL'}
        onClearExtraFilters={() => {
          setSelectedGradeCode('ALL');
          resource.setPage(1);
        }}
        extraFilters={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Loại nội dung"
              className="a15-control rounded-lg border border-line bg-card p-2 sm:w-40"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as ContentKind);
                setSelectedItemId(null);
                setEditingRevisionId('');
                resource.setPage(1);
              }}
            >
              <option value="lessons">Bài học</option>
              <option value="quizzes">Quiz</option>
            </select>

            <select
              aria-label="Lọc theo khối lớp"
              className="a15-control rounded-lg border border-line bg-card p-2 sm:w-48"
              value={selectedGradeCode}
              onChange={(e) => {
                setSelectedGradeCode(e.target.value);
                resource.setPage(1);
              }}
            >
              <option value="ALL">Tất cả lớp</option>
              {gradeOptions.map((g) => (
                <option key={g.id} value={g.code}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        }
        renderActions={(item) => (
          <button
            type="button"
            className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
            onClick={() => {
              setSelectedItemId(item.id);
              setEditingRevisionId('');
            }}
          >
            <History className="h-3.5 w-3.5" />
            <span>Phiên bản</span>
          </button>
        )}
        idPrefix="revision"
      />

      {selectedItem && (
        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Lịch sử phiên bản ({kind === 'lessons' ? 'Bài học' : 'Quiz'})
              </p>
              <h2 className="text-lg font-bold text-ink">{selectedItem.title}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                onClick={() =>
                  void runRevisionAction(
                    selectedItem.id,
                    'draft',
                    'Đã tạo bản nháp từ nội dung hiện tại',
                  )
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tạo bản nháp</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm inline-flex items-center gap-1"
                onClick={() => {
                  setSelectedItemId(null);
                  setEditingRevisionId('');
                }}
              >
                <X className="h-3.5 w-3.5" />
                <span>Đóng</span>
              </button>
            </div>
          </div>

          {selectedItem.revisions.length === 0 ? (
            <p className="text-sm text-muted">
              Chưa có phiên bản nào. Nhấn &ldquo;Tạo bản nháp&rdquo; để bắt đầu.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedItem.revisions.map((r) => (
                <article
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-bg px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{r.title}</span>
                    <span className="text-xs text-muted">v{r.version}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  {r.status === 'DRAFT' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm inline-flex items-center gap-1"
                        onClick={() => setEditingRevisionId(r.id)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Chỉnh sửa</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className="btn btn-primary btn-sm inline-flex items-center gap-1"
                        onClick={() => setPublishTarget(r)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Xuất bản</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {editingRevisionId && (
            <Editor
              path={`admin/${kind}/${selectedItem.id}/revisions/${editingRevisionId}`}
              kind={kind}
              onClose={() => {
                setEditingRevisionId('');
                void libraryQuery.refetch();
              }}
            />
          )}
        </section>
      )}

      <ConfirmDialog
        open={!!publishTarget}
        title="Xuất bản bản nháp"
        message={`Bạn có chắc muốn xuất bản bản nháp "${publishTarget?.title}" (v${publishTarget?.version})?`}
        confirmLabel="Xuất bản"
        loading={busy}
        onConfirm={() => {
          if (!selectedItem || !publishTarget) return;
          const targetId = publishTarget.id;
          setPublishTarget(null);
          void runRevisionAction(
            selectedItem.id,
            `${targetId}/publish`,
            'Đã xuất bản bản nháp',
          );
        }}
        onCancel={() => setPublishTarget(null)}
      />
    </div>
  );
}
