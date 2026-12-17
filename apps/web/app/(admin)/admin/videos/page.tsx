'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { videoInput, videoSegments, type VideoInput } from '@history-learning/shared';
import { DataTable, type ColumnDef } from '@/components/admin-crud';
import { api } from '@/lib/api-client';
import { kindLabels, type VideoDetail, type VideoList, type VideoOptions } from '@/features/videos/types';

type VideoRow = VideoList['items'][number];

const control = 'a15-control w-full rounded-lg border border-line bg-card p-2';
const button = 'a15-button rounded-lg border border-line bg-card px-3 py-2 disabled:opacity-50';
const initial: VideoInput = {
 slug: '', title: '', description: '', provider: 'YOUTUBE', playbackKey: '', sourceUrl: '', sourceName: '',
 publisher: null, rightsNote: null, durationSeconds: null, thumbnailUrl: null, language: 'vi', kind: 'DOCUMENTARY',
 gradeId: '', topicId: null, periodId: null, embedReviewed: false, featured: false, status: 'DRAFT',
 lessonIds: [], characterIds: [], eventIds: [],
};

function toSlug(value: string): string {
 return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150);
}

function extractYoutubeId(value: string): string | null {
 const trimmed = value.trim();
 if (!trimmed.includes('/') && !trimmed.includes('.')) return null;
 try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return url.pathname.split('/').filter(Boolean)[0] ?? null;
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' || parts[0] === 'shorts') return parts[1] ?? null;
    }
 } catch {
    return null;
 }
 return null;
}

function Field({ title, required, children }: { title: string; required?: boolean; children: ReactNode }) {
 return <label className="block space-y-1"><span className="block text-sm font-medium">{title}{required && <span className="text-red-500"> *</span>}</span>{children}</label>;
}

function MultiCheckList({
 entries,
 selected,
 onChange,
 placeholder,
}: {
 entries: { id: string; name: string }[];
 selected: string[];
 onChange: (ids: string[]) => void;
 placeholder: string;
}) {
 const [filter, setFilter] = useState('');
 const filtered = entries.filter(e => e.name.toLowerCase().includes(filter.toLowerCase()));
 function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);
 }
 return (
    <div className="space-y-1.5 rounded-lg border border-line bg-card p-2">
      <input
        type="search"
        className="w-full rounded border border-line bg-card px-2 py-1 text-sm"
        placeholder={placeholder}
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />
      <div className="max-h-36 space-y-1 overflow-y-auto text-sm">
        {filtered.length === 0 && <p className="px-1 text-xs opacity-60">Không có mục phù hợp</p>}
        {filtered.map(entry => (
          <label key={entry.id} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-black/5">
            <input type="checkbox" checked={selected.includes(entry.id)} onChange={() => toggle(entry.id)} />
            <span className="truncate">{entry.name}</span>
          </label>
        ))}
      </div>
    </div>
 );
}

