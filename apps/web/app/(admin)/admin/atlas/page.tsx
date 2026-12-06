'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Clock,
  GitBranch,
  Layers,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AtlasEntryMode,
  AtlasKind,
  AtlasRelationKind,
} from '@history-learning/shared';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  atlasAdminApi,
  type AdminAtlasData,
  type AdminAtlasEntryItem,
  type AdminAtlasFamilyTreeItem,
  type AdminAtlasRelationItem,
  type AdminAtlasSceneItem,
  type AdminAtlasTaxonomyTarget,
} from '@/features/atlas/api';
import { useAdminAtlas, useAtlasAdminMutation } from '@/features/atlas/hooks';

type TabKey = 'entries' | 'relations' | 'trees' | 'scenes' | 'aliases';

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { key: 'entries', label: 'Mốc niên biểu', icon: Clock },
  { key: 'relations', label: 'Quan hệ nhân vật', icon: Users },
  { key: 'trees', label: 'Cây phả hệ', icon: GitBranch },
  { key: 'scenes', label: 'Bối cảnh nền', icon: Layers },
  { key: 'aliases', label: 'Tên gọi khác', icon: Link2 },
];

const MODE_LABELS: Record<AtlasEntryMode, string> = {
  ancient: 'Sơ đồ triều đại',
  modern: 'Lịch sử hiện đại',
  events: 'Sự kiện lịch sử',
};

const RELATION_LABELS: Record<AtlasRelationKind, string> = {
  family: 'Gia đình',
  succession: 'Kế vị',
  service: 'Vua – tướng / mưu sĩ',
  event: 'Hoạt động lịch sử',
};

const inputCls =
  'w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-seal';

function formatYear(y: number) {
  return y < 0 ? `${-y} TCN` : String(y);
}

function getErrMsg(err: unknown) {
  return err instanceof Error ? err.message : 'Thao tác thất bại';
}

