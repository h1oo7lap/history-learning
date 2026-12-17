import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL']! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting seed...');

  // Seed core data
  const { seedCore } = await import('./seed/core.js');
  await seedCore(prisma);

  // Seed taxonomy (topics, periods, characters, events)
  const { seedTaxonomy } = await import('./seed/taxonomy.js');
  await seedTaxonomy(prisma);

  // Seed lessons
  const { seedLessons } = await import('./seed/lessons.js');
  await seedLessons(prisma);

  // Seed lesson-attached quizzes
  const { seedQuizzes } = await import('./seed/quizzes.js');
  await seedQuizzes(prisma);

  const { linkHistoryCardUnlocks } = await import('./seed/taxonomy.js');
  await linkHistoryCardUnlocks(prisma);

  // Seed standalone exam practice quizzes ("Luyện đề")
  const { seedExams } = await import('./seed/exams.js');
  await seedExams(prisma);

  // Seed gamification (levels, missions, cards)
  const { seedGamification } = await import('./seed/gamification.js');
  await seedGamification(prisma);

  // Seed Historical Atlas (scenes, timeline entries, portraits, relations, family trees)
  const { seedAtlas } = await import('./seed/atlas.js');
  await seedAtlas(prisma);

  // Seed Historical Videos
  const { seedVideos } = await import('./seed/videos.js');
  await seedVideos(prisma);

  // Seed Campaigns (published journeys with lessons, interactive activities, rewards)
  const { seedCampaigns } = await import('./seed/campaigns.js');
  await seedCampaigns(prisma);

  console.log('✅ Seed completed');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
