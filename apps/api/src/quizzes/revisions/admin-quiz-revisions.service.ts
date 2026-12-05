import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

/** Stage 28A: append-only quiz revision authoring. No legacy rows are overwritten. */
@Injectable()
export class AdminQuizRevisionsService {
  constructor(private readonly prisma: PrismaService) {}

  async detail(quizId: string, revisionId: string) {
    const row = await this.prisma.quizRevision.findUnique({ where: { id: revisionId }, include: { questions: { include: { answers: true }, orderBy: { displayOrder: 'asc' } } } });
    if (!row || row.quizId !== quizId) throw new NotFoundException('Revision not found');
    return row;
  }

  async edit(quizId: string, revisionId: string, body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Invalid body');
    const b = body as Record<string, unknown>;
    if (typeof b.title !== 'string' || !b.title.trim()) throw new BadRequestException('Title required');
    const title = b.title.trim();
    return this.prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`quiz-revision:${quizId}`}, 0))`;
      const row = await tx.quizRevision.findUnique({ where: { id: revisionId } });
      if (!row || row.quizId !== quizId) throw new NotFoundException('Revision not found');
      if (row.status !== 'DRAFT') throw new ConflictException('Only DRAFT revisions can be edited');
      if (!Array.isArray(b.questions) || b.questions.length < 1 || b.questions.length > 100) throw new BadRequestException('Invalid questions');
      const questions = b.questions.map((q: Record<string, unknown>, displayOrder: number) => {
        if (!q || typeof q.content !== 'string' || !q.content.trim() || !Array.isArray(q.answers) || q.answers.length < 2 || q.answers.length > 20) throw new BadRequestException('Invalid question');
        const type = q.type;
        if (type !== 'SINGLE_CHOICE' && type !== 'MULTIPLE_CHOICE' && type !== 'TRUE_FALSE') throw new BadRequestException('Invalid question type');
        const points = q.points;
        if (typeof points !== 'number' || !Number.isSafeInteger(points) || points < 1 || points > 1000) throw new BadRequestException('Invalid points');
        const answers = q.answers.map((a: Record<string, unknown>, displayOrder: number) => {
          if (!a || typeof a.content !== 'string' || !a.content.trim() || typeof a.isCorrect !== 'boolean') throw new BadRequestException('Invalid answer');
          return { content: a.content, isCorrect: a.isCorrect, displayOrder };
        });
        const correct = answers.filter(a => a.isCorrect).length;
        if (!correct || (type !== 'MULTIPLE_CHOICE' && correct !== 1) || (type === 'TRUE_FALSE' && answers.length !== 2)) throw new BadRequestException('Invalid correct answers');
        return { content: q.content, type: type as 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE', points, explanation: typeof q.explanation === 'string' ? q.explanation : null, displayOrder, answers: { create: answers } };
      });
      await tx.revisionAnswer.deleteMany({ where: { question: { quizRevisionId: revisionId } } });
      await tx.revisionQuestion.deleteMany({ where: { quizRevisionId: revisionId } });
      return tx.quizRevision.update({ where: { id: revisionId }, data: { title, questions: { create: questions } } });
    });
  }

  async createDraft(quizId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize version allocation and publish for this quiz, across processes.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`quiz-revision:${quizId}`}, 0))`;
      const quiz = await tx.quiz.findUnique({
        where: { id: quizId },
        include: {
          currentRevision: { include: { questions: { include: { answers: true }, orderBy: { displayOrder: 'asc' } } } },
          questions: { include: { answers: true }, orderBy: { displayOrder: 'asc' } },
        },
      });
      if (!quiz) throw new NotFoundException('Quiz not found');
      const last = await tx.quizRevision.findFirst({ where: { quizId }, orderBy: { version: 'desc' }, select: { version: true } });
      const source = quiz.currentRevision?.questions ?? quiz.questions;
      return tx.quizRevision.create({
        data: {
          quizId,
          version: (last?.version ?? 0) + 1,
          title: quiz.currentRevision?.title ?? quiz.title,
          description: quiz.currentRevision?.description ?? quiz.description,
          passScore: quiz.currentRevision?.passScore ?? quiz.passScore,
          timeLimit: quiz.currentRevision?.timeLimit ?? quiz.timeLimit,
          status: 'DRAFT',
          questions: {
            create: source.map((q) => ({
              content: q.content,
              type: q.type,
              points: q.points,
              explanation: q.explanation,
              displayOrder: q.displayOrder,
              answers: { create: q.answers.map((a) => ({ content: a.content, isCorrect: a.isCorrect, displayOrder: a.displayOrder })) },
            })),
          },
        },
        include: { questions: { include: { answers: true } } },
      });
    });
  }

  async publish(quizId: string, revisionId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`quiz-revision:${quizId}`}, 0))`;
      const quiz = await tx.quiz.findUnique({ where: { id: quizId }, select: { id: true } });
      if (!quiz) throw new NotFoundException('Quiz not found');
      const revision = await tx.quizRevision.findUnique({
        where: { id: revisionId },
        include: { questions: { include: { answers: true } } },
      });
      if (!revision || revision.quizId !== quizId) throw new NotFoundException('Revision not found for quiz');
      if (revision.status !== 'DRAFT') throw new ConflictException('Only DRAFT revisions can be published');
      if (!revision.questions.length) throw new BadRequestException('Quiz revision has no questions');
      for (const q of revision.questions) {
        if (!q.answers.length || !q.answers.some((a) => a.isCorrect)) {
          throw new BadRequestException(`Question ${q.id} needs answers and a correct answer`);
        }
        if (q.points <= 0) throw new BadRequestException(`Question ${q.id} needs positive points`);
      }
      // First publish revision; Stage 13 guards make published content immutable.
      const published = await tx.quizRevision.update({
        where: { id: revisionId }, data: { status: 'PUBLISHED', publishedAt: new Date() },
      });
      // Pointer update and status commit atomically. Existing attempts retain their pinned revision.
      await tx.quiz.update({ where: { id: quizId }, data: { currentRevisionId: revisionId, status: 'PUBLISHED' } });
      return published;
    });
  }
}