function Editor({ video, options, done, onClose }: { video?: VideoDetail; options: VideoOptions; done: () => Promise<void>; onClose: () => void }) {
 const [form, setForm] = useState<VideoInput>(() => {
    if (!video) return initial;
    const values = Object.fromEntries(Object.keys(initial).map(key => [key, video[key as keyof VideoDetail]]));
    return videoInput.parse({
      ...values, lessonIds: video.lessons.map(link => link.lesson.id), characterIds: video.characters.map(link => link.character.id),
      eventIds: video.events.map(link => link.event.id),
    });
 });
 const [message, setMessage] = useState('');
 const [slugTouched, setSlugTouched] = useState(!!video);
 const [preview, setPreview] = useState(false);
 const [transcriptUrl, setTranscriptUrl] = useState(video?.transcript?.sourceUrl ?? '');
 const [verified, setVerified] = useState(Boolean(video?.transcript?.verifiedAt));
 const [segments, setSegments] = useState(video?.transcript ? JSON.stringify(video.transcript.segments, null, 2) : '');
 function field<K extends keyof VideoInput>(name: K, value: VideoInput[K]) {
    setForm(current => ({ ...current, [name]: value }));
 }
 const save = useMutation({
    mutationFn: async () => {
      const validated = videoInput.safeParse(form);
      if (!validated.success) throw new Error(validated.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(' · '));
      return video ? api.patch(`admin/videos/${video.slug}`, validated.data) : api.post('admin/videos', validated.data);
    },
    onSuccess: async () => { await done(); onClose(); },
 });
 const saveTranscript = useMutation({
    mutationFn: async () => {
      if (!video) return;
      let content: unknown;
      try { content = JSON.parse(segments); } catch { throw new Error('Transcript phải là mảng JSON hợp lệ'); }
      const parsed = videoSegments.safeParse(content);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Transcript không hợp lệ');
      await api.put(`admin/videos/${video.slug}/transcript`, { sourceUrl: transcriptUrl, verified, segments: parsed.data });
    },
    onSuccess: async () => { await done(); setMessage('Đã lưu transcript.'); },
 });
 function submit(event: FormEvent) { event.preventDefault(); setMessage(''); save.mutate(); }
 const multi = (name: 'lessonIds' | 'characterIds' | 'eventIds', entries: { id: string; name: string }[], placeholder: string) => (
    <MultiCheckList entries={entries} selected={form[name]} onChange={ids => field(name, ids)} placeholder={placeholder} />
 );
 return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={video ? 'Chỉnh sửa video' : 'Thêm video mới'}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section className="a15-editor max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-xl border border-line bg-card p-6 shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{video ? 'Chỉnh sửa video' : 'Thêm video mới'}</h2>
        <button type="button" className={button} onClick={onClose}>Đóng</button>
      </div>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field title="Tiêu đề" required><input className={control} value={form.title} required onChange={event => {
          const nextTitle = event.target.value;
          setForm(current => ({ ...current, title: nextTitle, slug: !video && !slugTouched ? toSlug(nextTitle) : current.slug }));
        }} /></Field>
        <Field title="Slug" required><input className={control} value={form.slug} required readOnly={!!video} onChange={event => { setSlugTouched(true); field('slug', event.target.value); }} /></Field>
        <div className="sm:col-span-2"><Field title="Mô tả"><textarea className={control} value={form.description} rows={3} onChange={event => field('description', event.target.value)} /></Field></div>
        <Field title="Nhà cung cấp" required><select className={control} value={form.provider} onChange={event => field('provider', event.target.value as VideoInput['provider'])}><option>YOUTUBE</option><option>MP4</option><option>CLOUDINARY</option></select></Field>
        <Field title="URL phát hoặc YouTube ID" required><input className={control} value={form.playbackKey} placeholder={form.provider === 'YOUTUBE' ? 'Dán link YouTube hoặc ID (vd: dQw4w9WgXcQ)' : 'https://...'} required onChange={event => {
          const raw = event.target.value;
          if (form.provider === 'YOUTUBE') {
            const ytId = extractYoutubeId(raw);
            if (ytId) {
              setForm(current => ({
                ...current,
                playbackKey: ytId,
                sourceUrl: current.sourceUrl || `https://www.youtube.com/watch?v=${ytId}`,
                thumbnailUrl: current.thumbnailUrl || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
              }));
              void fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`)
                .then(res => (res.ok ? res.json() : null))
                .then((data: { title?: string; author_name?: string; thumbnail_url?: string } | null) => {
                  if (!data) return;
                  setForm(current => {
                    const nextTitle = current.title || data.title || '';
                    return {
                      ...current,
                      title: nextTitle,
                      slug: !video && !slugTouched && !current.slug && nextTitle ? toSlug(nextTitle) : current.slug,
                      sourceName: current.sourceName || data.author_name || '',
                      thumbnailUrl: current.thumbnailUrl || data.thumbnail_url || null,
                    };
                  });
                })
                .catch(() => {});
              return;
            }
          } else if (/^https?:\/\//i.test(raw.trim())) {
            const probe = document.createElement('video');
            probe.preload = 'metadata';
            probe.onloadedmetadata = () => {
              if (Number.isFinite(probe.duration) && probe.duration > 0) {
                const seconds = Math.min(14400, Math.max(1, Math.round(probe.duration)));
                setForm(current => ({ ...current, durationSeconds: current.durationSeconds ?? seconds }));
              }
            };
            probe.src = raw.trim();
          }
          field('playbackKey', raw);
        }} /></Field>
        <Field title="Tên nguồn" required><input className={control} value={form.sourceName} required onChange={event => field('sourceName', event.target.value)} /></Field>
        <Field title="URL nguồn" required><input type="url" className={control} value={form.sourceUrl} required onChange={event => field('sourceUrl', event.target.value)} /></Field>
        <Field title="Đơn vị phát hành"><input className={control} value={form.publisher ?? ''} onChange={event => field('publisher', event.target.value || null)} /></Field>
        <Field title="Bản quyền và quyền nhúng"><input className={control} value={form.rightsNote ?? ''} onChange={event => field('rightsNote', event.target.value || null)} /></Field>
        <Field title="Ảnh đại diện"><input type="url" className={control} value={form.thumbnailUrl ?? ''} onChange={event => field('thumbnailUrl', event.target.value || null)} /></Field>
        <Field title="Thời lượng (giây)"><input type="number" min={1} max={14400} className={control} value={form.durationSeconds ?? ''} onChange={event => field('durationSeconds', event.target.value ? event.target.valueAsNumber : null)} /></Field>
        <Field title="Mã ngôn ngữ" required><input className={control} value={form.language} required onChange={event => field('language', event.target.value)} /></Field>
        <Field title="Loại video" required><select className={control} value={form.kind} onChange={event => field('kind', event.target.value as VideoInput['kind'])}>{Object.entries(kindLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></Field>
        <Field title="Khối lớp" required><select className={control} value={form.gradeId} required onChange={event => setForm(current => ({ ...current, gradeId: event.target.value, lessonIds: [] }))}><option value="">Chọn khối lớp</option>{[...options.grades].sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })).map(grade => <option key={grade.id} value={grade.id}>{grade.name}</option>)}</select></Field>
        <Field title="Chủ đề"><select className={control} value={form.topicId ?? ''} onChange={event => field('topicId', event.target.value || null)}><option value="">Chưa chọn</option>{options.topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</select></Field>
        <Field title="Thời kỳ"><select className={control} value={form.periodId ?? ''} onChange={event => field('periodId', event.target.value || null)}><option value="">Chưa chọn</option>{options.periods.map(period => <option key={period.id} value={period.id}>{period.name}</option>)}</select></Field>
        <Field title="Bài học liên quan">{multi('lessonIds', (options.lessons ?? []).filter(lesson => lesson.gradeId === form.gradeId).map(lesson => ({ id: lesson.id, name: lesson.title })), 'Tìm bài học...')}</Field>
        <Field title="Nhân vật liên quan">{multi('characterIds', options.characters ?? [], 'Tìm nhân vật...')}</Field>
        <Field title="Sự kiện liên quan">{multi('eventIds', options.events ?? [], 'Tìm sự kiện...')}</Field>
        <Field title="Trạng thái" required><select className={control} value={form.status} onChange={event => field('status', event.target.value as VideoInput['status'])}><option value="DRAFT">Bản nháp</option><option value="PUBLISHED">Đã xuất bản</option><option value="ARCHIVED">Lưu trữ</option></select></Field>
        <div className="space-y-2">
          <label className="block"><input type="checkbox" checked={form.embedReviewed} onChange={event => field('embedReviewed', event.target.checked)} /> Đã đối chiếu quyền nhúng và thử phát trong website</label>
          <label className="block"><input type="checkbox" checked={form.featured} onChange={event => field('featured', event.target.checked)} /> Video nổi bật</label>
        </div>
        <button type="submit" className={button} disabled={save.isPending}>Lưu video</button>
        {save.isError && <p role="alert">{save.error.message}</p>}
      </form>
      {video && <div className="space-y-2 border-t border-line pt-4">
        <button type="button" className={button} aria-expanded={preview} onClick={() => setPreview(open => !open)}>{preview ? 'Đóng xem thử' : 'Kiểm tra bản nhúng đã lưu'}</button>
        {preview && (video.provider === 'YOUTUBE'
          ? <iframe title={video.title} className="aspect-video w-full max-w-lg rounded-lg" src={`https://www.youtube-nocookie.com/embed/${video.playbackKey}`} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
          : <video className="w-full max-w-lg" src={video.playbackKey} controls preload="metadata" />)}
        <a href={video.sourceUrl} className="ml-3 underline" target="_blank" rel="noreferrer">Nguồn gốc</a>
      </div>}
      {video && <form className="space-y-2 border-t border-line pt-4" onSubmit={event => { event.preventDefault(); setMessage(''); saveTranscript.mutate(); }}>
        <h3 className="font-semibold">Transcript</h3>
        <Field title="Nguồn transcript"><input type="url" className={control} required value={transcriptUrl} onChange={event => setTranscriptUrl(event.target.value)} /></Field>
        <Field title={'Trích đoạn JSON, dạng [{"at": 12, "text": "…"}]. Dùng null khi nguồn chưa xác định được mốc.'}><textarea className={control} value={segments} onChange={event => setSegments(event.target.value)} rows={5} required /></Field>
        <label className="block"><input type="checkbox" checked={verified} onChange={event => setVerified(event.target.checked)} /> Đã đối chiếu với nguồn và được phép hiển thị</label>
        <button className={button} disabled={saveTranscript.isPending}>Lưu transcript</button>
        {saveTranscript.isError && <p role="alert">{saveTranscript.error.message}</p>}
      </form>}
      {message && <p role="status">{message}</p>}
      </section>
    </div>
 );
}

