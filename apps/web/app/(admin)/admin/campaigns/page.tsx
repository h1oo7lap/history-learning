'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AdminDataScope } from '@/components/admin/AdminDataScope';
import { useAdminScope } from '@/components/admin/AdminScopeProvider';
import { inScope, isFixtureSlug, isOfficialGrade } from '@/lib/admin-data-scope';
import { api } from '@/lib/api-client';
import {
  ActivityConfigEditor,
  getDefaultActivityConfig,
  isConfigActivityType,
  validateActivityConfig,
} from './activity-config-editor';

type Release = { id: string; title: string; status: string; version: number };
type Campaign = {
  id: string;
  slug: string;
  gradeId: string;
  grade?: { id: string; name: string; code: string };
  releases: Release[];
};

type Activity = {
  id: string;
  title: string;
  displayOrder: number;
  isRequired: boolean;
  type?: string;
};

type NodeItem = {
  id: string;
  title: string;
  displayOrder: number;
  nodeType?: string;
  activities: Activity[];
  prerequisites?: { prerequisiteNodeId: string }[];
};

type PolicyItem = {
  id?: string;
  nodeId?: string | null;
  expAmount: number;
  cardId?: string | null;
};

type Detail = Release & {
  campaignId?: string;
  campaign?: { gradeId: string; slug: string };
  nodes: NodeItem[];
  policies: PolicyItem[];
};

type OptionsData = {
  grades: { id: string; name: string; code: string }[];
  lessons: {
    id: string;
    slug?: string;
    title: string;
    version: number;
    lesson?: { gradeId: string; gradeName?: string };
  }[];
  quizzes: {
    id: string;
    title: string;
    version: number;
    quiz?: { lessons?: { lesson?: { gradeId: string } }[] };
  }[];
  cards: { id: string; name: string }[];
  videos: { id: string; title: string; gradeId: string; slug: string }[];
};

const ACTIVITY_TYPES = [
  { value: 'LESSON', label: 'Bài học (Lesson)' },
  { value: 'QUIZ', label: 'Kiểm tra (Quiz)' },
  { value: 'VIDEO', label: 'Video lịch sử' },
  { value: 'TIMELINE', label: 'Dòng thời gian (Timeline)' },
  { value: 'MATCHING', label: 'Nối cặp (Matching)' },
  { value: 'IDENTIFICATION', label: 'Nhận diện (Identification)' },
  { value: 'EXPLORATION', label: 'Khám phá (Exploration)' },
  { value: 'REFLECTION', label: 'Suy ngẫm (Reflection)' },
  { value: 'MINIGAME', label: 'Minigame' },
  { value: 'SIMULATION', label: 'Mô phỏng (Simulation)' },
] as const;

const NODE_TYPES = [
  { value: 'LEARNING', label: 'Học tập (Learning)' },
  { value: 'CHALLENGE', label: 'Thử thách (Challenge)' },
  { value: 'BOSS', label: 'Tổng kết / Boss' },
] as const;

function toSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

const inputCls = 'w-full rounded-lg border border-line bg-card px-3 py-2 text-sm';
const btnCls =
  'rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium hover:bg-muted/20 disabled:opacity-50';

