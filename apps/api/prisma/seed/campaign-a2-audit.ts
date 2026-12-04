/** Read-only Campaign A2 audit. Run from apps/api: pnpm exec tsx prisma/seed/campaign-a2-audit.ts */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL missing');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const root = join(process.cwd(), 'prisma', 'seed', 'data');
const filenames = ['primary_data.json', 'secondary_data.json', 'highschool_data.json'];
type LegacyNode = { _id: string; campaign_id: string; title: string; content_blocks?: unknown[]; quiz?: unknown };
const legacyNodes = filenames.flatMap(filename => {
  const data = JSON.parse(readFileSync(join(root, filename), 'utf8')) as { nodes: LegacyNode[] };
  return data.nodes;
});
const slugFor = (id: string) => `official-${id.toLowerCase().replace(/_/g, '-')}`;

async function main() {
  console.log(`Database: ${new URL(url!).pathname.slice(1)}; A2 READ-ONLY AUDIT`);
  const [campaigns, lessons, quizzes] = await Promise.all([
    prisma.campaign.findMany({
      where: { slug: { startsWith: 'official-' } },
      select: { slug: true, releases: { select: { id: true, status: true, nodes: {
        select: { id: true, title: true, identity: { select: { stableKey: true } }, activities: { select: { id: true } } },
      } } } },
    }),
    prisma.lesson.findMany({ select: { id: true, slug: true, title: true, status: true, currentRevisionId: true,
      revisions: { select: { id: true, status: true, version: true } } } }),
    prisma.quiz.findMany({ select: { id: true, lessonId: true, status: true, currentRevisionId: true,
      revisions: { select: { id: true, status: true, version: true } } } }),
  ]);
  const officialReleases = campaigns.flatMap(c => c.releases);
  if (officialReleases.some(r => r.status !== 'DRAFT')) throw new Error('Safety stop: some official releases are not DRAFT');
  const dbNodes = officialReleases.flatMap(r => r.nodes);
  const dbKeys = new Set(dbNodes.map(n => n.identity.stableKey));
  const legacyKeys = new Set(legacyNodes.map(n => n._id));
  console.log(`Official campaigns: ${campaigns.length}; releases: ${officialReleases.length}; nodes: ${dbNodes.length}`);
  console.log(`Legacy nodes: ${legacyNodes.length}; with embedded quiz: ${legacyNodes.filter(n => n.quiz != null).length}`);
  console.log(`Lessons: ${lessons.length}; current revision: ${lessons.filter(l => l.currentRevisionId).length}; any revisions: ${lessons.filter(l => l.revisions.length).length}`);
  console.log(`Quizzes: ${quizzes.length}; current revision: ${quizzes.filter(q => q.currentRevisionId).length}; any revisions: ${quizzes.filter(q => q.revisions.length).length}`);
  console.log(`Nodes with activities: ${dbNodes.filter(n => n.activities.length).length}`);
  const missing = legacyNodes.filter(n => !dbKeys.has(n._id));
  const unexpected = dbNodes.filter(n => !legacyKeys.has(n.identity.stableKey));
  console.log(`Missing official node keys: ${missing.length}; unexpected official node keys: ${unexpected.length}`);
  if (missing.length) console.log('Missing:', missing.map(n => n._id).join(', '));
  if (unexpected.length) console.log('Unexpected:', unexpected.map(n => n.identity.stableKey).join(', '));
  console.log('\nLESSONS (title | slug | currentRevision | revisionCount)');
  for (const l of lessons) console.log(`${l.title} | ${l.slug} | ${l.currentRevisionId ? 'YES' : 'NO'} | ${l.revisions.length}`);
  console.log('\nNo writes performed. Do not paste credentials or DATABASE_URL.');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
