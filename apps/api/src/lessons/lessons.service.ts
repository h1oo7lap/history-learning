import { scopeFilters } from '../common/admin-scope';
import { Injectable, Optional, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LessonIndexingService } from '../ai/lesson-indexing.service';
import { ProgressStatus, PublishStatus } from '@history-learning/shared';
import {
  assertLessonUnlockedForUser,
  computeGradeLessonUnlockMap,
  type LessonUnlockInfo,
} from './lesson-unlock.util';
import { Prisma } from '../generated/prisma/client';
import type {
  CreateLessonDto,
  UpdateLessonDto,
  LessonListQueryDto,
  ContentJsonDto,
} from '@history-learning/shared';
import { PrismaService } from '../common/prisma/prisma.service';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';
import { paginate, getPaginationArgs } from '../common/pagination/paginate';
import { slugify, uniqueSlug } from '../common/utils/slugify';
import {
  sanitizeContent,
  blocksToHtml,
  hasTextContent,
} from '../common/utils/html';

/** Fields included when returning a lesson in admin/public detail (includes contentJson) */
const LESSON_INCLUDE = {
  grade: { include: { educationLevel: true } },
  topics: { include: { topic: true } },
  periods: { include: { period: true } },
  characters: { include: { character: true } },
  events: { include: { event: true } },
  media: { orderBy: { displayOrder: 'asc' as const } },
  quizzes: { include: { quiz: true } },
} as const;

/** Fields for list endpoints — excludes content/contentJson for performance */
const LESSON_LIST_SELECT = {
  id: true,
  gradeId: true,
  title: true,
  slug: true,
  summary: true,
  thumbnail: true,
  difficulty: true,
  estimatedTime: true,
  displayOrder: true,
  status: true,
  isFeatured: true,
  createdAt: true,
  updatedAt: true,
  // content and contentJson intentionally excluded from list
  grade: true,
  topics: { include: { topic: true } },
} as const;