export default function CampaignAdmin() {
  const { scope, setScope } = useAdminScope();
  const [search, setSearch] = useState('');
  const [selectedReleaseId, setSelectedReleaseId] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create campaign state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [gradeId, setGradeId] = useState('');

  // Add node state
  const [showAddNode, setShowAddNode] = useState(false);
  const [nodeTitle, setNodeTitle] = useState('');
  const [nodeType, setNodeType] = useState<'LEARNING' | 'CHALLENGE' | 'BOSS'>('LEARNING');
  const [nodeOrder, setNodeOrder] = useState(1);

  // Edit node state
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editNodeTitle, setEditNodeTitle] = useState('');
  const [editNodeOrder, setEditNodeOrder] = useState(1);

  // Add activity state
  const [addingActivityNodeId, setAddingActivityNodeId] = useState<string | null>(null);
  const [actType, setActType] = useState<string>('LESSON');
  const [actTitle, setActTitle] = useState('');
  const [actOrder, setActOrder] = useState(1);
  const [actRequired, setActRequired] = useState(true);
  const [actRevisionId, setActRevisionId] = useState('');
  const [actVideoId, setActVideoId] = useState('');
  const [actConfig, setActConfig] = useState<Record<string, unknown>>({});
  const [lessonGradeFilter, setLessonGradeFilter] = useState('');

  // Edit activity state
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [editActTitle, setEditActTitle] = useState('');
  const [editActOrder, setEditActOrder] = useState(1);
  const [editActRequired, setEditActRequired] = useState(true);
  const [editActConfig, setEditActConfig] = useState<Record<string, unknown> | null>(null);

  // Prerequisite state
  const [prereqNodeId, setPrereqNodeId] = useState('');
  const [prereqTargetId, setPrereqTargetId] = useState('');

  // Reward state
  const [rewardNodeId, setRewardNodeId] = useState('');
  const [rewardExp, setRewardExp] = useState(30);
  const [rewardCardId, setRewardCardId] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const list = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: () => api.get<Campaign[]>('admin/campaigns'),
  });

  const options = useQuery({
    queryKey: ['admin-campaign-options'],
    queryFn: () => api.get<OptionsData>('admin/campaigns/options'),
  });

  const detail = useQuery({
    queryKey: ['admin-release', selectedReleaseId],
    enabled: !!selectedReleaseId,
    queryFn: () => api.get<Detail>('admin/campaigns/releases/' + selectedReleaseId),
  });

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data ?? []).filter((c) => {
      if (!inScope(isOfficialGrade(c.grade?.code) && !isFixtureSlug(c.slug), scope)) return false;
      if (!q) return true;
      return (
        c.slug.toLowerCase().includes(q) ||
        c.releases.some((r) => r.title.toLowerCase().includes(q))
      );
    });
  }, [list.data, scope, search]);

  const activeCampaign = useMemo(
    () =>
      list.data?.find((c) => c.releases.some((r) => r.id === selectedReleaseId)) ?? null,
    [list.data, selectedReleaseId],
  );

  const activeGradeId = activeCampaign?.gradeId ?? '';

  const sortedGrades = useMemo(() => {
    const items = options.data?.grades ?? [];
    return [...items].sort((a, b) =>
      a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }),
    );
  }, [options.data?.grades]);

