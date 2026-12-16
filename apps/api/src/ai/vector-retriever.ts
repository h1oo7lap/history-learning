import { Injectable, Inject, Optional, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import { EMBEDDING_PROVIDER, type EmbeddingProvider } from './embedding.provider';
import {
  type Retriever,
  type RetrieveParams,
  type RetrieverResult,
  type RetrievedSegment,
} from './retriever.interface';
import { resolveEffectiveQuery } from './retrieval';
import { AI } from '@history-learning/shared';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';
import type { Env } from '../common/config/env.schema';

interface RawChunkRow {
  chunkId: string;
  lessonId: string;
  chunkIndex: number;
  heading: string | null;
  content: string;
  title: string;
  slug: string;
  gradeId: string;
  score: number;
  rn: bigint | number;
  lexicalScore?: number;
}

@Injectable()
export class VectorRetriever implements Retriever {
  private readonly threshold: number;
  private readonly topK = 4;
  private readonly scopedTopK = 8;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(EMBEDDING_PROVIDER) private readonly embeddingProvider: EmbeddingProvider,
    @Optional() private readonly configService?: ConfigService<Env>,
  ) {
    const configuredThreshold = this.configService?.get<number>('AI_SIMILARITY_THRESHOLD');
    this.threshold =
      typeof configuredThreshold === 'number' && !isNaN(configuredThreshold)
        ? configuredThreshold
        : AI.SIMILARITY_THRESHOLD ?? 0.65;
  }

  async retrieve(params: RetrieveParams): Promise<RetrieverResult> {
    const { question, history, lessonId, gradeId, maxGradeRank, isFeatured, excludeLessonIds } = params;

    // 1. Resolve follow-up effective query (reusing existing tested helper)
    const effectiveQuery = resolveEffectiveQuery(question, history);

    // 2. Validate lessonId if given
    if (lessonId) {
      const lesson = await this.prisma.lesson.findUnique({
        where: { id: lessonId },
        select: { id: true, status: true },
      });

      if (!lesson) {
        throw new AppError(
          ErrorCodes.LESSON_NOT_FOUND,
          HttpStatus.NOT_FOUND,
          'Bài học không tồn tại',
        );
      }

      if (lesson.status !== 'PUBLISHED') {
        throw new AppError(
          ErrorCodes.LESSON_NOT_PUBLISHED,
          HttpStatus.NOT_FOUND,
          'Bài học chưa được xuất bản',
        );
      }
    }

    // 3. Generate query embedding
    const queryVector = await this.embeddingProvider.embedQuery(effectiveQuery);
    const vectorStr = `[${queryVector.join(',')}]`;

    // 4. Query pgvector
    const rows = await this.queryChunks(vectorStr, effectiveQuery, {
      gradeId: lessonId ? undefined : gradeId,
      lessonId,
      maxGradeRank: lessonId ? undefined : maxGradeRank,
      isFeatured: lessonId ? undefined : isFeatured,
      excludeLessonIds: lessonId ? undefined : excludeLessonIds,
    });

    // 5. Filter by threshold and relative score margin from top score
    const topScore = Math.max(0, ...rows.map(r => r.score));
    const minRelativeScore = topScore - AI.RELATIVE_SCORE_MARGIN;

    const acceptedRows = rows.filter(
      (r) => r.score >= this.threshold && r.score >= minRelativeScore - 1e-9,
    );
    // A relevant anchor permits additional evidence from the same explicitly selected lesson.
    // Never expand a rejected query or cross lesson boundaries.
    const evidenceRows = lessonId && acceptedRows.length > 0
      ? rows.filter(r => r.lessonId === lessonId).slice(0, this.scopedTopK)
      : acceptedRows;
    const accepted = evidenceRows.length > 0;

    if (!accepted) {
      return {
        accepted: false,
        effectiveQuery,
        segments: [],
        sources: [],
      };
    }

    const segments: RetrievedSegment[] = evidenceRows.map((r) => ({
      lessonId: r.lessonId,
      slug: r.slug,
      title: r.title,
      heading: r.heading ?? undefined,
      content: r.content,
      score: Number(r.score),
    }));

    // Deduplicate sources by lessonId
    const seenLessonIds = new Set<string>();
    const sources: Array<{ lessonId: string; title: string; slug: string }> = [];

    for (const seg of segments) {
      if (!seenLessonIds.has(seg.lessonId)) {
        seenLessonIds.add(seg.lessonId);
        sources.push({
          lessonId: seg.lessonId,
          title: seg.title,
          slug: seg.slug,
        });
      }
    }

    return {
      accepted: true,
      effectiveQuery,
      segments,
      sources,
    };
  }

  private async queryChunks(
    vectorStr: string,
    effectiveQuery: string,
    filters: {
      gradeId?: string;
      lessonId?: string;
      maxGradeRank?: number;
      isFeatured?: boolean;
      excludeLessonIds?: string[];
    },
  ): Promise<RawChunkRow[]> {
    const { gradeId, lessonId, maxGradeRank, isFeatured, excludeLessonIds } = filters;
    const excludedIds =
      excludeLessonIds && excludeLessonIds.length > 0 ? excludeLessonIds : null;

    // Rank with lexical evidence as a bounded bonus; retain cosine as the acceptance gate.
    const result = await this.prisma.$queryRaw<RawChunkRow[]>`
      WITH eligible_chunks AS (
        SELECT lc.id, lc."lessonId", lc."chunkIndex", lc.heading, lc.content,
               lc.embedding, lc."embeddingModel", l.title
        FROM lesson_chunks lc JOIN lessons l ON l.id = lc."lessonId"
        WHERE l."currentRevisionId" IS NULL
        UNION ALL
        SELECT rc.id, r."lessonId", rc."chunkIndex", rc.heading, rc.content,
               rc.embedding, rc."embeddingModel", r.title
        FROM lesson_revision_chunks rc
        JOIN lesson_revisions r ON r.id = rc."lessonRevisionId"
        JOIN lessons l ON l.id = r."lessonId" AND l."currentRevisionId" = r.id
        WHERE r.status = 'PUBLISHED'
      ), scored AS (
        SELECT
          lc.id AS "chunkId",
          lc."lessonId",
          lc."chunkIndex",
          lc.heading,
          lc.content,
          lc.title,
          l.slug,
          l."gradeId",
          (1 - (lc.embedding <=> ${vectorStr}::vector)) AS score,
          ts_rank_cd(
            to_tsvector('simple', coalesce(lc.title, '') || ' ' || coalesce(lc.heading, '') || ' ' || lc.content),
            COALESCE((SELECT string_agg(quote_literal(term), ' | ')::tsquery
              FROM unnest(tsvector_to_array(to_tsvector('simple', ${effectiveQuery}))) AS terms(term)
              WHERE char_length(term) >= 3 OR term ~ '^[0-9]+$'), ''::tsquery), 32
          ) AS "lexicalScore"
        FROM eligible_chunks lc
        JOIN lessons l ON lc."lessonId" = l.id
        JOIN grades g ON l."gradeId" = g.id
        LEFT JOIN education_levels e ON g."educationLevelId" = e.id
        WHERE l.status = 'PUBLISHED'
          AND lc.embedding IS NOT NULL
          AND lc."embeddingModel" = ${this.embeddingProvider.modelIdentifier}
          AND (${lessonId ?? null}::text IS NULL OR lc."lessonId" = ${lessonId})
          AND (${gradeId ?? null}::text IS NULL OR l."gradeId" = ${gradeId})
          AND (${maxGradeRank ?? null}::int IS NULL OR (COALESCE(e."displayOrder", 1) * 100 + g."displayOrder") <= ${maxGradeRank})
          AND (${isFeatured ?? null}::boolean IS NULL OR l."isFeatured" = ${isFeatured})
          AND (${excludedIds}::text[] IS NULL OR NOT (lc."lessonId" = ANY(${excludedIds}::text[])))
      ), ranked AS (
        SELECT *, ROW_NUMBER() OVER (
          PARTITION BY "lessonId"
          ORDER BY (score + 0.10 * "lexicalScore") DESC, "chunkId"
        ) AS rn
        FROM scored
      )
      SELECT *
      FROM ranked
      WHERE rn <= ${lessonId ? this.scopedTopK : 2}
      ORDER BY (score + 0.10 * "lexicalScore") DESC, "chunkId"
      LIMIT ${lessonId ? this.scopedTopK : this.topK}
    `;

    return result.map((r) => ({
      ...r,
      score: Number(r.score),
    }));
  }
}
