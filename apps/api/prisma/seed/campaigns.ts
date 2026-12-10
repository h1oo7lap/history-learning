import { createHash } from 'node:crypto';
import type { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';
import { publishDraftRelease } from '../../src/campaign/campaign-release-publish.js';

interface CampaignBlueprint {
  slug: string;
  gradeCode: string;
  title: string;
  description: string;
  campaignExp: number;
  node1Exp: number;
  node2Exp: number;
  node2Type: 'CHALLENGE' | 'BOSS';
  interactiveType: 'MATCHING' | 'MINIGAME';
  interactiveTitle: string;
  interactiveConfig: Record<string, unknown>;
}

const BLUEPRINTS: CampaignBlueprint[] = [
  {
    slug: 'hanh-trinh-lop-4-dung-nuoc',
    gradeCode: 'GRADE_4',
    title: 'Bình minh Đất Việt (Lớp 4)',
    description:
      'Khám phá cội nguồn dân tộc từ thời Hùng Vương – An Dương Vương đến cuộc khởi nghĩa Hai Bà Trưng qua bài học, trò chơi ghép cặp và thử thách.',
    campaignExp: 150,
    node1Exp: 50,
    node2Exp: 75,
    node2Type: 'CHALLENGE',
    interactiveType: 'MATCHING',
    interactiveTitle: 'Ghép cặp nhân vật và dấu mốc đầu tiên',
    interactiveConfig: {
      schemaVersion: 1,
      kind: 'matching',
      instructions: 'Hãy nối mỗi nhân vật/biểu tượng với dấu mốc lịch sử tương ứng.',
      payload: {
        leftItems: [
          { id: 'hung-vuong', label: 'Các vua Hùng' },
          { id: 'an-duong-vuong', label: 'An Dương Vương' },
          { id: 'hai-ba-trung', label: 'Hai Bà Trưng' },
        ],
        rightItems: [
          { id: 'van-lang', label: 'Thành lập nước Văn Lang' },
          { id: 'au-lac', label: 'Xây thành Cổ Loa, nước Âu Lạc' },
          { id: 'me-linh', label: 'Khởi nghĩa năm 40 tại Mê Linh' },
        ],
      },
      validation: {
        correctPairs: [
          { leftId: 'hung-vuong', rightId: 'van-lang' },
          { leftId: 'an-duong-vuong', rightId: 'au-lac' },
          { leftId: 'hai-ba-trung', rightId: 'me-linh' },
        ],
        explanation:
          'Các vua Hùng lập nước Văn Lang; An Dương Vương dựng nước Âu Lạc và thành Cổ Loa; Hai Bà Trưng phất cờ khởi nghĩa năm 40.',
      },
    },
  },
  {
    slug: 'hanh-trinh-lop-7-dai-viet',
    gradeCode: 'GRADE_7',
    title: 'Hào khí Đại Việt (Lớp 7)',
    description:
      'Hành trình tìm hiểu các triều đại Ngô – Đinh – Tiền Lê – Lý – Trần – Lê sơ cùng những chiến công oanh liệt bảo vệ nền độc lập.',
    campaignExp: 200,
    node1Exp: 60,
    node2Exp: 100,
    node2Type: 'BOSS',
    interactiveType: 'MINIGAME',
    interactiveTitle: 'Quyết sách lịch sử: Hội nghị Diên Hồng',
    interactiveConfig: {
      schemaVersion: 1,
      kind: 'decision',
      instructions:
        'Trước thế giặc Nguyên – Mông xâm lược Đại Việt lần thứ hai (1285), các bô lão tại Hội nghị Diên Hồng đã đồng thanh hô vang quyết tâm nào?',
      payload: {
        question: 'Lựa chọn phương án phản ánh đúng khí phách của quân dân nhà Trần tại Hội nghị Diên Hồng:',
        options: [
          { id: 'hoa', label: 'Xin hòa để giữ yên bờ cõi' },
          { id: 'danh', label: 'Đồng thanh hô "Đánh!" quyết tâm kháng chiến' },
          { id: 'rut', label: 'Rút bỏ kinh thành Thăng Long lâu dài' },
        ],
      },
      validation: {
        correctOptionId: 'danh',
        explanation:
          'Các bô lão đại diện nhân dân cả nước đã đồng thanh hô "Đánh!", thể hiện ý chí đoàn kết và quyết tâm bảo vệ đất nước thời Trần.',
      },
    },
  },
  {
    slug: 'hanh-trinh-lop-10-van-minh',
    gradeCode: 'GRADE_10',
    title: 'Dòng chảy Văn minh (Lớp 10)',
    description:
      'Khám phá các nền văn minh cổ đại phương Đông, phương Tây và thành tựu văn minh Đại Việt trên đất nước Việt Nam.',
    campaignExp: 250,
    node1Exp: 80,
    node2Exp: 120,
    node2Type: 'CHALLENGE',
    interactiveType: 'MATCHING',
    interactiveTitle: 'Ghép cặp nền văn minh và thành tựu tiêu biểu',
    interactiveConfig: {
      schemaVersion: 1,
      kind: 'matching',
      instructions: 'Nối mỗi nền văn minh với thành tựu đặc trưng tương ứng.',
      payload: {
        leftItems: [
          { id: 'ai-cap', label: 'Văn minh Ai Cập cổ đại' },
          { id: 'hy-lap', label: 'Văn minh Hy Lạp – La Mã' },
          { id: 'dai-viet', label: 'Văn minh Đại Việt' },
        ],
        rightItems: [
          { id: 'kim-tu-thap', label: 'Kim tự tháp và chữ tượng hình' },
          { id: 'dan-chu', label: 'Thể chế dân chủ cổ đại và triết học' },
          { id: 'van-mieu', label: 'Văn Miếu – Quốc Tử Giám và chữ Nôm' },
        ],
      },
      validation: {
        correctPairs: [
          { leftId: 'ai-cap', rightId: 'kim-tu-thap' },
          { leftId: 'hy-lap', rightId: 'dan-chu' },
          { leftId: 'dai-viet', rightId: 'van-mieu' },
        ],
        explanation:
          'Kim tự tháp gắn với Ai Cập cổ đại; Hy Lạp – La Mã nổi bật với thể chế dân chủ và triết học; Văn Miếu – Quốc Tử Giám và chữ Nôm là thành tựu của Đại Việt.',
      },
    },
  },
];

async function ensureLessonRevision(
  tx: Prisma.TransactionClient,
  lessonId: string,
): Promise<string> {
  const lesson = await tx.lesson.findUniqueOrThrow({
    where: { id: lessonId },
    include: {
      topics: true,
      periods: true,
      characters: true,
      events: true,
      media: true,
    },
  });

  if (lesson.currentRevisionId) {
    const existing = await tx.lessonRevision.findUnique({
      where: { id: lesson.currentRevisionId },
      select: { id: true, status: true },
    });
    if (existing?.status === 'PUBLISHED') return existing.id;
  }

  const latest = await tx.lessonRevision.findFirst({
    where: { lessonId },
    orderBy: { version: 'desc' },
    select: { version: true, id: true, status: true },
  });
  if (latest?.status === 'PUBLISHED') {
    await tx.lesson.update({ where: { id: lessonId }, data: { currentRevisionId: latest.id } });
    return latest.id;
  }

  const version = (latest?.version ?? 0) + 1;
  const contentHash = createHash('sha256')
    .update(JSON.stringify({ title: lesson.title, content: lesson.content, contentJson: lesson.contentJson }))
    .digest('hex');

  const rev = await tx.lessonRevision.create({
    data: {
      lessonId: lesson.id,
      version,
      title: lesson.title,
      summary: lesson.summary,
      content: lesson.content,
      contentJson: lesson.contentJson === null ? undefined : (lesson.contentJson as Prisma.InputJsonValue),
      thumbnail: lesson.thumbnail,
      difficulty: lesson.difficulty,
      estimatedTime: lesson.estimatedTime,
      contentHash,
      status: 'DRAFT',
      topics: { create: lesson.topics.map((t) => ({ topicId: t.topicId })) },
      periods: { create: lesson.periods.map((p) => ({ periodId: p.periodId })) },
      characters: { create: lesson.characters.map((c) => ({ characterId: c.characterId, role: c.role })) },
      events: { create: lesson.events.map((e) => ({ eventId: e.eventId })) },
      media: {
        create: lesson.media.map((m) => ({
          type: m.type,
          url: m.url,
          title: m.title,
          description: m.description,
          displayOrder: m.displayOrder,
        })),
      },
    },
  });

  await tx.lessonRevision.update({
    where: { id: rev.id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  await tx.lesson.update({ where: { id: lessonId }, data: { currentRevisionId: rev.id } });
  return rev.id;
}

async function ensureQuizRevision(
  tx: Prisma.TransactionClient,
  quizId: string,
): Promise<string | null> {
  const quiz = await tx.quiz.findUnique({
    where: { id: quizId },
    include: { questions: { include: { answers: { orderBy: { displayOrder: 'asc' } } }, orderBy: { displayOrder: 'asc' } } },
  });
  if (!quiz || quiz.status !== 'PUBLISHED' || quiz.questions.length === 0) return null;

  if (quiz.currentRevisionId) {
    const existing = await tx.quizRevision.findUnique({
      where: { id: quiz.currentRevisionId },
      select: { id: true, status: true },
    });
    if (existing?.status === 'PUBLISHED') return existing.id;
  }

  const latest = await tx.quizRevision.findFirst({
    where: { quizId },
    orderBy: { version: 'desc' },
    select: { version: true, id: true, status: true },
  });
  if (latest?.status === 'PUBLISHED') {
    await tx.quiz.update({ where: { id: quizId }, data: { currentRevisionId: latest.id } });
    return latest.id;
  }

  const version = (latest?.version ?? 0) + 1;
  const rev = await tx.quizRevision.create({
    data: {
      quizId: quiz.id,
      version,
      title: quiz.title,
      description: quiz.description,
      passScore: quiz.passScore,
      timeLimit: quiz.timeLimit,
      status: 'DRAFT',
      questions: {
        create: quiz.questions.map((q) => ({
          content: q.content,
          type: q.type,
          points: q.points,
          explanation: q.explanation,
          displayOrder: q.displayOrder,
          answers: {
            create: q.answers.map((a) => ({
              content: a.content,
              isCorrect: a.isCorrect,
              displayOrder: a.displayOrder,
            })),
          },
        })),
      },
    },
  });

  await tx.quizRevision.update({
    where: { id: rev.id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  await tx.quiz.update({ where: { id: quizId }, data: { currentRevisionId: rev.id } });
  return rev.id;
}

export async function seedCampaigns(prisma: PrismaClient) {
  console.log('  Seeding sample Campaigns...');
  let createdCount = 0;

  for (const bp of BLUEPRINTS) {
    const existing = await prisma.campaign.findUnique({
      where: { slug: bp.slug },
      include: { releases: { where: { status: 'PUBLISHED' }, take: 1 } },
    });
    if (existing && existing.releases.length > 0) {
      continue;
    }

    const grade = await prisma.grade.findUnique({ where: { code: bp.gradeCode } });
    if (!grade) continue;

    const firstLesson = await prisma.lesson.findFirst({
      where: { gradeId: grade.id, status: 'PUBLISHED' },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        quizzes: {
          where: { quiz: { status: 'PUBLISHED' } },
          take: 1,
          select: { quizId: true },
        },
      },
    });
    if (!firstLesson) continue;

    await prisma.$transaction(async (tx) => {
      const lessonRevisionId = await ensureLessonRevision(tx, firstLesson.id);
      const linkedQuizId = firstLesson.quizzes[0]?.quizId;
      const quizRevisionId = linkedQuizId ? await ensureQuizRevision(tx, linkedQuizId) : null;

      const campaign =
        existing ??
        (await tx.campaign.create({
          data: { slug: bp.slug, gradeId: grade.id, status: 'ACTIVE' },
        }));

      const release = await tx.campaignRelease.create({
        data: {
          campaignId: campaign.id,
          version: 1,
          title: bp.title,
          description: bp.description,
          status: 'DRAFT',
        },
      });

      const id1 = await tx.campaignNodeIdentity.upsert({
        where: { campaignId_stableKey: { campaignId: campaign.id, stableKey: 'chang-1' } },
        create: { campaignId: campaign.id, stableKey: 'chang-1' },
        update: {},
      });
      const id2 = await tx.campaignNodeIdentity.upsert({
        where: { campaignId_stableKey: { campaignId: campaign.id, stableKey: 'chang-2' } },
        create: { campaignId: campaign.id, stableKey: 'chang-2' },
        update: {},
      });

      const node1 = await tx.campaignNode.create({
        data: {
          campaignId: campaign.id,
          releaseId: release.id,
          identityId: id1.id,
          title: `Khởi đầu: ${firstLesson.title}`,
          description: firstLesson.summary ?? 'Đọc bài học mở đầu hành trình.',
          nodeType: 'LEARNING',
          displayOrder: 1,
        },
      });

      await tx.nodeActivity.create({
        data: {
          nodeId: node1.id,
          stableKey: 'doc-bai-hoc',
          title: firstLesson.title,
          type: 'LESSON',
          displayOrder: 1,
          isRequired: true,
          lessonRevisionId,
        },
      });

      const node2 = await tx.campaignNode.create({
        data: {
          campaignId: campaign.id,
          releaseId: release.id,
          identityId: id2.id,
          title: bp.interactiveTitle,
          description: 'Hoàn thành thử thách tương tác để chinh phục chặng.',
          nodeType: bp.node2Type,
          displayOrder: 2,
        },
      });

      await tx.nodePrerequisite.create({
        data: {
          releaseId: release.id,
          nodeId: node2.id,
          prerequisiteNodeId: node1.id,
        },
      });

      await tx.nodeActivity.create({
        data: {
          nodeId: node2.id,
          stableKey: 'thu-thach-tuong-tac',
          title: bp.interactiveTitle,
          type: bp.interactiveType,
          displayOrder: 1,
          isRequired: true,
          config: bp.interactiveConfig as Prisma.InputJsonValue,
        },
      });

      if (quizRevisionId) {
        await tx.nodeActivity.create({
          data: {
            nodeId: node2.id,
            stableKey: 'quiz-tong-ket',
            title: 'Kiểm tra tổng kết chặng',
            type: 'QUIZ',
            displayOrder: 2,
            isRequired: false,
            quizRevisionId,
          },
        });
      }

      await tx.rewardPolicy.create({
        data: {
          releaseId: release.id,
          nodeId: node1.id,
          scope: 'NODE',
          expAmount: bp.node1Exp,
        },
      });
      await tx.rewardPolicy.create({
        data: {
          releaseId: release.id,
          nodeId: node2.id,
          scope: 'NODE',
          expAmount: bp.node2Exp,
        },
      });
      await tx.rewardPolicy.create({
        data: {
          releaseId: release.id,
          nodeId: null,
          scope: 'CAMPAIGN',
          expAmount: bp.campaignExp,
        },
      });

      await publishDraftRelease(tx, release.id);
      createdCount++;
    });
  }

  console.log(`  ✓ Campaigns seed done (${createdCount} new published campaigns)`);
}
