/** Official Campaign seed A1: create DRAFT releases only.
 * Run from apps/api with: pnpm exec tsx prisma/seed/campaigns-official.ts
 * Apply: pnpm exec tsx prisma/seed/campaigns-official.ts --apply
 * No existing Campaign/Release is updated. No Lesson, Quiz, user data or rewards are touched.
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';

type LegacyCampaign = { _id: string; grade: number; title: string; description?: string };
type LegacyNode = { _id: string; campaign_id: string; title: string; map_coordinates?: { x?: number; y?: number }; prerequisite_node_ids?: string[]; rewards?: { exp?: number } };
type LegacyData = { campaigns: LegacyCampaign[]; nodes: LegacyNode[] };
const ROOT = join(process.cwd(), 'prisma', 'seed', 'data');
const files = ['primary_data.json', 'secondary_data.json', 'highschool_data.json'];
const datasets = files.map(f => JSON.parse(readFileSync(join(ROOT, f), 'utf8')) as LegacyData);
const campaigns = datasets.flatMap(d => d.campaigns);
const nodes = datasets.flatMap(d => d.nodes);
const slugFor = (id: string) => `official-${id.toLowerCase().replace(/_/g, '-')}`;
const apply = process.argv.includes('--apply');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is missing');
const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

function validate() {
  const campaignIds = new Set(campaigns.map(c => c._id));
  const nodeIds = new Set(nodes.map(n => n._id));
  if (campaignIds.size !== campaigns.length) throw new Error('Duplicate legacy Campaign ID');
  if (nodeIds.size !== nodes.length) throw new Error('Duplicate legacy Node ID');
  for (const c of campaigns) if (!Number.isInteger(c.grade) || !c.title?.trim()) throw new Error(`Invalid Campaign ${c._id}`);
  for (const n of nodes) {
    if (!campaignIds.has(n.campaign_id)) throw new Error(`Missing Campaign for Node ${n._id}`);
    for (const p of n.prerequisite_node_ids ?? []) {
      const prerequisite = nodes.find(x => x._id === p);
      if (!prerequisite || prerequisite.campaign_id !== n.campaign_id || p === n._id) throw new Error(`Invalid prerequisite ${n._id} -> ${p}`);
    }
  }
  // Reject prerequisite cycles, rather than writing a broken map.
  const byId = new Map(nodes.map(n => [n._id, n]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) throw new Error(`Prerequisite cycle at ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const p of byId.get(id)?.prerequisite_node_ids ?? []) visit(p);
    visiting.delete(id);
    visited.add(id);
  }
  for (const n of nodes) visit(n._id);
}

async function main() {
  validate();
  const dbName = new URL(url!).pathname.replace(/^\//, '');
  console.log(`Database: ${dbName}; mode: ${apply ? 'APPLY DRAFTS' : 'DRY RUN'}`);
  console.log(`Validated ${campaigns.length} Campaigns, ${nodes.length} Nodes`);
  const grades = await client.grade.findMany({ where: { code: { in: [...new Set(campaigns.map(c => `GRADE_${c.grade}`))] } }, select: { id: true, code: true } });
  const gradeByCode = new Map(grades.map(g => [g.code, g.id]));
  for (const c of campaigns) if (!gradeByCode.has(`GRADE_${c.grade}`)) throw new Error(`Missing Grade GRADE_${c.grade}; run core seed first`);
  const existing = await client.campaign.findMany({ where: { slug: { in: campaigns.map(c => slugFor(c._id)) } }, select: { slug: true, id: true, releases: { select: { version: true, status: true } } } });
  const existingBySlug = new Map(existing.map(c => [c.slug, c]));
  for (const c of campaigns) {
    const prior = existingBySlug.get(slugFor(c._id));
    if (prior && (prior.releases.length !== 1 || prior.releases[0].version !== 1 || prior.releases[0].status !== 'DRAFT')) {
      throw new Error(`Safety stop: existing ${slugFor(c._id)} is not a single DRAFT v1. No changes made.`);
    }
  }
  const newCampaigns = campaigns.filter(c => !existingBySlug.has(slugFor(c._id)));
  console.log(`Will create ${newCampaigns.length} new DRAFT Campaigns; skip ${existing.length} existing official drafts`);
  if (!apply) { console.log('No writes. Add --apply to create drafts.'); return; }
  // No data is deleted or updated. Each campaign and its nodes are one transaction.
  for (const c of newCampaigns) {
    const ownNodes = nodes.filter(n => n.campaign_id === c._id);
    await client.$transaction(async tx => {
      const campaign = await tx.campaign.create({ data: { slug: slugFor(c._id), gradeId: gradeByCode.get(`GRADE_${c.grade}`)!, status: 'ACTIVE' } });
      const release = await tx.campaignRelease.create({ data: { campaignId: campaign.id, version: 1, title: c.title, description: c.description ?? null, status: 'DRAFT' } });
      const idByLegacy = new Map<string, string>();
      for (const [i, n] of ownNodes.entries()) {
        const identity = await tx.campaignNodeIdentity.create({ data: { campaignId: campaign.id, stableKey: n._id } });
        const node = await tx.campaignNode.create({ data: {
          campaignId: campaign.id, releaseId: release.id, identityId: identity.id,
          title: n.title, nodeType: 'LEARNING', displayOrder: i + 1,
          positionX: n.map_coordinates?.x ?? null, positionY: n.map_coordinates?.y ?? null,
        } });
        idByLegacy.set(n._id, node.id);
      }
      for (const n of ownNodes) for (const p of n.prerequisite_node_ids ?? []) {
        await tx.nodePrerequisite.create({ data: { releaseId: release.id, nodeId: idByLegacy.get(n._id)!, prerequisiteNodeId: idByLegacy.get(p)! } });
      }
      // Intentionally no NodeActivity or RewardPolicy in A1: these require verified published revisions/card mappings.
    }, { timeout: 30000 });
    console.log(`Created DRAFT ${c._id}: ${ownNodes.length} nodes`);
  }
  console.log('A1 complete. All new releases remain DRAFT. No existing test campaigns were modified.');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { await client.$disconnect(); });