function extractLessonNumber(title: string): number | null {
  const m = title.match(/(?:^|\b)(?:bài|lesson)\s*(\d+)\b/i) ?? title.match(/^(\d+)\b/);
  return m ? parseInt(m[1], 10) : null;
}

  const filteredLessons = useMemo(() => {
    const items = options.data?.lessons ?? [];
    const targetGrade = lessonGradeFilter;
    const filtered = targetGrade
      ? items.filter((l) => l.lesson?.gradeId === targetGrade)
      : items;
    return [...filtered].sort((a, b) => {
      if (activeGradeId) {
        const aMatch = a.lesson?.gradeId === activeGradeId ? 0 : 1;
        const bMatch = b.lesson?.gradeId === activeGradeId ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      const numA = extractLessonNumber(a.slug ?? '') ?? extractLessonNumber(a.title);
      const numB = extractLessonNumber(b.slug ?? '') ?? extractLessonNumber(b.title);
      if (numA !== null && numB !== null && numA !== numB) {
        return numA - numB;
      }
      if (numA !== null && numB === null) return -1;
      if (numA === null && numB !== null) return 1;
      const titleCmp = a.title.localeCompare(b.title, 'vi', {
        numeric: true,
        sensitivity: 'base',
      });
      if (titleCmp !== 0) return titleCmp;
      return b.version - a.version;
    });
  }, [options.data?.lessons, activeGradeId, lessonGradeFilter]);

  const filteredQuizzes = useMemo(() => {
    const items = options.data?.quizzes ?? [];
    if (!lessonGradeFilter) return items;
    return items.filter((q) =>
      q.quiz?.lessons?.some((l) => l.lesson?.gradeId === lessonGradeFilter),
    );
  }, [options.data?.quizzes, lessonGradeFilter]);

  const filteredVideos = useMemo(() => {
    const items = options.data?.videos ?? [];
    if (!lessonGradeFilter) return items;
    return items.filter((v) => v.gradeId === lessonGradeFilter);
  }, [options.data?.videos, lessonGradeFilter]);

  async function mutate(
    fn: () => Promise<unknown>,
    successText = 'Đã lưu thay đổi',
  ): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      await list.refetch();
      if (selectedReleaseId) await detail.refetch();
      setMessage({ type: 'ok', text: successText });
      return true;
    } catch (e) {
      setMessage({
        type: 'err',
        text: e instanceof Error ? e.message : 'Thao tác thất bại',
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    const ok = await mutate(async () => {
      const created = await api.post<{ releases?: Release[] }>('admin/campaigns', {
        slug: slug.trim(),
        title: title.trim(),
        gradeId,
      });
      if (created?.releases?.[0]?.id) {
        setSelectedReleaseId(created.releases[0].id);
      }
    }, 'Đã tạo hành trình mới');
    if (ok) {
      setTitle('');
      setSlug('');
      setSlugEdited(false);
      setGradeId('');
      setShowCreate(false);
    }
  }

  async function handleAddNode(e: FormEvent) {
    e.preventDefault();
    if (!selectedReleaseId) return;
    const key = `${toSlug(nodeTitle) || 'node'}-${Date.now().toString(36).slice(-4)}`;
    const ok = await mutate(
      () =>
        api.post(`admin/campaigns/releases/${selectedReleaseId}/nodes`, {
          stableKey: key,
          title: nodeTitle.trim(),
          displayOrder: Number(nodeOrder),
          nodeType,
        }),
      'Đã thêm chặng mới',
    );
    if (ok) {
      setNodeTitle('');
      setShowAddNode(false);
    }
  }

  async function handleSaveNode(nodeId: string) {
    if (!selectedReleaseId || !editNodeTitle.trim()) return;
    const ok = await mutate(
      () =>
        api.patch(`admin/campaigns/releases/${selectedReleaseId}/nodes/${nodeId}`, {
          title: editNodeTitle.trim(),
          displayOrder: Number(editNodeOrder),
        }),
      'Đã cập nhật chặng',
    );
    if (ok) setEditingNodeId(null);
  }

  async function handleAddActivity(e: FormEvent, nodeId: string) {
    e.preventDefault();
    if (!selectedReleaseId) return;
    const key = `${toSlug(actTitle) || 'act'}-${Date.now().toString(36).slice(-4)}`;
    const payload: Record<string, unknown> = {
      nodeId,
      stableKey: key,
      title: actTitle.trim(),
      displayOrder: Number(actOrder),
      isRequired: actRequired,
      type: actType,
    };
    if ((actType === 'LESSON' || actType === 'QUIZ') && actRevisionId) {
      payload.revisionId = actRevisionId;
    }
    if (actType === 'VIDEO' && actVideoId) {
      payload.videoId = actVideoId;
    }
    if (isConfigActivityType(actType)) {
      const configErr = validateActivityConfig(actType, actConfig);
      if (configErr) {
        alert(configErr);
        return;
      }
      payload.config = actConfig;
    }
    const ok = await mutate(
      () => api.post(`admin/campaigns/releases/${selectedReleaseId}/activities`, payload),
      'Đã thêm hoạt động',
    );
    if (ok) {
      setAddingActivityNodeId(null);
      setActTitle('');
      setActRevisionId('');
      setActVideoId('');
      setActConfig({});
    }
  }

  async function handleSaveActivity(activityId: string, activityType?: string | null) {
    if (!selectedReleaseId || !editActTitle.trim()) return;
    const body: Record<string, unknown> = {
      title: editActTitle.trim(),
      displayOrder: Number(editActOrder),
      isRequired: editActRequired,
    };
    if (activityType && isConfigActivityType(activityType) && editActConfig) {
      const configErr = validateActivityConfig(activityType, editActConfig);
      if (configErr) {
        alert(configErr);
        return;
      }
      body.config = editActConfig;
    }
    const ok = await mutate(
      () =>
        api.patch(`admin/campaigns/releases/${selectedReleaseId}/activities/${activityId}`, body),
      'Đã cập nhật hoạt động',
    );
    if (ok) {
      setEditingActId(null);
      setEditActConfig(null);
    }
  }

  async function handleAddPrerequisite(e: FormEvent) {
    e.preventDefault();
    if (!selectedReleaseId || !prereqNodeId || !prereqTargetId) return;
    const ok = await mutate(
      () =>
        api.post(`admin/campaigns/releases/${selectedReleaseId}/prerequisites`, {
          nodeId: prereqNodeId,
          prerequisiteNodeId: prereqTargetId,
        }),
      'Đã thêm điều kiện mở khóa',
    );
    if (ok) {
      setPrereqNodeId('');
      setPrereqTargetId('');
    }
  }

  async function handleSaveReward(e: FormEvent) {
    e.preventDefault();
    if (!selectedReleaseId) return;
    const payload: Record<string, unknown> = { expAmount: Number(rewardExp) };
    if (rewardNodeId) payload.nodeId = rewardNodeId;
    if (rewardCardId) payload.cardId = rewardCardId;
    await mutate(
      () => api.post(`admin/campaigns/releases/${selectedReleaseId}/rewards`, payload),
      'Đã lưu phần thưởng',
    );
  }

  const isDraft = detail.data?.status === 'DRAFT';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="a15-video-head">
          <p>KHO NỘI DUNG / HÀNH TRÌNH</p>
          <h1 className="text-2xl font-bold">Quản lý hành trình</h1>
          <span>
            Xem, tạo mới và tùy biến các chặng học tập, hoạt động, điều kiện và phần thưởng.
          </span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowCreate((v) => !v)}
        >
          {showCreate ? 'Đóng form tạo' : '+ Tạo hành trình mới'}
        </button>
      </header>

      <AdminDataScope
        value={scope}
        onChange={(v) => {
          setScope(v);
          setSelectedReleaseId('');
          setGradeId('');
          setMessage(null);
        }}
      />

      {message && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-2 text-sm ${
            message.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {(list.isError || options.isError || detail.isError) && (
        <p role="alert" className="text-sm text-red-600">
          Không tải được dữ liệu hành trình. Vui lòng thử lại.
        </p>
      )}

      {showCreate && (
        <form onSubmit={handleCreateCampaign} className="card space-y-3 p-4">
          <h2 className="font-bold">Tạo hành trình mới (bản nháp đầu tiên)</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Tên hành trình *</span>
              <input
                className={inputCls}
                required
                placeholder="VD: Hành trình Lịch sử lớp 4"
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugEdited) setSlug(toSlug(val));
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Slug (chữ thường, dấu gạch ngang) *</span>
              <input
                className={inputCls}
                required
                pattern="[a-z0-9-]+"
                placeholder="hanh-trinh-lich-su-lop-4"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value);
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Khối lớp *</span>
              <select
                className={inputCls}
                required
                value={gradeId}
                onChange={(e) => setGradeId(e.target.value)}
              >
                <option value="">Chọn khối lớp...</option>
                {sortedGrades
                  .filter((g) => inScope(isOfficialGrade(g.code), scope))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnCls} onClick={() => setShowCreate(false)}>
              Hủy
            </button>
            <button disabled={busy} className="btn btn-primary btn-sm">
              Tạo hành trình
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* Left: Campaign & Release list */}
        <aside className="card space-y-3 p-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm">Danh sách hành trình ({filteredCampaigns.length})</h2>
          </div>
          <input
            type="search"
            className={inputCls}
            aria-label="Tìm hành trình"
            placeholder="Tìm theo tên hoặc slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {list.isLoading && <p className="text-sm text-muted">Đang tải hành trình...</p>}
          {!list.isLoading && filteredCampaigns.length === 0 && (
            <p className="text-sm text-muted">Chưa có hành trình nào trong phạm vi này.</p>
          )}
          <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
            {filteredCampaigns.map((c) => (
              <div key={c.id} className="rounded-lg border border-line p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm truncate" title={c.slug}>
                    {c.releases[0]?.title ?? c.slug}
                  </span>
                  {c.grade && (
                    <span className="shrink-0 rounded bg-muted/20 px-1.5 py-0.5 text-xs">
                      {c.grade.name}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted truncate">{c.slug}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {c.releases.map((r) => {
                    const active = r.id === selectedReleaseId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedReleaseId(r.id);
                          setEditingNodeId(null);
                          setAddingActivityNodeId(null);
                          setEditingActId(null);
                        }}
                        className={`rounded px-2 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-line hover:bg-muted/20'
                        }`}
                      >
                        v{r.version} · {r.status === 'PUBLISHED' ? 'Đã xuất bản' : 'Nháp'}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right: Release Builder */}
        <main className="space-y-4">
          {!selectedReleaseId && (
            <div className="card p-10 text-center text-muted">
              Chọn một phiên bản hành trình ở danh sách bên trái để xem và tùy biến cấu trúc.
            </div>
          )}

          {selectedReleaseId && detail.isLoading && (
            <div className="card p-8 text-center text-muted">Đang tải chi tiết hành trình...</div>
          )}

          {selectedReleaseId && detail.data && (
            <>
              {/* Release Header */}
              <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold">{detail.data.title}</h2>
                    <span className="rounded bg-muted/20 px-2 py-0.5 text-xs font-medium">
                      v{detail.data.version}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${
                        isDraft
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {isDraft ? 'Bản nháp (Có thể sửa)' : 'Đã xuất bản (Chỉ xem)'}
                    </span>
                  </div>
                  {activeCampaign && (
                    <p className="text-xs text-muted mt-0.5">
                      Slug: <code>{activeCampaign.slug}</code> ·{' '}
                      {activeCampaign.grade?.name ?? ''}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!isDraft && (
                    <button
                      type="button"
                      disabled={busy}
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        if (confirm('Tạo bản nháp mới từ phiên bản này để chỉnh sửa?')) {
                          void mutate(async () => {
                            const cloned = await api.post<{ id?: string }>(
                              `admin/campaigns/releases/${selectedReleaseId}/clone`,
                            );
                            if (cloned?.id) setSelectedReleaseId(cloned.id);
                          }, 'Đã tạo bản nháp mới');
                        }
                      }}
                    >
                      Sao chép thành bản nháp để sửa
                    </button>
                  )}
                  {isDraft && (
                    <button
                      type="button"
                      disabled={busy}
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        if (confirm('Xuất bản phiên bản này? Học sinh sẽ thấy phiên bản mới.')) {
                          void mutate(
                            () =>
                              api.post(
                                `admin/campaigns/releases/${selectedReleaseId}/publish`,
                              ),
                            'Đã xuất bản hành trình',
                          );
                        }
                      }}
                    >
                      Xuất bản (Publish)
                    </button>
                  )}
                </div>
              </section>

              {/* Nodes & Activities */}
              <section className="card space-y-4 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">
                    Các chặng học tập ({detail.data.nodes.length})
                  </h3>
                  {isDraft && (
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => {
                        setNodeOrder(detail.data!.nodes.length + 1);
                        setShowAddNode((v) => !v);
                      }}
                    >
                      {showAddNode ? 'Đóng' : '+ Thêm chặng'}
                    </button>
                  )}
                </div>

                {showAddNode && isDraft && (
                  <form
                    onSubmit={handleAddNode}
                    className="rounded-lg border border-line bg-muted/10 p-3 space-y-3"
                  >
                    <div className="grid gap-3 md:grid-cols-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium">Tên chặng *</span>
                        <input
                          className={inputCls}
                          required
                          placeholder="VD: Chặng 1 - Thời kỳ dựng nước"
                          value={nodeTitle}
                          onChange={(e) => setNodeTitle(e.target.value)}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-medium">Loại chặng</span>
                        <select
                          className={inputCls}
                          value={nodeType}
                          onChange={(e) =>
                            setNodeType(e.target.value as 'LEARNING' | 'CHALLENGE' | 'BOSS')
                          }
                        >
                          {NODE_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-medium">Thứ tự</span>
                        <input
                          type="number"
                          min={0}
                          className={inputCls}
                          value={nodeOrder}
                          onChange={(e) => setNodeOrder(Number(e.target.value))}
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className={btnCls}
                        onClick={() => setShowAddNode(false)}
                      >
                        Hủy
                      </button>
                      <button disabled={busy} className="btn btn-primary btn-sm">
                        Lưu chặng
                      </button>
                    </div>
                  </form>
                )}

                {detail.data.nodes.length === 0 && (
                  <p className="text-sm text-muted">
                    Chưa có chặng nào. Bấm &ldquo;+ Thêm chặng&rdquo; để bắt đầu.
                  </p>
                )}

                <div className="space-y-3">
                  {detail.data.nodes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-line p-4 space-y-3">
                      {editingNodeId === n.id ? (
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="flex-1 min-w-[200px] space-y-1">
                            <span className="text-xs font-medium">Tên chặng</span>
                            <input
                              className={inputCls}
                              value={editNodeTitle}
                              onChange={(e) => setEditNodeTitle(e.target.value)}
                            />
                          </label>
                          <label className="w-24 space-y-1">
                            <span className="text-xs font-medium">Thứ tự</span>
                            <input
                              type="number"
                              min={0}
                              className={inputCls}
                              value={editNodeOrder}
                              onChange={(e) => setEditNodeOrder(Number(e.target.value))}
                            />
                          </label>
                          <button
                            type="button"
                            disabled={busy}
                            className="btn btn-primary btn-sm"
                            onClick={() => void handleSaveNode(n.id)}
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            className={btnCls}
                            onClick={() => setEditingNodeId(null)}
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold">
                              Chặng {n.displayOrder}: {n.title}
                            </span>
                            {n.nodeType && (
                              <span className="rounded bg-muted/20 px-1.5 py-0.5 text-xs">
                                {n.nodeType}
                              </span>
                            )}
                          </div>
                          {isDraft && (
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                className={btnCls}
                                onClick={() => {
                                  setAddingActivityNodeId(
                                    addingActivityNodeId === n.id ? null : n.id,
                                  );
                                  setActOrder(n.activities.length + 1);
                                  setActTitle('');
                                  setActRevisionId('');
                                  setActVideoId('');
                                  setLessonGradeFilter(activeGradeId);
                                }}
                              >
                                + Thêm hoạt động
                              </button>
                              <button
                                type="button"
                                className={btnCls}
                                onClick={() => {
                                  setEditingNodeId(n.id);
                                  setEditNodeTitle(n.title);
                                  setEditNodeOrder(n.displayOrder);
                                }}
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                className={`${btnCls} text-red-600`}
                                onClick={() => {
                                  if (
                                    confirm(
                                      'Xóa chặng cùng toàn bộ hoạt động, điều kiện và thưởng liên quan?',
                                    )
                                  ) {
                                    void mutate(
                                      () =>
                                        api.delete(
                                          `admin/campaigns/releases/${selectedReleaseId}/nodes/${n.id}`,
                                        ),
                                      'Đã xóa chặng',
                                    );
                                  }
                                }}
                              >
                                Xóa
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Add Activity Form */}
                      {addingActivityNodeId === n.id && isDraft && (
                        <form
                          onSubmit={(e) => void handleAddActivity(e, n.id)}
                          className="rounded-lg border border-line bg-muted/10 p-3 space-y-3"
                        >
                          <div className="grid gap-3 md:grid-cols-2">
                            <label className="block space-y-1">
                              <span className="text-xs font-medium">Loại hoạt động</span>
                              <select
                                className={inputCls}
                                value={actType}
                                onChange={(e) => {
                                  const nextType = e.target.value;
                                  setActType(nextType);
                                  setActRevisionId('');
                                  setActVideoId('');
                                  if (isConfigActivityType(nextType)) {
                                    setActConfig(getDefaultActivityConfig(nextType));
                                  } else {
                                    setActConfig({});
                                  }
                                  setLessonGradeFilter(activeGradeId);
                                }}
                              >
                                {ACTIVITY_TYPES.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
                              <label className="block space-y-1">
                                <span className="text-xs font-medium">Lọc theo lớp</span>
                                <select
                                  className={inputCls}
                                  value={lessonGradeFilter}
                                  onChange={(e) => {
                                    setLessonGradeFilter(e.target.value);
                                    setActRevisionId('');
                                    setActVideoId('');
                                  }}
                                >
                                  <option value="">Tất cả lớp</option>
                                  {sortedGrades
                                    .filter((g) => inScope(isOfficialGrade(g.code), scope))
                                    .map((g) => (
                                      <option key={g.id} value={g.id}>
                                        {g.name}
                                      </option>
                                    ))}
                                </select>
                              </label>

                              {actType === 'LESSON' && (
                                <label className="block space-y-1">
                                  <span className="text-xs font-medium">Chọn bài học đã xuất bản *</span>
                                  <select
                                    className={inputCls}
                                    required
                                    value={actRevisionId}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setActRevisionId(val);
                                      const found = filteredLessons.find((l) => l.id === val);
                                      if (found && !actTitle) setActTitle(found.title);
                                    }}
                                  >
                                    <option value="">
                                      {filteredLessons.length === 0
                                        ? 'Chưa có bài học cho lớp này'
                                        : 'Chọn bài học...'}
                                    </option>
                                    {filteredLessons.map((l) => (
                                      <option key={l.id} value={l.id}>
                                        {!lessonGradeFilter && l.lesson?.gradeName
                                          ? `[${l.lesson.gradeName}] `
                                          : ''}
                                        {l.title} (v{l.version})
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}

                              {actType === 'QUIZ' && (
                                <label className="block space-y-1">
                                  <span className="text-xs font-medium">Chọn bài kiểm tra đã xuất bản *</span>
                                  <select
                                    className={inputCls}
                                    required
                                    value={actRevisionId}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setActRevisionId(val);
                                      const found = filteredQuizzes.find((q) => q.id === val);
                                      if (found && !actTitle) setActTitle(found.title);
                                    }}
                                  >
                                    <option value="">
                                      {filteredQuizzes.length === 0
                                        ? 'Chưa có quiz đã xuất bản cho lớp này'
                                        : 'Chọn quiz...'}
                                    </option>
                                    {filteredQuizzes.map((q) => (
                                      <option key={q.id} value={q.id}>
                                        {q.title} (v{q.version})
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}

                              {actType === 'VIDEO' && (
                                <label className="block space-y-1">
                                  <span className="text-xs font-medium">Chọn video đã xuất bản *</span>
                                  <select
                                    className={inputCls}
                                    required
                                    value={actVideoId}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setActVideoId(val);
                                      const found = filteredVideos.find((v) => v.id === val);
                                      if (found && !actTitle) setActTitle(found.title);
                                    }}
                                  >
                                    <option value="">
                                      {filteredVideos.length === 0
                                        ? 'Chưa có video đã xuất bản cho lớp này'
                                        : 'Chọn video...'}
                                    </option>
                                    {filteredVideos.map((v) => (
                                      <option key={v.id} value={v.id}>
                                        {v.title}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}
                            </div>
                          </div>

                          {isConfigActivityType(actType) && (
                            <ActivityConfigEditor
                              activityType={actType}
                              value={actConfig}
                              onChange={setActConfig}
                            />
                          )}

                          <div className="grid gap-3 md:grid-cols-[1fr_100px_auto] items-end">
                            <label className="block space-y-1">
                              <span className="text-xs font-medium">Tên hiển thị *</span>
                              <input
                                className={inputCls}
                                required
                                placeholder="Tên hoạt động..."
                                value={actTitle}
                                onChange={(e) => setActTitle(e.target.value)}
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-xs font-medium">Thứ tự</span>
                              <input
                                type="number"
                                min={0}
                                className={inputCls}
                                value={actOrder}
                                onChange={(e) => setActOrder(Number(e.target.value))}
                              />
                            </label>
                            <label className="flex items-center gap-2 pb-2 text-sm">
                              <input
                                type="checkbox"
                                checked={actRequired}
                                onChange={(e) => setActRequired(e.target.checked)}
                              />
                              Bắt buộc
                            </label>
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              className={btnCls}
                              onClick={() => setAddingActivityNodeId(null)}
                            >
                              Hủy
                            </button>
                            <button disabled={busy} className="btn btn-primary btn-sm">
                              Thêm hoạt động
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Activities List */}
                      {n.activities.length > 0 && (
                        <div className="divide-y divide-line border-t border-line pt-2">
                          {n.activities.map((a) => (
                            <div key={a.id} className="py-2">
                              {editingActId === a.id ? (
                                <div className="space-y-3">
                                  <div className="flex flex-wrap items-end gap-2">
                                    <input
                                      className={`${inputCls} flex-1 min-w-[180px]`}
                                      value={editActTitle}
                                      onChange={(e) => setEditActTitle(e.target.value)}
                                    />
                                    <input
                                      type="number"
                                      min={0}
                                      className={`${inputCls} w-20`}
                                      value={editActOrder}
                                      onChange={(e) => setEditActOrder(Number(e.target.value))}
                                    />
                                    <label className="flex items-center gap-1.5 text-sm pb-1.5">
                                      <input
                                        type="checkbox"
                                        checked={editActRequired}
                                        onChange={(e) => setEditActRequired(e.target.checked)}
                                      />
                                      Bắt buộc
                                    </label>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      className="btn btn-primary btn-sm"
                                      onClick={() => void handleSaveActivity(a.id, a.type)}
                                    >
                                      Lưu
                                    </button>
                                    <button
                                      type="button"
                                      className={btnCls}
                                      onClick={() => {
                                        setEditingActId(null);
                                        setEditActConfig(null);
                                      }}
                                    >
                                      Hủy
                                    </button>
                                  </div>
                                  {a.type && isConfigActivityType(a.type) && editActConfig && (
                                    <ActivityConfigEditor
                                      activityType={a.type}
                                      value={editActConfig}
                                      onChange={setEditActConfig}
                                    />
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">
                                      {a.displayOrder}. {a.title}
                                    </span>
                                    {a.type && (
                                      <span className="rounded bg-muted/20 px-1.5 py-0.5 text-xs">
                                        {a.type}
                                      </span>
                                    )}
                                    <span
                                      className={`text-xs ${
                                        a.isRequired ? 'text-amber-600' : 'text-muted'
                                      }`}
                                    >
                                      {a.isRequired ? 'Bắt buộc' : 'Tùy chọn'}
                                    </span>
                                  </div>
                                  {isDraft && (
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        className={btnCls}
                                        onClick={() => {
                                          setEditingActId(a.id);
                                          setEditActTitle(a.title);
                                          setEditActOrder(a.displayOrder);
                                          setEditActRequired(a.isRequired);
                                          if (a.type && isConfigActivityType(a.type)) {
                                            const raw = (a as { config?: unknown }).config;
                                            setEditActConfig(
                                              raw && typeof raw === 'object' && !Array.isArray(raw)
                                                ? (raw as Record<string, unknown>)
                                                : getDefaultActivityConfig(a.type),
                                            );
                                          } else {
                                            setEditActConfig(null);
                                          }
                                        }}
                                      >
                                        Sửa
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        className={`${btnCls} text-red-600`}
                                        onClick={() => {
                                          if (confirm('Xóa hoạt động này?')) {
                                            void mutate(
                                              () =>
                                                api.delete(
                                                  `admin/campaigns/releases/${selectedReleaseId}/activities/${a.id}`,
                                                ),
                                              'Đã xóa hoạt động',
                                            );
                                          }
                                        }}
                                      >
                                        Xóa
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Prerequisites & Rewards */}
              {isDraft && (
                <div className="grid gap-4 md:grid-cols-2">
                  <form onSubmit={handleAddPrerequisite} className="card space-y-3 p-4">
                    <h3 className="font-bold text-sm">Điều kiện mở khóa chặng</h3>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Chặng cần mở khóa</span>
                      <select
                        className={inputCls}
                        required
                        value={prereqNodeId}
                        onChange={(e) => setPrereqNodeId(e.target.value)}
                      >
                        <option value="">Chọn chặng...</option>
                        {detail.data.nodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            Chặng {n.displayOrder}: {n.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Phải hoàn thành trước</span>
                      <select
                        className={inputCls}
                        required
                        value={prereqTargetId}
                        onChange={(e) => setPrereqTargetId(e.target.value)}
                      >
                        <option value="">Chọn chặng tiên quyết...</option>
                        {detail.data.nodes
                          .filter((n) => n.id !== prereqNodeId)
                          .map((n) => (
                            <option key={n.id} value={n.id}>
                              Chặng {n.displayOrder}: {n.title}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button disabled={busy} className="btn btn-primary btn-sm">
                      Thêm điều kiện
                    </button>
                  </form>

                  <form onSubmit={handleSaveReward} className="card space-y-3 p-4">
                    <h3 className="font-bold text-sm">Phần thưởng hoàn thành</h3>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Áp dụng cho</span>
                      <select
                        className={inputCls}
                        value={rewardNodeId}
                        onChange={(e) => setRewardNodeId(e.target.value)}
                      >
                        <option value="">Toàn bộ hành trình</option>
                        {detail.data.nodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            Chặng {n.displayOrder}: {n.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid gap-3 grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium">Điểm EXP</span>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          className={inputCls}
                          value={rewardExp}
                          onChange={(e) => setRewardExp(Number(e.target.value))}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-medium">Thẻ lịch sử (tùy chọn)</span>
                        <select
                          className={inputCls}
                          value={rewardCardId}
                          onChange={(e) => setRewardCardId(e.target.value)}
                        >
                          <option value="">Không tặng thẻ</option>
                          {options.data?.cards.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <button disabled={busy} className="btn btn-primary btn-sm">
                      Lưu phần thưởng
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
