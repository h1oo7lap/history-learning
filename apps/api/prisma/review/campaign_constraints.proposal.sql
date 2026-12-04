-- REVIEW DRAFT ONLY. Do not run against any database.
-- Intended for a future reviewed Prisma migration after `prisma validate`.
-- All identifiers refer to @@map table names in schema.campaign.proposal.prisma.

-- One active enrollment per user and campaign, independent of release.
CREATE UNIQUE INDEX "campaign_enrollments_one_active_per_campaign"
  ON "campaign_enrollments" ("userId", "campaignId")
  WHERE "status" = 'IN_PROGRESS';

-- Stable achievement reward: never re-grant on a newer release.
CREATE UNIQUE INDEX "reward_grants_once_per_stable_node"
  ON "reward_grants" ("userId", "campaignId", "nodeIdentityId")
  WHERE "scope" = 'NODE';
CREATE UNIQUE INDEX "reward_grants_once_per_campaign"
  ON "reward_grants" ("userId", "campaignId")
  WHERE "scope" = 'CAMPAIGN';

-- A campaign-wide reward policy has a NULL nodeId, so ordinary
-- @@unique([releaseId,nodeId]) alone cannot enforce uniqueness in PostgreSQL.
CREATE UNIQUE INDEX "reward_policies_one_campaign_policy_per_release"
  ON "reward_policies" ("releaseId")
  WHERE "scope" = 'CAMPAIGN';

ALTER TABLE "reward_policies"
  ADD CONSTRAINT "reward_policies_scope_node_check"
  CHECK (("scope" = 'NODE' AND "nodeId" IS NOT NULL)
      OR ("scope" = 'CAMPAIGN' AND "nodeId" IS NULL));
ALTER TABLE "reward_policies"
  ADD CONSTRAINT "reward_policies_exp_nonnegative_check" CHECK ("expAmount" >= 0);
ALTER TABLE "reward_grants"
  ADD CONSTRAINT "reward_grants_scope_identity_check"
  CHECK (("scope" = 'NODE' AND "nodeIdentityId" IS NOT NULL)
      OR ("scope" = 'CAMPAIGN' AND "nodeIdentityId" IS NULL));
ALTER TABLE "reward_grants"
  ADD CONSTRAINT "reward_grants_exp_nonnegative_check" CHECK ("grantedExp" >= 0);

-- MVP activities must reference exactly one appropriate revision.
-- Remove/expand this constraint when other activity types are implemented.
ALTER TABLE "node_activities"
  ADD CONSTRAINT "node_activities_revision_by_type_check"
  CHECK (("type" = 'LESSON' AND "lessonRevisionId" IS NOT NULL AND "quizRevisionId" IS NULL)
      OR ("type" = 'QUIZ' AND "quizRevisionId" IS NOT NULL AND "lessonRevisionId" IS NULL));

-- Evidence must not point to both a lesson completion and a quiz attempt.
-- Revision matching and quiz pass status still require transactional service checks
-- or additional DB triggers; these checks alone do NOT establish valid evidence.
ALTER TABLE "node_activity_progress"
  ADD CONSTRAINT "node_activity_progress_one_evidence_check"
  CHECK ("lessonCompletionId" IS NULL OR "quizAttemptId" IS NULL);

-- IMPORTANT: This draft does not enforce published-release immutability,
-- revision immutability, campaign/policy cross-parent consistency, or evidence
-- revision matching. Those remain blockers before applying a migration.

-- Stage 6: additional row-local integrity checks (review-only).
-- They cannot replace transactional validation or immutable snapshot triggers.
ALTER TABLE "node_prerequisites"
  ADD CONSTRAINT "node_prerequisites_no_self_reference_check"
  CHECK ("nodeId" <> "prerequisiteNodeId");
ALTER TABLE "campaign_releases"
  ADD CONSTRAINT "campaign_releases_version_positive_check"
  CHECK ("version" > 0);
ALTER TABLE "lesson_revisions"
  ADD CONSTRAINT "lesson_revisions_version_positive_check"
  CHECK ("version" > 0);
ALTER TABLE "quiz_revisions"
  ADD CONSTRAINT "quiz_revisions_version_positive_check"
  CHECK ("version" > 0);
ALTER TABLE "quiz_revisions"
  ADD CONSTRAINT "quiz_revisions_pass_score_range_check"
  CHECK ("passScore" BETWEEN 0 AND 100);
ALTER TABLE "quiz_revisions"
  ADD CONSTRAINT "quiz_revisions_time_limit_positive_check"
  CHECK ("timeLimit" IS NULL OR "timeLimit" > 0);
ALTER TABLE "campaign_nodes"
  ADD CONSTRAINT "campaign_nodes_order_nonnegative_check"
  CHECK ("displayOrder" >= 0);
ALTER TABLE "node_activities"
  ADD CONSTRAINT "node_activities_order_nonnegative_check"
  CHECK ("displayOrder" >= 0);
ALTER TABLE "node_activity_progress"
  ADD CONSTRAINT "node_activity_progress_completion_evidence_check"
  CHECK ("status" <> 'COMPLETED' OR
         (("lessonCompletionId" IS NOT NULL) <> ("quizAttemptId" IS NOT NULL)));
ALTER TABLE "campaign_enrollments"
  ADD CONSTRAINT "campaign_enrollments_completed_at_check"
  CHECK ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL);
ALTER TABLE "node_progress"
  ADD CONSTRAINT "node_progress_completed_at_check"
  CHECK ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL);
-- WARNING: PostgreSQL CHECK cannot verify that evidence belongs to the same
-- revision/user, or that quiz attempts passed. Those require joins/transactions.
