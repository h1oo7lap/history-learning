import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { LessonIndexingService } from '../../ai/lesson-indexing.service';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';

// Stage 28B candidate. This content hash uses the seven-field Stage 26C proposal,
// NOT an approved full-snapshot hash. Relation rows are copied separately.
function normalizeJson(value: unknown): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.normalize('NFC');
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  if (Array.isArray(value)) return value.map(normalizeJson);
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const normalizedKey = key.normalize('NFC');
      if (Object.prototype.hasOwnProperty.call(output, normalizedKey)) throw new BadRequestException('Duplicate normalized JSON key');
      const item = (value as Record<string, unknown>)[key];
      if (item === undefined) throw new BadRequestException('Undefined JSON field');
      output[normalizedKey] = normalizeJson(item);
    }
    return output;
  }
  throw new BadRequestException('Unsupported JSON content');
}
function contentHash(input: {
  title: string; summary: string | null; content: string;
  contentJson: unknown; thumbnail: string | null; difficulty: string; estimatedTime: number;
}): string {
  const payload = {
    title: normalizeJson(input.title),
    summary: normalizeJson(input.summary),
    content: normalizeJson(input.content),
    contentJson: normalizeJson(input.contentJson),
    thumbnail: normalizeJson(input.thumbnail),
    difficulty: normalizeJson(input.difficulty),
    estimatedTime: normalizeJson(input.estimatedTime),
  };
  return createHash('sha256')
    .update('history.lesson-revision.content.v1\n' + JSON.stringify(payload), 'utf8')
    .digest('hex');
}

@Injectable()
export class AdminLessonRevisionsService {
  constructor(private readonly prisma: PrismaService, private readonly indexing?: LessonIndexingService) {}

  async detail(lessonId: string, revisionId: string) {
    const row = await this.prisma.lessonRevision.findUnique({ where: { id: revisionId } });
    if (!row || row.lessonId !== lessonId) throw new NotFoundException('Revision not found');
    return row;
  }

  async edit(lessonId: string, revisionId: string, body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Invalid body');
    const b = body as Record<string, unknown>;
    if (typeof b.title !== 'string' || !b.title.trim()) throw new BadRequestException('Title required');
    const title = b.title.trim();
    return this.prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`lesson-revision:${lessonId}`}, 0))`;
      const row = await tx.lessonRevision.findUnique({ where: { id: revisionId } });
      if (!row || row.lessonId !== lessonId) throw new NotFoundException('Revision not found');
      if (row.status !== 'DRAFT') throw new ConflictException('Only DRAFT revisions can be edited');
      if (typeof b.content !== 'string' || !b.content.trim()) throw new BadRequestException('Content required');
      // Preserve structured content unless explicitly edited; prevent inconsistent dual representations.
      if (row.contentJson !== null && b.content !== row.content) throw new BadRequestException('Structured lesson: plain text editing is disabled');
      const fields = { ...row, title, content: b.content };
      return tx.lessonRevision.update({ where: { id: revisionId }, data: { title, content: fields.content, contentHash: contentHash(fields) } });
    });
  }

  async createDraft(lessonId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`lesson-revision:${lessonId}`}, 0))`;
      const lesson = await tx.lesson.findUnique({
        where: { id: lessonId },
        include: {
          currentRevision: {
            include: { topics: true, periods: true, characters: true, events: true, media: true },
          },
          topics: true, periods: true, characters: true, events: true, media: true,
        },
      });
      if (!lesson) throw new NotFoundException('Lesson not found');
      const last = await tx.lessonRevision.findFirst({
        where: { lessonId }, orderBy: { version: 'desc' }, select: { version: true },
      });
      const source = lesson.currentRevision ?? lesson;
      const fields = {
        title: source.title, summary: source.summary, content: source.content,
        contentJson: source.contentJson, thumbnail: source.thumbnail,
        difficulty: source.difficulty, estimatedTime: source.estimatedTime,
      };
      return tx.lessonRevision.create({
        data: {
          lessonId, version: (last?.version ?? 0) + 1,
          ...fields,
          contentJson: fields.contentJson === null ? undefined : fields.contentJson,
          contentHash: contentHash(fields), status: 'DRAFT',
          topics: { create: source.topics.map((r) => ({ topicId: r.topicId })) },
          periods: { create: source.periods.map((r) => ({ periodId: r.periodId })) },
          characters: { create: source.characters.map((r) => ({ characterId: r.characterId, role: r.role })) },
          events: { create: source.events.map((r) => ({ eventId: r.eventId })) },
          media: { create: source.media.map((r) => ({
            type: r.type, url: r.url, title: r.title, description: r.description, displayOrder: r.displayOrder,
          })) },
        },
        include: { topics: true, periods: true, characters: true, events: true, media: true },
      });
    });
  }

  async publish(lessonId: string, revisionId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`lesson-revision:${lessonId}`}, 0))`;
      const lesson = await tx.lesson.findUnique({ where: { id: lessonId }, select: { id: true } });
      if (!lesson) throw new NotFoundException('Lesson not found');
      const revision = await tx.lessonRevision.findUnique({ where: { id: revisionId } });
      if (!revision || revision.lessonId !== lessonId) throw new NotFoundException('Lesson revision not found');
      if (revision.status !== 'DRAFT') throw new ConflictException('Only DRAFT revisions can be published');
      if (!revision.title.trim() || !revision.content.trim()) {
        throw new BadRequestException('Lesson revision needs a title and content');
      }
      const published = await tx.lessonRevision.update({
        where: { id: revisionId }, data: { status: 'PUBLISHED', publishedAt: new Date() },
      });
      await tx.lesson.update({
        where: { id: lessonId }, data: { currentRevisionId: revisionId, status: 'PUBLISHED' },
      });
      return published;
    });
    this.indexing?.triggerAsyncReindex(lessonId);
    return result;
  }
}
