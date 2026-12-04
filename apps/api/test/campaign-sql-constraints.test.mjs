import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const sql = readFileSync(new URL('../prisma/review/campaign_constraints.proposal.sql', import.meta.url), 'utf8');
const schema = readFileSync(new URL('../prisma/schema.campaign.proposal.prisma', import.meta.url), 'utf8');
for (const [label, pattern] of [
  ['active enrollment uniqueness', /CREATE UNIQUE INDEX "campaign_enrollments_one_active_per_campaign"[\s\S]*?WHERE "status" = 'IN_PROGRESS'/],
  ['node reward uniqueness', /CREATE UNIQUE INDEX "reward_grants_once_per_stable_node"[\s\S]*?WHERE "scope" = 'NODE'/],
  ['campaign reward uniqueness', /CREATE UNIQUE INDEX "reward_grants_once_per_campaign"[\s\S]*?WHERE "scope" = 'CAMPAIGN'/],
  ['campaign policy uniqueness', /CREATE UNIQUE INDEX "reward_policies_one_campaign_policy_per_release"/],
  ['policy scope constraint', /CONSTRAINT "reward_policies_scope_node_check"/],
  ['grant scope constraint', /CONSTRAINT "reward_grants_scope_identity_check"/],
  ['activity revision type constraint', /CONSTRAINT "node_activities_revision_by_type_check"/],
  ['single evidence constraint', /CONSTRAINT "node_activity_progress_one_evidence_check"/],
]) test(label, () => assert.match(sql, pattern));
test('SQL table names match Prisma mapped models', () => {
  for (const table of [...sql.matchAll(/(?:ON|ALTER TABLE)\s+"([a-z_]+)"/g)].map(x=>x[1]))
    assert.ok(schema.includes(`@@map("${table}")`), `missing @@map for ${table}`);
});
