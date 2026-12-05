import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const sql = readFileSync(new URL('../prisma/review/campaign_constraints.proposal.sql', import.meta.url), 'utf8');
for (const name of [
  'node_prerequisites_no_self_reference_check',
  'campaign_releases_version_positive_check',
  'lesson_revisions_version_positive_check',
  'quiz_revisions_version_positive_check',
  'quiz_revisions_pass_score_range_check',
  'quiz_revisions_time_limit_positive_check',
  'campaign_nodes_order_nonnegative_check',
  'node_activities_order_nonnegative_check',
  'node_activity_progress_completion_evidence_check',
  'campaign_enrollments_completed_at_check',
  'node_progress_completed_at_check',
]) test(`SQL draft declares ${name}`, () => assert.match(sql, new RegExp(`ADD CONSTRAINT "${name}"`)));
