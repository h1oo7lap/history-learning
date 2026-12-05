import type { VideoInput, VideoTranscriptInput } from '@history-learning/shared';

export const kindLabels = {
  DOCUMENTARY: 'Phim tài liệu',
  ARCHIVE: 'Tư liệu',
  ANIMATION: 'Hoạt hình',
  REENACTMENT: 'Tái hiện',
  HERITAGE: 'Di sản và hiện vật',
  RECONSTRUCTION: 'Phục dựng',
  BIOGRAPHY: 'Nhân vật',
  LECTURE: 'Bài giảng',
  REVIEW: 'Ôn tập',
} satisfies Record<VideoInput['kind'], string>;

type Option = { id: string; name: string };
export type VideoOptions = {
  grades: (Option & { educationLevel: Option })[];
  topics: Option[];
  periods: Option[];
  lessons?: { id: string; title: string; gradeId: string }[];
  events?: Option[];
  characters?: Option[];
};

export type Progress = {
  position: number;
  watchedSeconds: number;
  completedAt: string | null;
  updatedAt: string;
};
export type Transcript = { verifiedAt: string | null } & Omit<VideoTranscriptInput, 'verified'>;
export type Video = Omit<VideoInput, 'lessonIds' | 'characterIds' | 'eventIds'> & {
  id: string;
  grade: Option;
  topic: Option | null;
  period: Option | null;
  progress: Progress[];
  favorites: { videoId: string }[];
};
export type VideoDetail = Video & {
  transcript: Transcript | null;
  lessons: { lesson: { id: string; slug: string; title: string } }[];
  characters: { character: Option & { slug: string } }[];
  events: { event: Option & { slug: string } }[];
  related: { slug: string; title: string }[];
};
export type VideoList = { total: number; page: number; pageSize: number; items: Video[] };

export function timestamp(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
