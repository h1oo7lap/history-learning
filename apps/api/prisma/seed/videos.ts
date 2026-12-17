import * as fs from 'fs';
import * as path from 'path';
import type {
  HistoricalVideoKind,
  Prisma,
  PrismaClient,
  PublishStatus,
  VideoProvider,
} from '../../src/generated/prisma/client.js';
import { collectSeedJsonFiles } from './seed-utils.js';

interface VideoTranscriptSeed {
  sourceUrl: string;
  verifiedAt?: string | null;
  segments: Prisma.InputJsonValue;
}

interface VideoSeedJson {
  slug: string;
  kind: HistoricalVideoKind;
  title: string;
  description?: string | null;
  status: PublishStatus;
  grade: string;
  topicSlug?: string | null;
  periodSlug?: string | null;
  featured?: boolean;
  language?: string;
  provider?: VideoProvider;
  sourceUrl?: string | null;
  sourceName?: string | null;
  publisher?: string | null;
  playbackKey?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  rightsNote?: string | null;
  embedReviewed?: boolean;
  publishedAt?: string | null;
  lessonSlugs?: string[];
  transcript?: VideoTranscriptSeed | null;
}

export async function seedVideos(prisma: PrismaClient) {
  console.log('🎬 Seeding videos from JSON...');

  const videosDir = path.resolve(__dirname, 'videos');
  const files = collectSeedJsonFiles(videosDir);

  if (files.length === 0) {
    console.log('  ⚠️ No video seed files found.');
    return;
  }

  const [grades, topics, periods, lessons] = await Promise.all([
    prisma.grade.findMany({ select: { id: true, code: true } }),
    prisma.topic.findMany({ select: { id: true, slug: true } }),
    prisma.historicalPeriod.findMany({ select: { id: true, slug: true } }),
    prisma.lesson.findMany({ select: { id: true, slug: true } }),
  ]);

  const gradeMap = new Map(grades.map((g) => [g.code, g.id]));
  const topicMap = new Map(topics.map((t) => [t.slug, t.id]));
  const periodMap = new Map(periods.map((p) => [p.slug, p.id]));
  const lessonMap = new Map(lessons.map((l) => [l.slug, l.id]));

  let count = 0;

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(file.filePath, 'utf-8')) as VideoSeedJson;
    const gradeId = gradeMap.get(data.grade);
    if (!gradeId) {
      throw new Error(`Unknown grade "${data.grade}" in ${file.relativePath}`);
    }

    const topicId = data.topicSlug ? (topicMap.get(data.topicSlug) ?? null) : null;
    const periodId = data.periodSlug ? (periodMap.get(data.periodSlug) ?? null) : null;
    const isPublished = data.status === 'PUBLISHED';
    const publishedAt = data.publishedAt
      ? new Date(data.publishedAt)
      : isPublished
        ? new Date()
        : null;
    const embedReviewed = isPublished ? true : (data.embedReviewed ?? false);
    const durationSeconds =
      data.durationSeconds ?? (isPublished ? 300 : null);
    const rightsNote =
      data.rightsNote?.trim() || (isPublished ? 'Tư liệu giáo dục lịch sử' : null);

    const video = await prisma.historicalVideo.upsert({
      where: { slug: data.slug },
      update: {
        kind: data.kind,
        title: data.title,
        description: data.description ?? '',
        status: data.status,
        gradeId,
        topicId,
        periodId,
        featured: data.featured ?? false,
        language: data.language ?? 'vi',
        provider: data.provider ?? 'YOUTUBE',
        sourceUrl: data.sourceUrl ?? '',
        sourceName: data.sourceName ?? '',
        publisher: data.publisher ?? null,
        playbackKey: data.playbackKey ?? '',
        thumbnailUrl: data.thumbnailUrl ?? null,
        durationSeconds,
        rightsNote,
        embedReviewed,
        publishedAt,
      },
      create: {
        slug: data.slug,
        kind: data.kind,
        title: data.title,
        description: data.description ?? '',
        status: data.status,
        gradeId,
        topicId,
        periodId,
        featured: data.featured ?? false,
        language: data.language ?? 'vi',
        provider: data.provider ?? 'YOUTUBE',
        sourceUrl: data.sourceUrl ?? '',
        sourceName: data.sourceName ?? '',
        publisher: data.publisher ?? null,
        playbackKey: data.playbackKey ?? '',
        thumbnailUrl: data.thumbnailUrl ?? null,
        durationSeconds,
        rightsNote,
        embedReviewed,
        publishedAt,
      },
    });

    if (data.transcript) {
      await prisma.videoTranscript.upsert({
        where: { videoId: video.id },
        update: {
          sourceUrl: data.transcript.sourceUrl,
          verifiedAt: data.transcript.verifiedAt ? new Date(data.transcript.verifiedAt) : null,
          segments: data.transcript.segments,
        },
        create: {
          videoId: video.id,
          sourceUrl: data.transcript.sourceUrl,
          verifiedAt: data.transcript.verifiedAt ? new Date(data.transcript.verifiedAt) : null,
          segments: data.transcript.segments,
        },
      });
    }

    const lessonIds = (data.lessonSlugs ?? [])
      .map((slug) => lessonMap.get(slug))
      .filter((id): id is string => Boolean(id));

    await prisma.videoLessonLink.deleteMany({ where: { videoId: video.id } });
    if (lessonIds.length > 0) {
      await prisma.videoLessonLink.createMany({
        data: lessonIds.map((lessonId) => ({ videoId: video.id, lessonId })),
        skipDuplicates: true,
      });
    }

    count += 1;
  }

  console.log(`  ✓ Seeded ${count} historical videos`);
}
