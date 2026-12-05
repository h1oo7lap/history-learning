'use client';

import Link from 'next/link';
import { BannerParticles } from '@/components/ui/BannerParticles';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import { kindLabels, timestamp, type Video, type VideoList, type VideoOptions } from './types';

const tabs = {
  all: 'Tất cả',
  featured: 'Nổi bật',
  continue: 'Tiếp tục xem',
  history: 'Lịch sử xem',
  completed: 'Đã hoàn thành',
  favorites: 'Yêu thích',
};
const field = 'rounded-lg border border-line bg-card px-3 py-2';

export function VideoCard({ video }: { video: Video }) {
  const progress = video.progress[0];
  const thumb =
    video.thumbnailUrl ??
    (video.provider === 'YOUTUBE'
      ? `https://i.ytimg.com/vi/${video.playbackKey}/hqdefault.jpg`
      : null);
  const percent = Math.min(
    100,
    Math.round(((progress?.watchedSeconds ?? 0) * 100) / (video.durationSeconds || 1)),
  );
  return (
    <Link
      href={`/videos/${encodeURIComponent(video.slug)}`}
      className="v15-card border-line bg-card overflow-hidden rounded-xl border hover:shadow-md focus-visible:ring-2"
    >
      <div className="v15-thumb bg-line/30 aspect-video">
        {/* Remote publisher thumbnails are loaded directly from the user's browser. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumb && (
          <img
            src={thumb}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        )}
        <span className="v15-play" aria-hidden="true">▶</span>
      </div>
      <div className="space-y-2 p-4">
        <p className="text-sm">
          {video.grade.name} · {kindLabels[video.kind]}
          {video.durationSeconds ? ` · ${timestamp(video.durationSeconds)}` : ''}
        </p>
        <h2 className="font-semibold">{video.title}</h2>
        {video.topic && <p className="text-sm">{video.topic.name}</p>}
        <p className="text-sm">
          {progress?.completedAt ? 'Đã hoàn thành' : progress ? `Đã xem ${percent}%` : 'Chưa xem'}
          {video.favorites.length > 0 ? ' · Yêu thích' : ''}
        </p>
        {progress && (
          <progress aria-label="Tiến độ xem" value={percent} max={100} className="w-full" />
        )}
      </div>
    </Link>
  );
}

export function VideoLibrary({ initialTab }: { initialTab?: string }) {
  const [filters, set] = useState({
    q: '',
    tab: initialTab && Object.hasOwn(tabs, initialTab) ? initialTab : 'all',
    gradeId: '',
    levelId: '',
    periodId: '',
    topicId: '',
    kind: '',
    sort: 'newest',
    page: 1,
  });
  const options = useQuery({
    queryKey: ['video-options'],
    queryFn: () => api.get<VideoOptions>('videos/options'),
  });
  const videos = useQuery({
    queryKey: ['videos', filters],
    queryFn: ({ signal }) =>
      api.get<VideoList>(
        'videos',
        {
          ...filters,
          gradeId: filters.gradeId || undefined,
          levelId: filters.levelId || undefined,
          periodId: filters.periodId || undefined,
          topicId: filters.topicId || undefined,
          kind: filters.kind || undefined,
        },
        signal,
      ),
  });
  const levels = [
    ...new Map(
      options.data?.grades.map((grade) => [grade.educationLevel.id, grade.educationLevel]),
    ).values(),
  ];
  function filter(key: keyof Omit<typeof filters, 'page'>, value: string) {
    set((current) => ({
      ...current,
      ...(key === 'levelId' ? { gradeId: '' } : {}),
      [key]: value,
      page: 1,
    }));
  }
  return (
    <section className="v15-library mx-auto w-full max-w-6xl space-y-5 px-4 py-10">
      <header className="v15-hero"><BannerParticles /><div className="v15-hero-copy"><p>THƯ VIỆN TƯ LIỆU · PHIM LỊCH SỬ</p><h1>Thư viện video lịch sử</h1><span>Khám phá quá khứ qua những thước phim, câu chuyện và tư liệu sống động.</span></div></header>
      <nav aria-label="Bộ sưu tập video" className="v15-tabs flex flex-wrap gap-2">
        {Object.entries(tabs).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filters.tab === value}
            className={`${field} aria-pressed:border-current aria-pressed:font-bold`}
            onClick={() => filter('tab', value)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="v15-filters grid gap-2 sm:grid-cols-3">
        <input
          type="search"
          aria-label="Tìm video"
          placeholder="Tìm video"
          value={filters.q}
          className={field}
          onChange={(event) => filter('q', event.target.value)}
        />
        <select
          aria-label="Cấp học"
          value={filters.levelId}
          className={field}
          onChange={(event) => filter('levelId', event.target.value)}
        >
          <option value="">Tất cả cấp học</option>
          {levels.map((level) => (
            <option key={level.id} value={level.id}>
              {level.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Khối lớp"
          value={filters.gradeId}
          className={field}
          onChange={(event) => filter('gradeId', event.target.value)}
        >
          <option value="">Tất cả khối lớp</option>
          {options.data?.grades
            .filter((grade) => !filters.levelId || filters.levelId === grade.educationLevel.id)
            .map((grade) => (
              <option key={grade.id} value={grade.id}>
                {grade.name}
              </option>
            ))}
        </select>
        <select
          aria-label="Chủ đề"
          value={filters.topicId}
          className={field}
          onChange={(event) => filter('topicId', event.target.value)}
        >
          <option value="">Tất cả chủ đề</option>
          {options.data?.topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Thời kỳ"
          value={filters.periodId}
          className={field}
          onChange={(event) => filter('periodId', event.target.value)}
        >
          <option value="">Tất cả thời kỳ</option>
          {options.data?.periods.map((period) => (
            <option key={period.id} value={period.id}>
              {period.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Loại video"
          value={filters.kind}
          className={field}
          onChange={(event) => filter('kind', event.target.value)}
        >
          <option value="">Tất cả loại video</option>
          {Object.entries(kindLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Sắp xếp"
          value={filters.sort}
          className={field}
          onChange={(event) => filter('sort', event.target.value)}
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="title">Theo tên</option>
        </select>
      </div>
      {options.isError && <p role="alert">Không tải được tùy chọn lọc.</p>}
      {videos.isPending && <p>Đang tải video…</p>}
      {videos.isError && (
        <p role="alert">
          Không tải được video.{' '}
          <button className="underline" onClick={() => void videos.refetch()}>
            Thử lại
          </button>
        </p>
      )}
      {videos.data && (
        <>
          <p className="v15-count">{videos.data.total ? `${videos.data.total} video` : 'Chưa có video phù hợp.'}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.data.items.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
          {videos.data.total > videos.data.pageSize && (
            <div className="flex items-center gap-3">
              <button
                className={field}
                disabled={filters.page <= 1}
                onClick={() => set((current) => ({ ...current, page: current.page - 1 }))}
              >
                Trang trước
              </button>
              <span>Trang {filters.page}</span>
              <button
                className={field}
                disabled={filters.page * videos.data.pageSize >= videos.data.total}
                onClick={() => set((current) => ({ ...current, page: current.page + 1 }))}
              >
                Trang sau
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function RelatedHistoryVideos({
  lessonId,
  lessonSlug,
}: {
  lessonId: string;
  lessonSlug: string;
}) {
  const videos = useQuery({
    queryKey: ['lesson-video', lessonId],
    queryFn: ({ signal }) => api.get<VideoList>('videos', { lessonId }, signal),
    retry: false,
  });
  if (!videos.data?.items.length) return null;
  return (
    <section className="mt-10 space-y-3" aria-label="Video liên quan">
      <h2 className="text-xl font-semibold">Video liên quan</h2>
      <ul className="space-y-2">
        {videos.data.items.slice(0, 4).map((video) => (
          <li key={video.id}>
            <Link
              className="underline"
              href={`/videos/${encodeURIComponent(video.slug)}?lessonSlug=${encodeURIComponent(lessonSlug)}`}
            >
              {video.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
