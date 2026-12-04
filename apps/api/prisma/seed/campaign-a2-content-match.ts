/** A2.4.1 READ-ONLY content inventory. Run from apps/api. No DB writes. */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL missing');
if (process.argv.includes('--apply')) throw new Error('This is a read-only report. --apply is not supported.');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const root = join(process.cwd(), 'prisma', 'seed', 'data');
const out = join(process.cwd(), 'prisma', 'seed', 'reports');
const files = ['primary_data.json', 'secondary_data.json', 'highschool_data.json'];
type LegacyCampaign = { _id: string; grade: number; title: string };
type LegacyNode = { _id: string; campaign_id: string; title: string; content_blocks?: Array<{ type?: string }>; quiz?: unknown };
const datasets = files.map(f => JSON.parse(readFileSync(join(root, f), 'utf8')) as { campaigns: LegacyCampaign[]; nodes: LegacyNode[] });
const legacyCampaigns = datasets.flatMap(d => d.campaigns);
const legacyNodes = datasets.flatMap(d => d.nodes);
const campaignById = new Map(legacyCampaigns.map(c => [c._id, c]));
const slugFor = (id: string) => `official-${id.toLowerCase().replace(/_/g, '-')}`;
const stopWords = new Set('và của những các một về trong theo với từ cho năm thời kỳ bài học lịch sử sự kiện chiến thắng cuộc nhà nước người việt nam'.split(' '));
function tokens(s: string): Set<string> {
  return new Set(s.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ').split(' ').filter(x => x.length > 2 && !stopWords.has(x)));
}
function similarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return 0;
  const common = [...x].filter(t => y.has(t)).length;
  return Math.round(100 * common / Math.sqrt(x.size * y.size));
}
function csvCell(x: unknown): string { return '"' + String(x ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"'; }
function csv(rows: unknown[][]): string { return rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'; }

async function main() {
  console.log(`Database: ${new URL(url!).pathname.slice(1)}; A2.4.1 READ-ONLY MATCH REPORT`);
  const [dbCampaigns, lessons] = await Promise.all([
    prisma.campaign.findMany({ where: { slug: { startsWith: 'official-' } }, select: {
      slug: true, grade: { select: { code: true } }, releases: { select: { status: true, nodes: { select: {
        title: true, identity: { select: { stableKey: true } }, activities: { select: { id: true } },
      } } } },
    } }),
    prisma.lesson.findMany({ select: {
      id: true, slug: true, title: true, status: true, grade: { select: { code: true } },
      currentRevision: { select: { id: true, status: true, version: true } },
      quiz: { select: { id: true, status: true, currentRevision: { select: { id: true, status: true, version: true } } } },
    } }),
  ]);
  if (dbCampaigns.length !== legacyCampaigns.length) throw new Error('Campaign count mismatch. No report written.');
  const dbBySlug = new Map(dbCampaigns.map(c => [c.slug, c]));
  const nodeByKey = new Map<string, { title: string; activities: number }>();
  for (const c of dbCampaigns) {
    if (c.releases.length !== 1 || c.releases[0].status !== 'DRAFT') throw new Error(`Safety stop: ${c.slug} not single DRAFT release`);
    for (const n of c.releases[0].nodes) {
      if (nodeByKey.has(n.identity.stableKey)) throw new Error(`Duplicate node key ${n.identity.stableKey}`);
      nodeByKey.set(n.identity.stableKey, { title: n.title, activities: n.activities.length });
    }
  }
  if (nodeByKey.size !== legacyNodes.length) throw new Error('Node count mismatch. No report written.');
  const header = ['campaign_id','grade','node_id','node_title','legacy_block_types','legacy_block_count','legacy_quiz','existing_activity_count',
    'candidate_1_slug','candidate_1_title','candidate_1_score','candidate_1_status','candidate_1_revision','candidate_1_quiz_revision',
    'candidate_2_slug','candidate_2_title','candidate_2_score','candidate_2_status','candidate_2_revision','candidate_2_quiz_revision',
    'candidate_3_slug','candidate_3_title','candidate_3_score','candidate_3_status','candidate_3_revision','candidate_3_quiz_revision','decision'];
  const rows: unknown[][] = [header];
  let withQuiz = 0, withCandidates = 0, noPublishedCandidate = 0;
  for (const node of legacyNodes) {
    const campaign = campaignById.get(node.campaign_id);
    if (!campaign) throw new Error(`Missing legacy campaign ${node.campaign_id}`);
    const dbCampaign = dbBySlug.get(slugFor(campaign._id));
    if (!dbCampaign || dbCampaign.grade.code !== `GRADE_${campaign.grade}`) throw new Error(`Campaign grade mismatch ${campaign._id}`);
    const dbNode = nodeByKey.get(node._id);
    if (!dbNode || dbNode.title !== node.title) throw new Error(`Node mismatch ${node._id}`);
    const sameGrade = lessons.filter(l => l.grade.code === `GRADE_${campaign.grade}`);
    const candidates = sameGrade.map(l => ({ l, score: similarity(node.title, l.title) }))
      .filter(x => x.score > 0).sort((a,b) => b.score - a.score || a.l.slug.localeCompare(b.l.slug)).slice(0,3);
    if (node.quiz != null) withQuiz++;
    if (candidates.length) withCandidates++;
    if (!candidates.some(x => x.l.currentRevision?.status === 'PUBLISHED')) noPublishedCandidate++;
    const candidateFields = candidates.flatMap(({l,score}) => [l.slug,l.title,score,l.status,
      l.currentRevision?.status === 'PUBLISHED' ? `v${l.currentRevision.version}` : 'NO',
      l.quiz?.currentRevision?.status === 'PUBLISHED' ? `v${l.quiz.currentRevision.version}` : 'NO']);
    while (candidateFields.length < 18) candidateFields.push('');
    rows.push([campaign._id,`GRADE_${campaign.grade}`,node._id,node.title,
      [...new Set((node.content_blocks ?? []).map(b => b.type ?? 'UNKNOWN'))].join('; '),node.content_blocks?.length ?? 0,
      node.quiz != null ? 'YES' : 'NO',dbNode.activities,...candidateFields,'MANUAL_REVIEW_REQUIRED']);
  }
  mkdirSync(out, { recursive: true });
  const file = join(out, 'campaign-a2-4-1-mapping.csv');
  writeFileSync(file, '\uFEFF' + csv(rows), 'utf8');
  console.log(`Campaigns: ${dbCampaigns.length}; nodes: ${nodeByKey.size}; lessons: ${lessons.length}`);
  console.log(`Legacy nodes with embedded quiz: ${withQuiz}`);
  console.log(`Nodes with at least one same-grade title-overlap candidate: ${withCandidates}`);
  console.log(`Nodes without a PUBLISHED candidate in top 3: ${noPublishedCandidate}`);
  console.log(`Wrote report: ${file}`);
  console.log('All candidates require manual review; no automatic matches. No database writes.');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
