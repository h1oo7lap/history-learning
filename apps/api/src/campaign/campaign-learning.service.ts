import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import { QuizzesService } from '../quizzes/quizzes.service';
import { resolveCampaignRevision } from './campaign-revision-access';

@Injectable()
export class CampaignLearningService {
  constructor(private readonly prisma: PrismaService, private readonly progress: ProgressService, private readonly quizzes: QuizzesService) { }

  getLesson(userId: string, nodeId: string) {
    return this.prisma.$transaction(async (tx) => {
      const access = await resolveCampaignRevision(tx, userId, nodeId, 'LESSON', 'READ');
      if (access.type !== 'LESSON') throw new NotFoundException('Lesson activity không tồn tại');
      const revision = await tx.lessonRevision.findFirst({
        where: { id: access.revisionId, lessonId: access.lessonId, status: 'PUBLISHED', lesson: { status: 'PUBLISHED' } },
        include: {
          lesson: { include: { grade: { include: { educationLevel: true } } } },
          topics: { include: { topic: true } }, periods: { include: { period: true } },
          characters: { include: { character: true } }, events: { include: { event: true } },
          media: { orderBy: { displayOrder: 'asc' } },
        },
      });
      if (!revision) throw new NotFoundException('Lesson revision không tồn tại');
      const quizActivity = await tx.nodeActivity.findFirst({ where: { nodeId, type: 'QUIZ', quizRevision: { status: 'PUBLISHED' } }, select: { quizRevision: { select: { quizId: true, title: true, description: true, timeLimit: true, passScore: true } } } });
      const completion = await tx.lessonRevisionCompletion.findUnique({ where: { userId_lessonRevisionId: { userId, lessonRevisionId: revision.id } } });
      const { lesson, ...snapshot } = revision;
      const nodeProgress = await tx.nodeProgress.findFirst({ where: { userId, nodeId }, include: { enrollment: { select: { status: true } }, activities: { include: { activity: { select: { type: true } } } } } });
      const quiz = nodeProgress?.status === 'IN_PROGRESS' && nodeProgress.enrollment.status === 'IN_PROGRESS' && !nodeProgress.activities.some(p => p.status === 'COMPLETED' && p.activity.type === 'QUIZ') ? quizActivity?.quizRevision : null;
      return {
        ...lesson,
        ...snapshot,
        contentJson: snapshot.contentJson ?? lesson.contentJson,
        thumbnail: snapshot.thumbnail ?? lesson.thumbnail,
        id: lesson.id,
        currentRevisionId: revision.id,
        revisionId: revision.id,
        revisionCompleted: !!completion,
        quiz: quiz ? { ...quiz, id: quiz.quizId, status: 'PUBLISHED' } : null,
        nextLesson: null,
      };
    }, { timeout: 20000, maxWait: 5000 });
  }

  completeLesson(userId: string, nodeId: string) {
    return this.progress.completeLesson(userId, '', nodeId);
  }

  startQuiz(userId: string, role: string, nodeId: string) {
    return this.quizzes.startQuiz(userId, role, '', nodeId);
  }
}
