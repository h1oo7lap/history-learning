import type { PrismaClient } from '../../src/generated/prisma/client';

export async function seedGamification(prisma: PrismaClient) {
  console.log('  Seeding missions and history cards...');

  // Missions (one per type + variants)
  const missions = [
    {
      title: 'Học giỏi!',
      description: 'Hoàn thành 1 bài học đầu tiên của bạn',
      type: 'COMPLETE_LESSON' as const,
      target: 1,
      rewardExp: 30,
    },
    {
      title: 'Ham học hỏi',
      description: 'Hoàn thành 5 bài học',
      type: 'COMPLETE_LESSON' as const,
      target: 5,
      rewardExp: 100,
    },
    {
      title: 'Thử sức đầu tiên',
      description: 'Làm bài kiểm tra đầu tiên',
      type: 'COMPLETE_QUIZ' as const,
      target: 1,
      rewardExp: 30,
    },
    {
      title: 'Học sinh xuất sắc',
      description: 'Vượt qua 3 bài kiểm tra',
      type: 'PASS_QUIZ' as const,
      target: 3,
      rewardExp: 150,
    },
    {
      title: 'Nhà sưu tập',
      description: 'Thu thập thẻ lịch sử đầu tiên',
      type: 'COLLECT_CARD' as const,
      target: 1,
      rewardExp: 50,
    },
    {
      title: 'Đam mê lịch sử',
      description: 'Thu thập 5 thẻ lịch sử',
      type: 'COLLECT_CARD' as const,
      target: 5,
      rewardExp: 200,
    },
  ];

  // Use title-based lookup since Mission has no unique slug field
  for (const mission of missions) {
    const existing = await prisma.mission.findFirst({ where: { title: mission.title } });
    if (!existing) {
      await prisma.mission.create({ data: mission });
    }
  }

  console.log('  ✓ Gamification seed done');
}