@Injectable()
export class LessonsService {
  /** Cloudinary cloud name for URL validation */
  private readonly cloudName: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Optional()
    @Inject(forwardRef(() => LessonIndexingService))
    private readonly indexingService?: LessonIndexingService,
  ) {
    this.cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME', '');
  }

  // ---------------------------------------------------------------------------
  // Public helpers
  // ---------------------------------------------------------------------------

  /**
   * Public list — only PUBLISHED lessons.
   * Supports pagination + optional search + grade/topic/period/difficulty filter.
   * Does NOT return content or contentJson.
   */
  async findAllPublic(
    query: LessonListQueryDto,
    user?: { id?: string; gradeId?: string | null; role?: string },
  ) {
    const { skip, take, page, pageSize } = getPaginationArgs(query);

    let gradeFilter: Prisma.GradeWhereInput | undefined;
    let isFeaturedFilter: boolean | undefined = query.isFeatured;

    if (user?.role === 'ADMIN') {
      // Admin sees everything according to query params
    } else if (user?.gradeId) {
      // Student with gradeId: can only view lessons with rank <= user's grade rank
      const userGrade = await this.prisma.grade.findUnique({
        where: { id: user.gradeId },
        include: { educationLevel: true },
      });
      if (userGrade) {
        const userLevelOrder = userGrade.educationLevel?.displayOrder ?? 1;
        const userGradeOrder = userGrade.displayOrder;
        gradeFilter = {
          OR: [
            {
              educationLevel: {
                displayOrder: { lt: userLevelOrder },
              },
            },
            {
              AND: [
                {
                  educationLevel: {
                    displayOrder: userLevelOrder,
                  },
                },
                { displayOrder: { lte: userGradeOrder } },
              ],
            },
          ],
        };
      }
    } else {
      // Guests / new users without gradeId: only see isFeatured = true
      isFeaturedFilter = true;
    }

    const where: Prisma.LessonWhereInput = {
      status: PublishStatus.PUBLISHED,
      ...(isFeaturedFilter !== undefined ? { isFeatured: isFeaturedFilter } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
      ...(query.gradeId ? { gradeId: query.gradeId } : {}),
      ...(gradeFilter ? { grade: gradeFilter } : {}),
      ...(query.topicId
        ? { topics: { some: { topicId: query.topicId } } }
        : {}),
      ...(query.periodId
        ? { periods: { some: { periodId: query.periodId } } }
        : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.lesson.findMany({
        where,
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        skip,
        take,
        select: LESSON_LIST_SELECT,
      }),
      this.prisma.lesson.count({ where }),
    ]);

    if (!user?.id || items.length === 0) {
      return paginate(items, total, { page, pageSize });
    }

    const gradeUnlockMap =
      user.role !== 'ADMIN' && user.gradeId
        ? await computeGradeLessonUnlockMap(this.prisma, user.id, user.gradeId)
        : new Map<string, LessonUnlockInfo>();

    const remainingIds = items
      .filter((item) => !gradeUnlockMap.has(item.id))
      .map((item) => item.id);

    const remainingProgressList =
      remainingIds.length > 0 && this.prisma.lessonProgress?.findMany
        ? await this.prisma.lessonProgress.findMany({
            where: { userId: user.id, lessonId: { in: remainingIds } },
            select: { lessonId: true, status: true },
          })
        : [];
    const remainingProgressMap = new Map(
      remainingProgressList.map((p) => [p.lessonId, p.status]),
    );

    const enrichedItems = items.map((item) => {
      const gradeInfo = gradeUnlockMap.get(item.id);
      if (gradeInfo) {
        return {
          ...item,
          unlockStatus: gradeInfo.unlockStatus,
          unlockRequirement: gradeInfo.unlockRequirement,
        };
      }
      const progress = remainingProgressMap.get(item.id);
      const unlockStatus =
        progress === ProgressStatus.COMPLETED
          ? ('COMPLETED' as const)
          : progress === ProgressStatus.IN_PROGRESS
            ? ('IN_PROGRESS' as const)
            : ('AVAILABLE' as const);
      return {
        ...item,
        unlockStatus,
        unlockRequirement: null,
      };
    });

    return paginate(enrichedItems, total, { page, pageSize });
  }

  /**
   * Get a single published lesson by slug (public).
   * Returns contentJson so the student renderer (round B) can display blocks.
   */
  async findOneBySlug(
    slug: string,
    user?: { id?: string; gradeId?: string | null; role?: string },
  ) {
    let lesson;

    try {
      console.log('[LESSON DEBUG] Finding lesson:', slug);

      lesson = await this.prisma.lesson.findFirst({
        where: {
          slug,
          status: PublishStatus.PUBLISHED,
        },
        include: LESSON_INCLUDE,
      });

      console.log('[LESSON DEBUG] Lesson found:', lesson?.id);
    } catch (error) {
      console.error('[LESSON DEBUG] Prisma query failed:', error);
      throw error;
    }
    if (!lesson) {
      throw new AppError(
        ErrorCodes.LESSON_NOT_FOUND,
        404,
        'Lesson not found',
      );
    }

    if (user?.role === 'ADMIN') {
      await assertLessonUnlockedForUser(this.prisma, lesson, user);
      return this.attachNextLesson(lesson, user);
    }

    if (user?.gradeId) {
      const userGrade = await this.prisma.grade.findUnique({
        where: { id: user.gradeId },
        include: { educationLevel: true },
      });
      if (userGrade) {
        const lessonLevelOrder = (lesson.grade as any)?.educationLevel?.displayOrder ?? 1;
        const lessonGradeOrder = lesson.grade.displayOrder;
        const userLevelOrder = userGrade.educationLevel?.displayOrder ?? 1;
        const userGradeOrder = userGrade.displayOrder;

        const isHigher =
          lessonLevelOrder > userLevelOrder ||
          (lessonLevelOrder === userLevelOrder && lessonGradeOrder > userGradeOrder);

        if (isHigher) {
          throw new AppError(
            ErrorCodes.LESSON_GRADE_RESTRICTED,
            403,
            'Bài học này thuộc lớp cao hơn lớp của bạn',
          );
        }
      }
      await assertLessonUnlockedForUser(this.prisma, lesson, user);
      return this.attachNextLesson(lesson, user);
    }

    // Guest or user without gradeId: only allowed to see and read isFeatured = true
    if (!lesson.isFeatured) {
      throw new AppError(
        ErrorCodes.LESSON_GRADE_RESTRICTED,
        403,
        'Bài học này thuộc lớp cao hơn lớp của bạn',
      );
    }

    return this.attachNextLesson(lesson, user);
  }

  /** Attach next published lesson in the same grade based on display order */
  private async attachNextLesson(
    lesson: any,
    user?: { id?: string; gradeId?: string | null; role?: string },
  ) {
    if (!lesson.gradeId) {
      return {
        ...lesson,
        nextLesson: null,
      };
    }

    const isGuest = !user?.role && !user?.gradeId;
    const nextLesson = await this.prisma.lesson.findFirst({
      where: {
        gradeId: lesson.gradeId,
        status: PublishStatus.PUBLISHED,
        id: { not: lesson.id },
        ...(isGuest ? { isFeatured: true } : {}),
        OR: [
          { displayOrder: { gt: lesson.displayOrder } },
          {
            displayOrder: lesson.displayOrder,
            createdAt: { lt: lesson.createdAt },
          },
        ],
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      select: { id: true, title: true, slug: true },
    });

    const firstQuiz =
      lesson.quizzes !== undefined ? (lesson.quizzes?.[0]?.quiz ?? null) : undefined;
    return {
      ...lesson,
      ...(firstQuiz !== undefined ? { quiz: firstQuiz } : {}),
      nextLesson: nextLesson ?? null,
    };
  }

  // ---------------------------------------------------------------------------
  // Admin operations
  // ---------------------------------------------------------------------------

  /**
   * Admin list — all statuses.
   * Supports pagination + search + status/grade/topic/difficulty filters.
   * Does NOT return content or contentJson.
   */
  async adminFindAll(query: LessonListQueryDto, scope?: string) {
    const { skip, take, page, pageSize } = getPaginationArgs(query);

    const where = {
      AND: [scopeFilters(scope).lesson],
      ...(query.status ? { status: query.status } : {}),
      ...(query.isFeatured !== undefined ? { isFeatured: query.isFeatured } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
      ...(query.gradeId ? { gradeId: query.gradeId } : {}),
      ...(query.topicId
        ? { topics: { some: { topicId: query.topicId } } }
        : {}),
      ...(query.periodId
        ? { periods: { some: { periodId: query.periodId } } }
        : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.lesson.findMany({
        where,
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        skip,
        take,
        select: LESSON_LIST_SELECT,
      }),
      this.prisma.lesson.count({ where }),
    ]);

    return paginate(items, total, { page, pageSize });
  }

  /**
   * Get a single lesson by ID (admin) — includes all relations + contentJson.
   */
  async adminFindOne(id: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: LESSON_INCLUDE,
    });
    if (!lesson) {
      throw new AppError(
        ErrorCodes.LESSON_NOT_FOUND,
        404,
        'Lesson not found',
      );
    }
    return lesson;
  }

  /**
   * Create a new lesson with relations.
   * Auto-generates slug from title if not provided.
   * Validates all relation IDs before creating.
   *
   * When contentJson is provided:
   *   - Validates Cloudinary URLs against this project's cloud name
   *   - Auto-generates `content` (HTML) from text blocks
   *   - Client-supplied `content` is ignored
   * When contentJson is null/absent:
   *   - Uses client-supplied `content` through sanitizeContent
   */
  async adminCreate(dto: CreateLessonDto) {
    // Generate slug
    const baseSlug = dto.slug ?? slugify(dto.title);
    const slug = await uniqueSlug(baseSlug, (s) =>
      this.prisma.lesson
        .findUnique({ where: { slug: s } })
        .then(Boolean),
    );

    // Validate relation IDs
    await this.validateRelationIds(dto);

    // Resolve content
    const { content, contentJson } = this.resolveContent(dto.content, dto.contentJson);

    // Publish validation
    const status = dto.status ?? PublishStatus.DRAFT;
    if (status === PublishStatus.PUBLISHED) {
      this.validatePublish(dto.title, content, contentJson, dto.gradeId);
    }

    const created = await this.prisma.lesson.create({
      data: {
        title: dto.title,
        slug,
        summary: dto.summary ?? null,
        content,
        contentJson: contentJson != null ? (contentJson as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        thumbnail: dto.thumbnail ?? null,
        difficulty: dto.difficulty,
        estimatedTime: dto.estimatedTime,
        displayOrder: dto.displayOrder,
        status,
        isFeatured: dto.isFeatured ?? false,
        gradeId: dto.gradeId,
        topics: {
          create: (dto.topicIds ?? []).map((topicId) => ({ topicId })),
        },
        periods: {
          create: (dto.periodIds ?? []).map((periodId) => ({ periodId })),
        },
        characters: {
          create: (dto.characters ?? []).map((c) => ({
            characterId: c.characterId,
            role: c.role ?? null,
          })),
        },
        events: {
          create: (dto.eventIds ?? []).map((eventId) => ({ eventId })),
        },
        media: {
          // Note: content media (images/audio/video in lesson body) now lives in contentJson.
          // LessonMedia table is kept for supplemental file attachments.
          create: (dto.media ?? []).map((m, i) => ({
            type: m.type,
            url: m.url,
            title: m.title ?? null,
            description: m.description ?? null,
            displayOrder: m.displayOrder ?? i,
          })),
        },
      },
      include: LESSON_INCLUDE,
    });

    this.indexingService?.triggerAsyncReindex(created.id);
    return created;
  }

  /**
   * Update a lesson by ID.
   * Handles slug uniqueness, relation sync (delete-then-create), and publish validation.
   */
  async adminUpdate(id: string, dto: UpdateLessonDto) {
    const existing = await this.adminFindOne(id); // throws 404 if not found

    // Slug handling
    let slug = existing.slug;
    if (dto.slug && dto.slug !== existing.slug) {
      const conflict = await this.prisma.lesson.findUnique({
        where: { slug: dto.slug },
      });
      if (conflict) {
        throw new AppError(ErrorCodes.SLUG_TAKEN, 409, 'Slug is already taken');
      }
      slug = dto.slug;
    } else if (dto.title && dto.title !== existing.title && !dto.slug) {
      const baseSlug = slugify(dto.title);
      slug = await uniqueSlug(baseSlug, (s) =>
        this.prisma.lesson
          .findFirst({ where: { slug: s, NOT: { id } } })
          .then(Boolean),
      );
    }

    // Validate relation IDs (only for provided arrays)
    await this.validateRelationIds(dto);

    // Resolve content for the final state
    // dto.contentJson: undefined = not touched; null = clear (back to HTML); object = set new blocks
    const rawExistingJson = existing.contentJson;
    // Cast only if it's a real ContentJson object (has version + blocks array)
    const existingContentJson: ContentJsonDto | null =
      rawExistingJson != null &&
      typeof rawExistingJson === 'object' &&
      !Array.isArray(rawExistingJson) &&
      'blocks' in rawExistingJson &&
      Array.isArray((rawExistingJson as { blocks: unknown }).blocks)
        ? (rawExistingJson as unknown as ContentJsonDto)
        : null;
    const incomingContentJson: ContentJsonDto | null | undefined = dto.contentJson;

    let finalContent: string;
    let finalContentJson: ContentJsonDto | null;

    if (incomingContentJson !== undefined) {
      // Client explicitly provided contentJson (new blocks or null to clear)
      const rawContent = dto.content ?? existing.content;
      const resolved = this.resolveContent(rawContent, incomingContentJson);
      finalContent = resolved.content;
      finalContentJson = resolved.contentJson;
    } else {
      // contentJson not touched — use existing
      if (existingContentJson !== null) {
        // Still in block mode: regenerate content from existing blocks
        finalContent = dto.content !== undefined
          ? dto.content
          : blocksToHtml(existingContentJson);
        finalContentJson = existingContentJson;
      } else {
        // Legacy HTML mode: use dto.content if provided
        finalContent = dto.content !== undefined
          ? sanitizeContent(dto.content)
          : existing.content;
        finalContentJson = null;
      }
    }

    // Determine final status for publish validation
    const newStatus = dto.status ?? existing.status;
    if (newStatus === PublishStatus.PUBLISHED) {
      const finalTitle = dto.title ?? existing.title;
      const finalGradeId =
        dto.gradeId !== undefined
          ? dto.gradeId
          : existing.gradeId;
      this.validatePublish(finalTitle, finalContent, finalContentJson, finalGradeId);
    }

    // Build the update within a transaction for relation sync
    const updated = await this.prisma.$transaction(async (tx) => {
      // Sync relations: delete all, then re-create (only for provided arrays)
      if (dto.topicIds !== undefined) {
        await tx.lessonTopic.deleteMany({ where: { lessonId: id } });
      }
      if (dto.periodIds !== undefined) {
        await tx.lessonPeriod.deleteMany({ where: { lessonId: id } });
      }
      if (dto.characters !== undefined) {
        await tx.lessonCharacter.deleteMany({ where: { lessonId: id } });
      }
      if (dto.eventIds !== undefined) {
        await tx.lessonEvent.deleteMany({ where: { lessonId: id } });
      }
      if (dto.media !== undefined) {
        await tx.lessonMedia.deleteMany({ where: { lessonId: id } });
      }

      return tx.lesson.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          slug,
          ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
          content: finalContent,
          contentJson: finalContentJson != null ? (finalContentJson as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
          ...(dto.thumbnail !== undefined ? { thumbnail: dto.thumbnail } : {}),
          ...(dto.difficulty !== undefined
            ? { difficulty: dto.difficulty }
            : {}),
          ...(dto.estimatedTime !== undefined
            ? { estimatedTime: dto.estimatedTime }
            : {}),
          ...(dto.displayOrder !== undefined
            ? { displayOrder: dto.displayOrder }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
          ...(dto.gradeId !== undefined ? { gradeId: dto.gradeId } : {}),
          ...(dto.topicIds !== undefined
            ? {
                topics: {
                  create: dto.topicIds.map((topicId) => ({ topicId })),
                },
              }
            : {}),
          ...(dto.periodIds !== undefined
            ? {
                periods: {
                  create: dto.periodIds.map((periodId) => ({ periodId })),
                },
              }
            : {}),
          ...(dto.characters !== undefined
            ? {
                characters: {
                  create: dto.characters.map((c) => ({
                    characterId: c.characterId,
                    role: c.role ?? null,
                  })),
                },
              }
            : {}),
          ...(dto.eventIds !== undefined
            ? {
                events: {
                  create: dto.eventIds.map((eventId) => ({ eventId })),
                },
              }
            : {}),
          ...(dto.media !== undefined
            ? {
                media: {
                  create: dto.media.map((m, i) => ({
                    type: m.type,
                    url: m.url,
                    title: m.title ?? null,
                    description: m.description ?? null,
                    displayOrder: m.displayOrder ?? i,
                  })),
                },
              }
            : {}),
        },
        include: LESSON_INCLUDE,
      });
    });

    this.indexingService?.triggerAsyncReindex(updated.id);
    return updated;
  }

  /**
   * Soft-delete a lesson by setting status to ARCHIVED.
   */
  async adminDelete(id: string) {
    await this.adminFindOne(id); // throws 404 if not found
    await this.prisma.lesson.update({
      where: { id },
      data: { status: PublishStatus.ARCHIVED },
    });
    this.indexingService?.triggerAsyncReindex(id);
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * Resolve the final content and contentJson to store.
   *
   * Rules:
   * - If contentJson is provided (non-null): validate Cloudinary cloud name,
   *   generate HTML from text blocks, ignore client content.
   * - If contentJson is null or undefined: sanitize client-supplied HTML.
   */
  private resolveContent(
    clientContent: string,
    contentJson: ContentJsonDto | null | undefined,
  ): { content: string; contentJson: ContentJsonDto | null } {
    if (contentJson != null) {
      // Validate Cloudinary cloud name for image/audio URLs
      if (this.cloudName) {
        this.validateCloudinaryUrls(contentJson);
      }
      const html = blocksToHtml(contentJson);
      return { content: html, contentJson };
    }

    // Legacy HTML mode
    return {
      content: sanitizeContent(clientContent),
      contentJson: null,
    };
  }

  /**
   * Validate that all image/audio block URLs belong to this project's Cloudinary cloud
   * when hosted on res.cloudinary.com.
   * Throws VALIDATION_ERROR if a Cloudinary URL has the wrong cloud name path.
   */
  private validateCloudinaryUrls(contentJson: ContentJsonDto): void {
    const expectedPrefix = `/${this.cloudName}/`;
    const errors: string[] = [];

    for (const block of contentJson.blocks) {
      if (block.type === 'image' || block.type === 'audio') {
        try {
          const url = new URL(block.url);
          // If URL is from Cloudinary, ensure it belongs to this project's cloud
          if (
            url.hostname === 'res.cloudinary.com' &&
            !url.pathname.startsWith(expectedPrefix)
          ) {
            errors.push(
              `Block "${block.id}": Cloudinary URL path must start with "${expectedPrefix}" (got "${url.pathname.slice(0, 30)}...")`,
            );
          }
        } catch {
          errors.push(`Block "${block.id}": invalid URL`);
        }
      }
    }

    if (errors.length > 0) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        400,
        errors.join('; '),
      );
    }
  }

  /**
   * Validate that all referenced relation IDs exist in the database.
   * Throws VALIDATION_ERROR with details if any are missing.
   */
  private async validateRelationIds(
    dto: Partial<Pick<CreateLessonDto, 'gradeId' | 'topicIds' | 'periodIds' | 'characters' | 'eventIds'>>,
  ) {
    const errors: string[] = [];

    if (dto.gradeId) {
      const found = await this.prisma.grade.count({
        where: { id: dto.gradeId },
      });
      if (found === 0) {
        errors.push('Grade ID is invalid');
      }
    }

    if (dto.topicIds?.length) {
      const found = await this.prisma.topic.count({
        where: { id: { in: dto.topicIds } },
      });
      if (found !== dto.topicIds.length) {
        errors.push('One or more topic IDs are invalid');
      }
    }

    if (dto.periodIds?.length) {
      const found = await this.prisma.historicalPeriod.count({
        where: { id: { in: dto.periodIds } },
      });
      if (found !== dto.periodIds.length) {
        errors.push('One or more period IDs are invalid');
      }
    }

    if (dto.characters?.length) {
      const charIds = dto.characters.map((c) => c.characterId);
      const found = await this.prisma.historicalCharacter.count({
        where: { id: { in: charIds } },
      });
      if (found !== charIds.length) {
        errors.push('One or more character IDs are invalid');
      }
    }

    if (dto.eventIds?.length) {
      const found = await this.prisma.historicalEvent.count({
        where: { id: { in: dto.eventIds } },
      });
      if (found !== dto.eventIds.length) {
        errors.push('One or more event IDs are invalid');
      }
    }

    if (errors.length) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        400,
        errors.join('; '),
      );
    }
  }

  /**
   * Validate publish requirements:
   * - title must not be empty
   * - content (derived) must have at least some text (not just image/video/audio)
   * - grade must be present
   *
   * A lesson with only image/audio/video blocks (no text) CANNOT be published.
   */
  private validatePublish(
    title: string,
    content: string,
    contentJson: ContentJsonDto | null,
    gradeId?: string,
  ) {
    const errors: string[] = [];

    if (!title || title.trim().length === 0) {
      errors.push('Title is required for publishing');
    }

    // When contentJson is present, check that there's at least one text block
    if (contentJson !== null) {
      if (!hasTextContent(contentJson.blocks)) {
        errors.push(
          'Content is required for publishing: at least one text block must be present',
        );
      }
    } else {
      // Legacy HTML mode: check content is not empty
      if (!content || content.trim().length === 0) {
        errors.push('Content is required for publishing');
      }
    }

    if (!gradeId || gradeId.trim().length === 0) {
      errors.push('Grade is required for publishing');
    }

    if (errors.length) {
      throw new AppError(
        ErrorCodes.PUBLISH_VALIDATION_FAILED,
        422,
        errors.join('; '),
      );
    }
  }
}
