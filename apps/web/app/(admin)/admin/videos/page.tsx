'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { videoInput, videoSegments, type VideoInput } from '@history-learning/shared';
import { api } from '@/lib/api-client';
import { kindLabels, type VideoDetail, type VideoList, type VideoOptions } from '@/features/videos/types';

const control = 'a15-control w-full rounded-lg border border-line bg-card p-2';
const button = 'a15-button rounded-lg border border-line bg-card px-3 py-2 disabled:opacity-50';
const initial: VideoInput = {
  slug: '', title: '', description: '', provider: 'YOUTUBE', playbackKey: '', sourceUrl: '', sourceName: '',
  publisher: null, rightsNote: null, durationSeconds: null, thumbnailUrl: null, language: 'vi', kind: 'DOCUMENTARY',
  gradeId: '', topicId: null, periodId: null, embedReviewed: false, featured: false, status: 'DRAFT',
  lessonIds: [], characterIds: [], eventIds: [],
};

function Field({ title, children }: { title: string; children: ReactNode }) {
  return <label className="block space-y-1"><span className="block text-sm font-medium">{title}</span>{children}</label>;
}

function Editor({ video, options, done }: { video?: VideoDetail; options: VideoOptions; done: () => Promise<void> }) {
  const [form, setForm] = useState<VideoInput>(() => {
    if (!video) return initial;
    const values = Object.fromEntries(Object.keys(initial).map(key => [key, video[key as keyof VideoDetail]]));
    return videoInput.parse({
      ...values, lessonIds: video.lessons.map(link => link.lesson.id), characterIds: video.characters.map(link => link.character.id),
      eventIds: video.events.map(link => link.event.id),
    });
  });
  const [message, setMessage] = useState('');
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
    onSuccess: async () => { await done(); setMessage('Đã lưu video.'); },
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
  const multi = (name: 'lessonIds' | 'characterIds' | 'eventIds', entries: { id: string; name: string }[]) => (
    <select multiple className={control} value={form[name]} onChange={event => field(name, Array.from(event.target.selectedOptions, option => option.value))}>
      {entries.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
    </select>
  );
  return (
    <section className="a15-editor space-y-4 rounded-xl border border-line p-4">
      <h2 className="text-lg font-semibold">{video ? 'Chỉnh sửa video' : 'Thêm video mới'}</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field title="Slug"><input className={control} value={form.slug} required readOnly={!!video} onChange={event => field('slug', event.target.value)} /></Field>
        <Field title="Tiêu đề"><input className={control} value={form.title} required onChange={event => field('title', event.target.value)} /></Field>
        <div className="sm:col-span-2"><Field title="Mô tả"><textarea className={control} value={form.description} rows={3} onChange={event => field('description', event.target.value)} /></Field></div>
        <Field title="Nhà cung cấp"><select className={control} value={form.provider} onChange={event => field('provider', event.target.value as VideoInput['provider'])}><option>YOUTUBE</option><option>MP4</option><option>CLOUDINARY</option></select></Field>
        <Field title="URL phát hoặc YouTube ID"><input className={control} value={form.playbackKey} required onChange={event => field('playbackKey', event.target.value)} /></Field>
        <Field title="Tên nguồn"><input className={control} value={form.sourceName} required onChange={event => field('sourceName', event.target.value)} /></Field>
        <Field title="URL nguồn"><input type="url" className={control} value={form.sourceUrl} required onChange={event => field('sourceUrl', event.target.value)} /></Field>
        <Field title="Đơn vị phát hành"><input className={control} value={form.publisher ?? ''} onChange={event => field('publisher', event.target.value || null)} /></Field>
        <Field title="Bản quyền và quyền nhúng"><input className={control} value={form.rightsNote ?? ''} onChange={event => field('rightsNote', event.target.value || null)} /></Field>
        <Field title="Ảnh đại diện"><input type="url" className={control} value={form.thumbnailUrl ?? ''} onChange={event => field('thumbnailUrl', event.target.value || null)} /></Field>
        <Field title="Thời lượng (giây)"><input type="number" min={1} max={14400} className={control} value={form.durationSeconds ?? ''} onChange={event => field('durationSeconds', event.target.value ? event.target.valueAsNumber : null)} /></Field>
        <Field title="Mã ngôn ngữ"><input className={control} value={form.language} required onChange={event => field('language', event.target.value)} /></Field>
        <Field title="Loại video"><select className={control} value={form.kind} onChange={event => field('kind', event.target.value as VideoInput['kind'])}>{Object.entries(kindLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></Field>
        <Field title="Khối lớp (bao gồm cấp học)"><select className={control} value={form.gradeId} required onChange={event => setForm(current => ({ ...current, gradeId: event.target.value, lessonIds: [] }))}><option value="">Chọn khối lớp</option>{options.grades.map(grade => <option key={grade.id} value={grade.id}>{grade.educationLevel.name} · {grade.name}</option>)}</select></Field>
        <Field title="Chủ đề"><select className={control} value={form.topicId ?? ''} onChange={event => field('topicId', event.target.value || null)}><option value="">Chưa chọn</option>{options.topics.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</select></Field>
        <Field title="Thời kỳ"><select className={control} value={form.periodId ?? ''} onChange={event => field('periodId', event.target.value || null)}><option value="">Chưa chọn</option>{options.periods.map(period => <option key={period.id} value={period.id}>{period.name}</option>)}</select></Field>
        <Field title="Bài học liên quan">{multi('lessonIds', (options.lessons ?? []).filter(lesson => lesson.gradeId === form.gradeId).map(lesson => ({ id: lesson.id, name: lesson.title })))}</Field>
        <Field title="Nhân vật liên quan">{multi('characterIds', options.characters ?? [])}</Field>
        <Field title="Sự kiện liên quan">{multi('eventIds', options.events ?? [])}</Field>
        <Field title="Trạng thái"><select className={control} value={form.status} onChange={event => field('status', event.target.value as VideoInput['status'])}><option value="DRAFT">Bản nháp</option><option value="PUBLISHED">Đã xuất bản</option><option value="ARCHIVED">Lưu trữ</option></select></Field>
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
  );
}

export default function AdminVideosPage() {
  const client = useQueryClient();
  const [slug, setSlug] = useState<string | null>(null);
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
  return (
    <div className="a15-videos space-y-4">
      <header className="a15-video-head"><p>KHO NỘI DUNG / VIDEO</p><h1 className="text-2xl font-bold">Quản lý video lịch sử</h1><span>Quản lý tư liệu, quyền nhúng, xuất bản và transcript.</span></header>
      <div className="a15-filter grid gap-2 sm:grid-cols-3">
        <input type="search" aria-label="Tìm video" placeholder="Tìm video" className={control} value={q} onChange={event => { setQ(event.target.value); setPage(1); }} />
        <select aria-label="Lọc theo trạng thái" className={control} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">Tất cả trạng thái</option><option value="DRAFT">Bản nháp</option><option value="PUBLISHED">Đã xuất bản</option><option value="ARCHIVED">Lưu trữ</option></select>
        <select aria-label="Lọc theo khối lớp" className={control} value={gradeId} onChange={event => { setGrade(event.target.value); setPage(1); }}><option value="">Tất cả lớp</option>{options.data?.grades.map(grade => <option key={grade.id} value={grade.id}>{grade.name}</option>)}</select>
      </div>
      <button className={button} onClick={() => setSlug(null)}>Thêm video</button>
      {list.isPending && <p>Đang tải danh sách…</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.data && <ul className="a15-video-list space-y-2">{list.data.items.map(video => <li key={video.slug}><button className={button} onClick={() => setSlug(video.slug)} aria-pressed={slug === video.slug}><strong>{video.title}</strong><span>{video.grade.name}</span><span className="a15-status" data-status={video.status}>{video.status === "PUBLISHED" ? "Đã xuất bản" : video.status === "DRAFT" ? "Bản nháp" : "Lưu trữ"}</span><span>Chỉnh sửa →</span></button></li>)}</ul>}
      {list.data && list.data.total > list.data.pageSize && <div className="flex items-center gap-2"><button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button><span>Trang {page}</span><button className={button} disabled={page * list.data.pageSize >= list.data.total} onClick={() => setPage(page + 1)}>Trang sau</button></div>}
      {options.isPending && <p>Đang tải tùy chọn…</p>}
      {options.isError && <p role="alert">{options.error.message}</p>}
      {slug && item.isPending && <p>Đang tải video cần chỉnh sửa…</p>}
      {slug && item.isError && <p role="alert">{item.error.message}</p>}
      {options.data && (!slug || item.data) && <Editor key={slug ?? 'new'} video={slug ? item.data : undefined} options={options.data} done={refresh} />}
    </div>
  );
}