export default function AtlasAdminPage() {
  const { data, isLoading, isError, refetch } = useAdminAtlas();
  const [tab, setTab] = useState<TabKey>('entries');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-ink">Quản lý Historical Atlas</h1>
          <p className="text-sm text-muted">
            Liên kết trực tiếp với Nhân vật, Sự kiện, Thời kỳ trong CMS. Ảnh chân dung nhân vật
            quản lý tại{' '}
            <Link href="/admin/characters" className="text-seal underline">
              Nhân vật
            </Link>
            .
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void refetch()}>
          <RefreshCw size={14} className="mr-1.5" />
          Tải lại
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-seal text-paper shadow-sm'
                  : 'bg-surface border border-line text-ink-soft hover:bg-paper'
              }`}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {isLoading && <p className="text-sm text-muted">Đang tải dữ liệu Atlas...</p>}
      {isError && !isLoading && (
        <p role="alert" className="text-sm text-danger">
          Không tải được dữ liệu Atlas. Vui lòng thử lại.
        </p>
      )}

      {data && tab === 'entries' && (
        <EntriesTab
          entries={data.entries}
          characters={data.characters}
          periods={data.periods}
          events={data.events}
        />
      )}
      {data && tab === 'relations' && (
        <RelationsTab relations={data.relations} characters={data.characters} />
      )}
      {data && tab === 'trees' && <FamilyTreesTab trees={data.familyTrees} />}
      {data && tab === 'scenes' && <ScenesTab scenes={data.scenes} />}
      {data && tab === 'aliases' && <AliasesTab data={data} />}
    </div>
  );
}

/* ─────────────────────────── 1. ENTRIES TAB ─────────────────────────── */

function EntriesTab({
  entries,
  characters,
  periods,
  events,
}: {
  entries: AdminAtlasEntryItem[];
  characters: AdminAtlasTaxonomyTarget[];
  periods: AdminAtlasTaxonomyTarget[];
  events: AdminAtlasTaxonomyTarget[];
}) {
  const [filterMode, setFilterMode] = useState<'all' | AtlasEntryMode>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mode, setMode] = useState<AtlasEntryMode>('ancient');
  const [name, setName] = useState('');
  const [startYear, setStartYear] = useState('1009');
  const [endYear, setEndYear] = useState('1225');
  const [lane, setLane] = useState('0');
  const [role, setRole] = useState('Triều đại');
  const [description, setDescription] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [eventId, setEventId] = useState('');
  const [characterIds, setCharacterIds] = useState<string[]>([]);
  const [peopleText, setPeopleText] = useState('');
  const [image, setImage] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');

  const createMut = useAtlasAdminMutation(atlasAdminApi.createEntry);
  const updateMut = useAtlasAdminMutation(
    ({ id, dto }: { id: string; dto: Parameters<typeof atlasAdminApi.updateEntry>[1] }) =>
      atlasAdminApi.updateEntry(id, dto),
  );
  const deleteMut = useAtlasAdminMutation(atlasAdminApi.deleteEntry);

  const charNameById = new Map(characters.map((c) => [c.id, c.name]));

  const resetForm = () => {
    setEditingId(null);
    setMode('ancient');
    setName('');
    setStartYear('1009');
    setEndYear('1225');
    setLane('0');
    setRole('Triều đại');
    setDescription('');
    setPeriodId('');
    setEventId('');
    setCharacterIds([]);
    setPeopleText('');
    setImage('');
    setDisplayOrder('0');
  };

  const startEdit = (item: AdminAtlasEntryItem) => {
    setEditingId(item.id);
    setMode(item.mode);
    setName(item.name);
    setStartYear(String(item.startYear));
    setEndYear(String(item.endYear));
    setLane(String(item.lane));
    setRole(item.role);
    setDescription(item.description);
    setPeriodId(item.periodId ?? '');
    setEventId(item.eventId ?? '');
    setCharacterIds(item.characterIds ?? []);
    setPeopleText(item.people.join(', '));
    setImage(item.image ?? '');
    setDisplayOrder(String(item.displayOrder));
  };

  const toggleCharacter = (id: string) => {
    setCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dto = {
      mode,
      name: name.trim(),
      startYear: Number(startYear),
      endYear: Number(endYear),
      lane: Number(lane),
      role: role.trim(),
      description: description.trim(),
      periodId: periodId || null,
      eventId: eventId || null,
      characterIds,
      people: peopleText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      image: image.trim() ? image.trim() : null,
      displayOrder: Number(displayOrder),
    };
    try {
      if (editingId) {
        await updateMut.mutateAsync({ id: editingId, dto });
        toast.success('Đã cập nhật mốc niên biểu');
      } else {
        await createMut.mutateAsync(dto);
        toast.success('Đã thêm mốc niên biểu');
      }
      resetForm();
    } catch (err) {
      toast.error(getErrMsg(err));
    }
  };

  const handleDelete = async (item: AdminAtlasEntryItem) => {
    if (!confirm(`Xóa mốc "${item.name}"?`)) return;
    try {
      await deleteMut.mutateAsync(item.id);
      toast.success('Đã xóa mốc niên biểu');
      if (editingId === item.id) resetForm();
    } catch (err) {
      toast.error(getErrMsg(err));
    }
  };

  const visible =
    filterMode === 'all' ? entries : entries.filter((item) => item.mode === filterMode);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-1 h-fit">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            {editingId ? 'Sửa mốc niên biểu' : 'Thêm mốc niên biểu'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Chế độ sơ đồ</label>
              <select
                className={inputCls}
                value={mode}
                onChange={(e) => setMode(e.target.value as AtlasEntryMode)}
              >
                <option value="ancient">Sơ đồ triều đại</option>
                <option value="modern">Lịch sử hiện đại</option>
                <option value="events">Sự kiện lịch sử</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tên mốc</label>
              <input
                className={inputCls}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Năm bắt đầu</label>
                <input
                  type="number"
                  className={inputCls}
                  required
                  value={startYear}
                  onChange={(e) => setStartYear(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Năm kết thúc</label>
                <input
                  type="number"
                  className={inputCls}
                  required
                  value={endYear}
                  onChange={(e) => setEndYear(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Phân loại</label>
                <input
                  className={inputCls}
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Hàng (lane)</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  className={inputCls}
                  value={lane}
                  onChange={(e) => setLane(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Thứ tự</label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Gắn Thời kỳ CMS</label>
                <select
                  className={inputCls}
                  value={periodId}
                  onChange={(e) => setPeriodId(e.target.value)}
                >
                  <option value="">Không gắn</option>
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Gắn Sự kiện CMS</label>
                <select
                  className={inputCls}
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                >
                  <option value="">Không gắn</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Nhân vật liên kết từ CMS ({characterIds.length} đã chọn)
              </label>
              <div className="max-h-32 overflow-y-auto rounded-md border border-line bg-paper p-2 space-y-1">
                {characters.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={characterIds.includes(c.id)}
                      onChange={() => toggleCharacter(c.id)}
                    />
                    <span>{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Tên nhân vật bổ sung ngoài CMS (nếu có)
              </label>
              <input
                className={inputCls}
                placeholder="Nguyễn Văn Linh"
                value={peopleText}
                onChange={(e) => setPeopleText(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Mô tả</label>
              <textarea
                rows={3}
                className={inputCls}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Ảnh minh họa riêng (để trống sẽ lấy ảnh của Sự kiện CMS)
              </label>
              <input
                className={inputCls}
                placeholder="/history/illustrations/..."
                value={image}
                onChange={(e) => setImage(e.target.value)}
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={createMut.isPending || updateMut.isPending}
              >
                <Plus size={14} className="mr-1" />
                {editingId ? 'Lưu cập nhật' : 'Thêm mới'}
              </Button>
              {editingId && (
                <Button type="button" variant="secondary" size="sm" onClick={resetForm}>
                  Hủy
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-lg font-serif">Danh sách mốc ({visible.length})</CardTitle>
          <select
            aria-label="Lọc theo chế độ"
            className="rounded-md border border-line bg-surface px-3 py-1.5 text-sm"
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as 'all' | AtlasEntryMode)}
          >
            <option value="all">Tất cả chế độ</option>
            <option value="ancient">Sơ đồ triều đại</option>
            <option value="modern">Lịch sử hiện đại</option>
            <option value="events">Sự kiện lịch sử</option>
          </select>
        </CardHeader>
        <CardContent className="space-y-2 max-h-[760px] overflow-y-auto">
          {visible.map((item) => {
            const linkedNames = item.characterIds
              .map((cid) => charNameById.get(cid))
              .filter(Boolean) as string[];
            const displayPeople = Array.from(new Set([...linkedNames, ...item.people]));

            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-line bg-paper p-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-ink">{item.name}</span>
                    <Badge variant="neutral">{MODE_LABELS[item.mode]}</Badge>
                    <Badge variant="warning">{item.role}</Badge>
                    {(item.periodId || item.eventId) && (
                      <Badge variant="success">Đã liên kết CMS</Badge>
                    )}
                    <span className="text-xs text-muted">
                      {formatYear(item.startYear)}
                      {item.endYear !== item.startYear ? ` – ${formatYear(item.endYear)}` : ''} · lane{' '}
                      {item.lane}
                    </span>
                  </div>
                  <p className="text-xs text-muted line-clamp-2">{item.description}</p>
                  {displayPeople.length > 0 && (
                    <p className="text-xs text-ink-soft">Nhân vật: {displayPeople.join(' · ')}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => startEdit(item)} aria-label="Sửa">
                    <Pencil size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleDelete(item)}
                    aria-label="Xóa"
                  >
                    <Trash2 size={14} className="text-danger" />
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

/* ─────────────────────────── 2. RELATIONS TAB ─────────────────────────── */

function RelationsTab({
  relations,
  characters,
}: {
  relations: AdminAtlasRelationItem[];
  characters: AdminAtlasTaxonomyTarget[];
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fromCharacterId, setFromCharacterId] = useState('');
  const [toCharacterId, setToCharacterId] = useState('');
  const [fromName, setFromName] = useState('');
  const [toName, setToName] = useState('');
  const [kind, setKind] = useState<AtlasRelationKind>('family');
  const [label, setLabel] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');

  const createMut = useAtlasAdminMutation(atlasAdminApi.createRelation);
  const updateMut = useAtlasAdminMutation(
    ({ id, dto }: { id: string; dto: Parameters<typeof atlasAdminApi.updateRelation>[1] }) =>
      atlasAdminApi.updateRelation(id, dto),
  );
  const deleteMut = useAtlasAdminMutation(atlasAdminApi.deleteRelation);

  const charMap = new Map(characters.map((c) => [c.id, c.name]));

  const reset = () => {
    setEditingId(null);
    setFromCharacterId('');
    setToCharacterId('');
    setFromName('');
    setToName('');
    setKind('family');
    setLabel('');
    setDisplayOrder('0');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedFromName = (fromCharacterId ? charMap.get(fromCharacterId) : undefined) ?? fromName.trim();
    const resolvedToName = (toCharacterId ? charMap.get(toCharacterId) : undefined) ?? toName.trim();
    const dto = {
      fromName: resolvedFromName,
      toName: resolvedToName,
      fromCharacterId: fromCharacterId || null,
      toCharacterId: toCharacterId || null,
      kind,
      label: label.trim(),
      displayOrder: Number(displayOrder),
    };
    try {
      if (editingId) {
        await updateMut.mutateAsync({ id: editingId, dto });
        toast.success('Đã cập nhật quan hệ');
      } else {
        await createMut.mutateAsync(dto);
        toast.success('Đã thêm quan hệ');
      }
      reset();
    } catch (err) {
      toast.error(getErrMsg(err));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            {editingId ? 'Sửa quan hệ nhân vật' : 'Thêm quan hệ nhân vật'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Nhân vật nguồn (CMS)</label>
              <select
                className={inputCls}
                value={fromCharacterId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setFromCharacterId(cid);
                  if (cid && charMap.get(cid)) setFromName(charMap.get(cid)!);
                }}
              >
                <option value="">Chọn nhân vật hoặc nhập tay bên dưới</option>
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tên hiển thị nguồn</label>
              <input
                className={inputCls}
                required
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Nhân vật đích (CMS)</label>
              <select
                className={inputCls}
                value={toCharacterId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setToCharacterId(cid);
                  if (cid && charMap.get(cid)) setToName(charMap.get(cid)!);
                }}
              >
                <option value="">Chọn nhân vật hoặc nhập tay bên dưới</option>
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tên hiển thị đích</label>
              <input
                className={inputCls}
                required
                value={toName}
                onChange={(e) => setToName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Loại quan hệ</label>
              <select
                className={inputCls}
                value={kind}
                onChange={(e) => setKind(e.target.value as AtlasRelationKind)}
              >
                {Object.entries(RELATION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Nhãn mô tả</label>
              <input
                className={inputCls}
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Thứ tự</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="submit" variant="primary" size="sm">
                <Plus size={14} className="mr-1" />
                {editingId ? 'Lưu cập nhật' : 'Thêm mới'}
              </Button>
              {editingId && (
                <Button type="button" variant="secondary" size="sm" onClick={reset}>
                  Hủy
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            Danh sách quan hệ ({relations.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {relations.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper p-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-ink">
                    {r.fromName} → {r.toName}
                  </span>
                  <Badge variant="warning">{RELATION_LABELS[r.kind]}</Badge>
                  {r.fromCharacterId && r.toCharacterId && (
                    <Badge variant="success">Đã liên kết CMS</Badge>
                  )}
                </div>
                <p className="text-xs text-muted">{r.label}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(r.id);
                    setFromCharacterId(r.fromCharacterId ?? '');
                    setToCharacterId(r.toCharacterId ?? '');
                    setFromName(r.fromName);
                    setToName(r.toName);
                    setKind(r.kind);
                    setLabel(r.label);
                    setDisplayOrder(String(r.displayOrder));
                  }}
                >
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (!confirm(`Xóa quan hệ ${r.fromName} → ${r.toName}?`)) return;
                    try {
                      await deleteMut.mutateAsync(r.id);
                      toast.success('Đã xóa quan hệ');
                    } catch (err) {
                      toast.error(getErrMsg(err));
                    }
                  }}
                >
                  <Trash2 size={14} className="text-danger" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ─────────────────────────── 3. FAMILY TREES TAB ─────────────────────────── */

function FamilyTreesTab({ trees }: { trees: AdminAtlasFamilyTreeItem[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [matchText, setMatchText] = useState('');
  const [rootJson, setRootJson] = useState(
    JSON.stringify({ name: 'Tổ tiên', title: 'Danh xưng', years: '1200–1260', children: [] }, null, 2),
  );
  const [displayOrder, setDisplayOrder] = useState('0');

  const createMut = useAtlasAdminMutation(atlasAdminApi.createFamilyTree);
  const updateMut = useAtlasAdminMutation(
    ({ id, dto }: { id: string; dto: Parameters<typeof atlasAdminApi.updateFamilyTree>[1] }) =>
      atlasAdminApi.updateFamilyTree(id, dto),
  );
  const deleteMut = useAtlasAdminMutation(atlasAdminApi.deleteFamilyTree);

  const reset = () => {
    setEditingId(null);
    setSlug('');
    setTitle('');
    setMatchText('');
    setRootJson(
      JSON.stringify({ name: 'Tổ tiên', title: 'Danh xưng', years: '1200–1260', children: [] }, null, 2),
    );
    setDisplayOrder('0');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsedRoot: AdminAtlasFamilyTreeItem['root'];
    try {
      parsedRoot = JSON.parse(rootJson);
    } catch {
      toast.error('Cấu trúc JSON cây phả hệ không hợp lệ');
      return;
    }

    const dto = {
      slug: slug.trim(),
      title: title.trim(),
      matchPeople: matchText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      root: parsedRoot,
      displayOrder: Number(displayOrder),
    };

    try {
      if (editingId) {
        await updateMut.mutateAsync({ id: editingId, dto });
        toast.success('Đã cập nhật cây phả hệ');
      } else {
        await createMut.mutateAsync(dto);
        toast.success('Đã thêm cây phả hệ');
      }
      reset();
    } catch (err) {
      toast.error(getErrMsg(err));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            {editingId ? 'Sửa cây phả hệ' : 'Thêm cây phả hệ'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Slug</label>
              <input
                className={inputCls}
                required
                placeholder="pha-he-nha-ly"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tiêu đề</label>
              <input
                className={inputCls}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Nhân vật kích hoạt hiển thị (cách nhau dấu phẩy)
              </label>
              <input
                className={inputCls}
                required
                placeholder="Trần Nhân Tông, Trần Hưng Đạo"
                value={matchText}
                onChange={(e) => setMatchText(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Thứ tự</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Cấu trúc cây (JSON)</label>
              <textarea
                rows={10}
                className={`${inputCls} font-mono text-xs`}
                required
                value={rootJson}
                onChange={(e) => setRootJson(e.target.value)}
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="submit" variant="primary" size="sm">
                <Plus size={14} className="mr-1" />
                {editingId ? 'Lưu cập nhật' : 'Thêm mới'}
              </Button>
              {editingId && (
                <Button type="button" variant="secondary" size="sm" onClick={reset}>
                  Hủy
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            Danh sách cây phả hệ ({trees.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {trees.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-line bg-paper p-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-ink">{t.title}</span>
                  <Badge variant="neutral">{t.slug}</Badge>
                </div>
                <p className="text-xs text-muted">Khớp: {t.matchPeople.join(', ')}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(t.id);
                    setSlug(t.slug);
                    setTitle(t.title);
                    setMatchText(t.matchPeople.join(', '));
                    setRootJson(JSON.stringify(t.root, null, 2));
                    setDisplayOrder(String(t.displayOrder));
                  }}
                >
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (!confirm(`Xóa cây phả hệ "${t.title}"?`)) return;
                    try {
                      await deleteMut.mutateAsync(t.id);
                      toast.success('Đã xóa cây phả hệ');
                    } catch (err) {
                      toast.error(getErrMsg(err));
                    }
                  }}
                >
                  <Trash2 size={14} className="text-danger" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ─────────────────────────── 4. SCENES TAB ─────────────────────────── */

function ScenesTab({ scenes }: { scenes: AdminAtlasSceneItem[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [endYear, setEndYear] = useState('1400');
  const [title, setTitle] = useState('');
  const [color, setColor] = useState('#718b67');
  const [image, setImage] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');

  const createMut = useAtlasAdminMutation(atlasAdminApi.createScene);
  const updateMut = useAtlasAdminMutation(
    ({ id, dto }: { id: string; dto: Parameters<typeof atlasAdminApi.updateScene>[1] }) =>
      atlasAdminApi.updateScene(id, dto),
  );
  const deleteMut = useAtlasAdminMutation(atlasAdminApi.deleteScene);

  const reset = () => {
    setEditingId(null);
    setEndYear('1400');
    setTitle('');
    setColor('#718b67');
    setImage('');
    setDisplayOrder('0');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dto = {
      endYear: Number(endYear),
      title: title.trim(),
      color: color.trim(),
      image: image.trim() ? image.trim() : null,
      displayOrder: Number(displayOrder),
    };
    try {
      if (editingId) {
        await updateMut.mutateAsync({ id: editingId, dto });
        toast.success('Đã cập nhật bối cảnh');
      } else {
        await createMut.mutateAsync(dto);
        toast.success('Đã thêm bối cảnh');
      }
      reset();
    } catch (err) {
      toast.error(getErrMsg(err));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            {editingId ? 'Sửa bối cảnh nền' : 'Thêm bối cảnh nền'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tiêu đề bối cảnh</label>
              <input
                className={inputCls}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Mốc năm kết thúc</label>
                <input
                  type="number"
                  className={inputCls}
                  required
                  value={endYear}
                  onChange={(e) => setEndYear(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Thứ tự</label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Màu chủ đạo (Hex)</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-9 w-12 rounded border border-line cursor-pointer"
                />
                <input
                  className={inputCls}
                  required
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Ảnh nền (URL)</label>
              <input
                className={inputCls}
                value={image}
                onChange={(e) => setImage(e.target.value)}
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="submit" variant="primary" size="sm">
                <Plus size={14} className="mr-1" />
                {editingId ? 'Lưu cập nhật' : 'Thêm mới'}
              </Button>
              {editingId && (
                <Button type="button" variant="secondary" size="sm" onClick={reset}>
                  Hủy
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg font-serif">Danh sách bối cảnh ({scenes.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {scenes.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper p-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className="h-8 w-8 rounded border border-line shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <div>
                  <div className="font-semibold text-ink">{s.title}</div>
                  <div className="text-xs text-muted">
                    Đến năm {formatYear(s.endYear)} · {s.color}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(s.id);
                    setEndYear(String(s.endYear));
                    setTitle(s.title);
                    setColor(s.color);
                    setImage(s.image ?? '');
                    setDisplayOrder(String(s.displayOrder));
                  }}
                >
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (!confirm(`Xóa bối cảnh "${s.title}"?`)) return;
                    try {
                      await deleteMut.mutateAsync(s.id);
                      toast.success('Đã xóa bối cảnh');
                    } catch (err) {
                      toast.error(getErrMsg(err));
                    }
                  }}
                >
                  <Trash2 size={14} className="text-danger" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ─────────────────────────── 5. ALIASES TAB ─────────────────────────── */

function AliasesTab({ data }: { data: AdminAtlasData }) {
  const [kind, setKind] = useState<AtlasKind>('character');
  const [name, setName] = useState('');
  const [targetId, setTargetId] = useState('');
  const [enabled, setEnabled] = useState(true);

  const upsertMut = useAtlasAdminMutation(atlasAdminApi.upsertAlias);
  const deleteMut = useAtlasAdminMutation(atlasAdminApi.deleteAlias);

  const targets =
    data[kind === 'character' ? 'characters' : kind === 'event' ? 'events' : 'periods'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertMut.mutateAsync({ kind, name: name.trim(), targetId, enabled });
      toast.success('Đã lưu ánh xạ');
      setName('');
      setTargetId('');
    } catch (err) {
      toast.error(getErrMsg(err));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-lg font-serif">Ánh xạ tên gọi khác</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Loại hồ sơ</label>
              <select
                className={inputCls}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as AtlasKind);
                  setTargetId('');
                }}
              >
                <option value="character">Nhân vật</option>
                <option value="event">Sự kiện</option>
                <option value="period">Thời kỳ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Tên gọi khác</label>
              <input
                className={inputCls}
                required
                maxLength={160}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Hồ sơ chính thức</label>
              <select
                className={inputCls}
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <option value="">Chọn hồ sơ</option>
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.slug})
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              Bật ánh xạ
            </label>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={upsertMut.isPending || !targetId}
            >
              Lưu ánh xạ
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg font-serif">
            Ánh xạ quản trị ({data.overrides.length}) & Mặc định
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            {data.overrides.map((a) => (
              <div
                key={a.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper p-3"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-ink">{a.name}</span>
                  <Badge variant={a.enabled ? 'success' : 'neutral'}>
                    {a.enabled ? 'Bật' : 'Tắt'}
                  </Badge>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setKind(a.kind);
                      setName(a.name);
                      setTargetId(a.targetId);
                      setEnabled(a.enabled);
                    }}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      if (!confirm(`Xóa ánh xạ "${a.name}"?`)) return;
                      try {
                        await deleteMut.mutateAsync(a.key);
                        toast.success('Đã xóa ánh xạ');
                      } catch (err) {
                        toast.error(getErrMsg(err));
                      }
                    }}
                  >
                    <Trash2 size={14} className="text-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-line pt-3">
            <h3 className="text-sm font-semibold text-ink mb-2">Ánh xạ mặc định (hệ thống)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-muted">
              {Object.entries(data.defaults).map(([k, slug]) => (
                <div key={k} className="rounded bg-paper px-2.5 py-1.5 border border-line/60">
                  {k} → <span className="font-mono text-ink">{slug}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
