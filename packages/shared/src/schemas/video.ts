import { z } from 'zod';

export const videoKinds = [
  'DOCUMENTARY',
  'ARCHIVE',
  'ANIMATION',
  'REENACTMENT',
  'HERITAGE',
  'RECONSTRUCTION',
  'BIOGRAPHY',
  'LECTURE',
  'REVIEW',
] as const;
const id = z.string().trim().min(1).max(150);
const https = z
  .string()
  .trim()
  .max(1500)
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  }, 'Cần URL HTTPS hợp lệ');
export function isLocalExpansionVideoUrl(value: string): boolean {
  return /^http:\/\/localhost:(?:3000|3002)\/hl-test-media\/hl-expansion01-g(?:05|08|12)-[a-z0-9-]+\.mp4$/.test(value);
}

const videoSourceUrl = z.union([
  https,
  z.string().max(1500).refine(isLocalExpansionVideoUrl),
]);

const ids = z.array(id).max(50).default([]);
const text = (max: number) => z.string().trim().min(1).max(max);

export const videoInput = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1)
      .max(150)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: text(200),
    description: z.string().trim().max(6000),
    provider: z.enum(['YOUTUBE', 'MP4', 'CLOUDINARY']).default('YOUTUBE'),
    playbackKey: text(1500),
    sourceName: text(200),
    sourceUrl: videoSourceUrl,
    publisher: text(200).nullable().default(null),
    rightsNote: text(1500).nullable().default(null),
    durationSeconds: z.number().int().positive().max(14400).nullable().default(null),
    thumbnailUrl: https.nullable().default(null),
    language: z
      .string()
      .regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/)
      .default('vi'),
    kind: z.enum(videoKinds),
    gradeId: id,
    topicId: id.nullable().default(null),
    periodId: id.nullable().default(null),
    embedReviewed: z.boolean().default(false),
    featured: z.boolean().default(false),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
    lessonIds: ids,
    characterIds: ids,
    eventIds: ids,
  })
  .strict();

export const videoQuery = z
  .object({
    q: z.string().trim().max(200).optional(),
    gradeId: id.optional(),
    levelId: id.optional(),
    lessonId: id.optional(),
    topicId: id.optional(),
    periodId: id.optional(),
    kind: z.enum(videoKinds).optional(),
    tab: z
      .enum(['all', 'featured', 'continue', 'history', 'completed', 'favorites'])
      .default('all'),
    sort: z.enum(['newest', 'oldest', 'title']).default('newest'),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();

export const videoContext = z.object({ nodeId: id, activityId: id }).strict();
export const videoStart = z.object({ context: videoContext.optional() }).strict();
export const videoHeartbeat = videoStart
  .extend({
    sessionId: z.string().uuid(),
    sequence: z.number().int().positive().max(100000),
    position: z.number().int().min(0).max(14400),
    state: z.enum(['playing', 'paused', 'seek']),
  })
  .strict();
export const videoSegments = z
  .array(
    z
      .object({
        at: z.number().int().min(0).max(14400).nullable(),
        text: text(1600),
      })
      .strict(),
  )
  .min(1)
  .max(250);
export const videoTranscript = z
  .object({ sourceUrl: videoSourceUrl, verified: z.boolean(), segments: videoSegments })
  .strict();
export const videoQuestion = z.object({ question: text(500) }).strict();

export type VideoInput = z.infer<typeof videoInput>;
export type VideoQuery = z.infer<typeof videoQuery>;
export type VideoContext = z.infer<typeof videoContext>;
export type VideoHeartbeat = z.infer<typeof videoHeartbeat>;
export type VideoTranscriptInput = z.infer<typeof videoTranscript>;