export default function AdminVideosPage() {
 const client = useQueryClient();
 const [slug, setSlug] = useState<string | null>(null);
 const [editorOpen, setEditorOpen] = useState(false);
 const [q, setQ] = useState('');
 const [gradeId, setGrade] = useState('');
 const [status, setStatus] = useState('');
 const [page, setPage] = useState(1);
 const options = useQuery({ queryKey: ['admin-video-options'], queryFn: () => api.get<VideoOptions>('admin/videos/options') });
 const list = useQuery({ queryKey: ['admin-videos', q, status, gradeId, page], queryFn: ({ signal }) => api.get<VideoList>('admin/videos', { q, status: status || undefined, gradeId: gradeId || undefined, page }, signal) });
 const item = useQuery({ queryKey: ['admin-video', slug], queryFn: () => api.get<VideoDetail>(`admin/videos/${encodeURIComponent(slug!)}`), enabled: !!slug });
 async function refresh() {
    await client.invalidateQueries({ queryKey: ['admin-videos'] });
    await client.invalidateQueries({ queryKey: ['admin-video'] });
    await client.invalidateQueries({ queryKey: ['videos'] });
 }
 const statusMap: Record<string, { label: string; cls: string }> = {
    PUBLISHED: { label: 'Đã xuất bản', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
    DRAFT: { label: 'Bản nháp', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
    ARCHIVED: { label: 'Lưu trữ', cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300' },
 };
 const columns: ColumnDef<VideoRow>[] = [
    {
      key: 'title',
      header: 'Video',
      render: item => (
        <div>
          <div className="font-medium">{item.title}</div>
          <div className="text-xs opacity-60">{item.slug}</div>
        </div>
      ),
    },
    { key: 'grade', header: 'Khối lớp', render: item => item.grade.name },
    { key: 'kind', header: 'Loại', render: item => kindLabels[item.kind] ?? item.kind },
    {
      key: 'status',
      header: 'Trạng thái',
      render: item => {
        const st = statusMap[item.status] ?? { label: item.status, cls: '' };
        return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>;
      },
    },
 ];
 const tableData = list.data
    ? {
        items: list.data.items,
        page: list.data.page,
        pageSize: list.data.pageSize,
        total: list.data.total,
        totalPages: Math.max(1, Math.ceil(list.data.total / list.data.pageSize)),
      }
    : undefined;
 return (
    <div className="space-y-4">
      <DataTable<VideoRow>
        columns={columns}
        data={tableData}
        isLoading={list.isPending}
        isError={list.isError}
        page={page}
        pageSize={list.data?.pageSize ?? 7}
        search={q}
        statusFilter={status}
        onPageChange={setPage}
        onPageSizeChange={() => {}}
        onSearchChange={val => { setQ(val); setPage(1); }}
        onStatusFilterChange={val => { setStatus(val); setPage(1); }}
        entityLabel="Video"
        entityIcon=""
        searchPlaceholder="Tìm kiếm video..."
        onCreate={() => { setSlug(null); setEditorOpen(true); }}
        renderActions={item => (
          <button
            type="button"
            className="rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium hover:bg-black/5"
            onClick={() => { setSlug(item.slug); setEditorOpen(true); }}
          >
            Sửa
          </button>
        )}
        idPrefix="video"
      />
      {options.isPending && <p>Đang tải tùy chọn…</p>}
      {options.isError && <p role="alert">{options.error.message}</p>}
      {editorOpen && slug && item.isPending && <p>Đang tải video cần chỉnh sửa…</p>}
      {editorOpen && slug && item.isError && <p role="alert">{item.error.message}</p>}
      {editorOpen && options.data && (!slug || item.data) && <Editor key={slug ?? 'new'} video={slug ? item.data : undefined} options={options.data} done={refresh} onClose={() => { setEditorOpen(false); setSlug(null); }} />}
    </div>
 );
}
