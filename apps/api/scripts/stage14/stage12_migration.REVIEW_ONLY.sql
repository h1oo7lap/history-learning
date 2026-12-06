-- STAGE 12: DRAFT ONLY. NOT AN APPROVED MIGRATION. DO NOT EXECUTE ON REAL DB.
-- Generated from user-provided Stage 11 Prisma diff; appended reviewed constraints.
-- Original diff SHA256: c0fbf6603ce490f5daf43a29eb62a97f112689c6b7c695634784583582489968

-- CreateEnum
CREATE TYPE "RevisionStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CampaignReleaseStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'RETIRED');

-- CreateEnum
CREATE TYPE "CampaignNodeType" AS ENUM ('LEARNING', 'CHALLENGE', 'BOSS');

-- CreateEnum
CREATE TYPE "NodeActivityType" AS ENUM ('LESSON', 'QUIZ', 'TIMELINE', 'MATCHING', 'IDENTIFICATION', 'EXPLORATION', 'REFLECTION');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "JourneyProgressStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "RewardScope" AS ENUM ('NODE', 'CAMPAIGN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ExpType" ADD VALUE 'NODE_COMPLETION';
ALTER TYPE "ExpType" ADD VALUE 'CAMPAIGN_COMPLETION';

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "currentRevisionId" TEXT;

-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN     "currentRevisionId" TEXT;

-- AlterTable
ALTER TABLE "quiz_attempts" ADD COLUMN     "quizRevisionId" TEXT;

-- CreateTable
CREATE TABLE "lesson_revisions" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "content" TEXT NOT NULL,
    "contentJson" JSONB,
    "thumbnail" TEXT,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'EASY',
    "estimatedTime" INTEGER NOT NULL DEFAULT 10,
    "contentHash" TEXT NOT NULL,
    "status" "RevisionStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_revision_media" (
    "id" TEXT NOT NULL,
    "lessonRevisionId" TEXT NOT NULL,
    "type" "MediaType" NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lesson_revision_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_revision_topics" (
    "lessonRevisionId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,

    CONSTRAINT "lesson_revision_topics_pkey" PRIMARY KEY ("lessonRevisionId","topicId")
);

-- CreateTable
CREATE TABLE "lesson_revision_periods" (
    "lessonRevisionId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,

    CONSTRAINT "lesson_revision_periods_pkey" PRIMARY KEY ("lessonRevisionId","periodId")
);

-- CreateTable
CREATE TABLE "lesson_revision_characters" (
    "lessonRevisionId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "role" TEXT,

    CONSTRAINT "lesson_revision_characters_pkey" PRIMARY KEY ("lessonRevisionId","characterId")
);

-- CreateTable
CREATE TABLE "lesson_revision_events" (
    "lessonRevisionId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,

    CONSTRAINT "lesson_revision_events_pkey" PRIMARY KEY ("lessonRevisionId","eventId")
);

-- CreateTable
CREATE TABLE "quiz_revisions" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "passScore" INTEGER NOT NULL DEFAULT 60,
    "timeLimit" INTEGER,
    "status" "RevisionStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revision_questions" (
    "id" TEXT NOT NULL,
    "quizRevisionId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "type" "QuestionType" NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 1,
    "explanation" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "revision_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revision_answers" (
    "id" TEXT NOT NULL,
    "revisionQuestionId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "revision_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revision_attempt_answers" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "quizRevisionId" TEXT NOT NULL,
    "revisionQuestionId" TEXT NOT NULL,
    "revisionAnswerId" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,

    CONSTRAINT "revision_attempt_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_revision_completions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonRevisionId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_revision_completions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_revision_chunks" (
    "id" TEXT NOT NULL,
    "lessonRevisionId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "heading" TEXT,
    "content" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "embedding" vector(768),
    "embeddingModel" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_revision_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "status" "CampaignStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_releases" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "thumbnail" TEXT,
    "status" "CampaignReleaseStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_node_identities" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "stableKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_node_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_nodes" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "identityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "nodeType" "CampaignNodeType" NOT NULL DEFAULT 'LEARNING',
    "displayOrder" INTEGER NOT NULL,
    "positionX" DOUBLE PRECISION,
    "positionY" DOUBLE PRECISION,

    CONSTRAINT "campaign_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "node_prerequisites" (
    "id" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "prerequisiteNodeId" TEXT NOT NULL,

    CONSTRAINT "node_prerequisites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "node_activities" (
    "id" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "stableKey" TEXT NOT NULL,
    "type" "NodeActivityType" NOT NULL,
    "title" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "lessonRevisionId" TEXT,
    "quizRevisionId" TEXT,
    "config" JSONB,

    CONSTRAINT "node_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_enrollments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "campaign_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "node_progress" (
    "id" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "status" "JourneyProgressStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "node_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "node_activity_progress" (
    "id" TEXT NOT NULL,
    "nodeProgressId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "status" "JourneyProgressStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "lessonCompletionId" TEXT,
    "quizAttemptId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "node_activity_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_policies" (
    "id" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "nodeId" TEXT,
    "scope" "RewardScope" NOT NULL,
    "expAmount" INTEGER NOT NULL DEFAULT 0,
    "cardId" TEXT,

    CONSTRAINT "reward_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_grants" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "nodeIdentityId" TEXT,
    "scope" "RewardScope" NOT NULL,
    "policyId" TEXT NOT NULL,
    "grantedExp" INTEGER NOT NULL DEFAULT 0,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cardId" TEXT,
    "cardGranted" BOOLEAN NOT NULL DEFAULT false,
    "expTransactionId" TEXT,

    CONSTRAINT "reward_grants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lesson_revisions_lessonId_status_idx" ON "lesson_revisions"("lessonId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_revisions_lessonId_version_key" ON "lesson_revisions"("lessonId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_revisions_id_lessonId_key" ON "lesson_revisions"("id", "lessonId");

-- CreateIndex
CREATE INDEX "lesson_revision_media_lessonRevisionId_displayOrder_idx" ON "lesson_revision_media"("lessonRevisionId", "displayOrder");

-- CreateIndex
CREATE INDEX "quiz_revisions_quizId_status_idx" ON "quiz_revisions"("quizId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_revisions_quizId_version_key" ON "quiz_revisions"("quizId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_revisions_id_quizId_key" ON "quiz_revisions"("id", "quizId");

-- CreateIndex
CREATE INDEX "revision_questions_quizRevisionId_displayOrder_idx" ON "revision_questions"("quizRevisionId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "revision_questions_id_quizRevisionId_key" ON "revision_questions"("id", "quizRevisionId");

-- CreateIndex
CREATE INDEX "revision_answers_revisionQuestionId_displayOrder_idx" ON "revision_answers"("revisionQuestionId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "revision_answers_id_revisionQuestionId_key" ON "revision_answers"("id", "revisionQuestionId");

-- CreateIndex
CREATE INDEX "revision_attempt_answers_quizRevisionId_idx" ON "revision_attempt_answers"("quizRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "revision_attempt_answers_attemptId_revisionQuestionId_revis_key" ON "revision_attempt_answers"("attemptId", "revisionQuestionId", "revisionAnswerId");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_revision_completions_userId_lessonRevisionId_key" ON "lesson_revision_completions"("userId", "lessonRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_revision_completions_id_userId_key" ON "lesson_revision_completions"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_revision_chunks_lessonRevisionId_chunkIndex_key" ON "lesson_revision_chunks"("lessonRevisionId", "chunkIndex");

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_slug_key" ON "campaigns"("slug");

-- CreateIndex
CREATE INDEX "campaigns_gradeId_status_idx" ON "campaigns"("gradeId", "status");

-- CreateIndex
CREATE INDEX "campaign_releases_campaignId_status_idx" ON "campaign_releases"("campaignId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_releases_campaignId_version_key" ON "campaign_releases"("campaignId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_releases_id_campaignId_key" ON "campaign_releases"("id", "campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_node_identities_campaignId_stableKey_key" ON "campaign_node_identities"("campaignId", "stableKey");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_node_identities_id_campaignId_key" ON "campaign_node_identities"("id", "campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_nodes_releaseId_identityId_key" ON "campaign_nodes"("releaseId", "identityId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_nodes_releaseId_displayOrder_key" ON "campaign_nodes"("releaseId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_nodes_id_releaseId_key" ON "campaign_nodes"("id", "releaseId");

-- CreateIndex
CREATE INDEX "node_prerequisites_prerequisiteNodeId_idx" ON "node_prerequisites"("prerequisiteNodeId");

-- CreateIndex
CREATE UNIQUE INDEX "node_prerequisites_nodeId_prerequisiteNodeId_key" ON "node_prerequisites"("nodeId", "prerequisiteNodeId");

-- CreateIndex
CREATE UNIQUE INDEX "node_activities_nodeId_stableKey_key" ON "node_activities"("nodeId", "stableKey");

-- CreateIndex
CREATE UNIQUE INDEX "node_activities_nodeId_displayOrder_key" ON "node_activities"("nodeId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "node_activities_id_nodeId_key" ON "node_activities"("id", "nodeId");

-- CreateIndex
CREATE INDEX "campaign_enrollments_userId_campaignId_status_idx" ON "campaign_enrollments"("userId", "campaignId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_enrollments_userId_releaseId_key" ON "campaign_enrollments"("userId", "releaseId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_enrollments_id_releaseId_key" ON "campaign_enrollments"("id", "releaseId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_enrollments_id_userId_key" ON "campaign_enrollments"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_enrollments_id_releaseId_userId_key" ON "campaign_enrollments"("id", "releaseId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "node_progress_enrollmentId_nodeId_key" ON "node_progress"("enrollmentId", "nodeId");

-- CreateIndex
CREATE UNIQUE INDEX "node_progress_id_nodeId_key" ON "node_progress"("id", "nodeId");

-- CreateIndex
CREATE UNIQUE INDEX "node_progress_id_userId_key" ON "node_progress"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "node_progress_id_nodeId_userId_key" ON "node_progress"("id", "nodeId", "userId");

-- CreateIndex
CREATE INDEX "node_activity_progress_activityId_status_idx" ON "node_activity_progress"("activityId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "node_activity_progress_nodeProgressId_activityId_key" ON "node_activity_progress"("nodeProgressId", "activityId");

-- CreateIndex
CREATE INDEX "reward_policies_releaseId_scope_idx" ON "reward_policies"("releaseId", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "reward_policies_releaseId_nodeId_key" ON "reward_policies"("releaseId", "nodeId");

-- CreateIndex
CREATE UNIQUE INDEX "reward_policies_id_releaseId_key" ON "reward_policies"("id", "releaseId");

-- CreateIndex
CREATE UNIQUE INDEX "reward_policies_id_releaseId_scope_key" ON "reward_policies"("id", "releaseId", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "reward_grants_expTransactionId_key" ON "reward_grants"("expTransactionId");

-- CreateIndex
CREATE INDEX "reward_grants_userId_grantedAt_idx" ON "reward_grants"("userId", "grantedAt");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_currentRevisionId_id_key" ON "lessons"("currentRevisionId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "quizzes_currentRevisionId_id_key" ON "quizzes"("currentRevisionId", "id");

-- CreateIndex
CREATE INDEX "quiz_attempts_userId_quizRevisionId_idx" ON "quiz_attempts"("userId", "quizRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempts_id_quizRevisionId_key" ON "quiz_attempts"("id", "quizRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempts_id_userId_key" ON "quiz_attempts"("id", "userId");

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_currentRevisionId_id_fkey" FOREIGN KEY ("currentRevisionId", "id") REFERENCES "lesson_revisions"("id", "lessonId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_currentRevisionId_id_fkey" FOREIGN KEY ("currentRevisionId", "id") REFERENCES "quiz_revisions"("id", "quizId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quizRevisionId_quizId_fkey" FOREIGN KEY ("quizRevisionId", "quizId") REFERENCES "quiz_revisions"("id", "quizId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revisions" ADD CONSTRAINT "lesson_revisions_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_media" ADD CONSTRAINT "lesson_revision_media_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_topics" ADD CONSTRAINT "lesson_revision_topics_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_topics" ADD CONSTRAINT "lesson_revision_topics_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_periods" ADD CONSTRAINT "lesson_revision_periods_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_periods" ADD CONSTRAINT "lesson_revision_periods_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "historical_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_characters" ADD CONSTRAINT "lesson_revision_characters_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_characters" ADD CONSTRAINT "lesson_revision_characters_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "historical_characters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_events" ADD CONSTRAINT "lesson_revision_events_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_events" ADD CONSTRAINT "lesson_revision_events_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "historical_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_revisions" ADD CONSTRAINT "quiz_revisions_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revision_questions" ADD CONSTRAINT "revision_questions_quizRevisionId_fkey" FOREIGN KEY ("quizRevisionId") REFERENCES "quiz_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revision_answers" ADD CONSTRAINT "revision_answers_revisionQuestionId_fkey" FOREIGN KEY ("revisionQuestionId") REFERENCES "revision_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revision_attempt_answers" ADD CONSTRAINT "revision_attempt_answers_attemptId_quizRevisionId_fkey" FOREIGN KEY ("attemptId", "quizRevisionId") REFERENCES "quiz_attempts"("id", "quizRevisionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revision_attempt_answers" ADD CONSTRAINT "revision_attempt_answers_revisionQuestionId_quizRevisionId_fkey" FOREIGN KEY ("revisionQuestionId", "quizRevisionId") REFERENCES "revision_questions"("id", "quizRevisionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revision_attempt_answers" ADD CONSTRAINT "revision_attempt_answers_revisionAnswerId_revisionQuestion_fkey" FOREIGN KEY ("revisionAnswerId", "revisionQuestionId") REFERENCES "revision_answers"("id", "revisionQuestionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_completions" ADD CONSTRAINT "lesson_revision_completions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_completions" ADD CONSTRAINT "lesson_revision_completions_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_revision_chunks" ADD CONSTRAINT "lesson_revision_chunks_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_releases" ADD CONSTRAINT "campaign_releases_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_node_identities" ADD CONSTRAINT "campaign_node_identities_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_nodes" ADD CONSTRAINT "campaign_nodes_releaseId_campaignId_fkey" FOREIGN KEY ("releaseId", "campaignId") REFERENCES "campaign_releases"("id", "campaignId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_nodes" ADD CONSTRAINT "campaign_nodes_identityId_campaignId_fkey" FOREIGN KEY ("identityId", "campaignId") REFERENCES "campaign_node_identities"("id", "campaignId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_prerequisites" ADD CONSTRAINT "node_prerequisites_nodeId_releaseId_fkey" FOREIGN KEY ("nodeId", "releaseId") REFERENCES "campaign_nodes"("id", "releaseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_prerequisites" ADD CONSTRAINT "node_prerequisites_prerequisiteNodeId_releaseId_fkey" FOREIGN KEY ("prerequisiteNodeId", "releaseId") REFERENCES "campaign_nodes"("id", "releaseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activities" ADD CONSTRAINT "node_activities_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "campaign_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activities" ADD CONSTRAINT "node_activities_lessonRevisionId_fkey" FOREIGN KEY ("lessonRevisionId") REFERENCES "lesson_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activities" ADD CONSTRAINT "node_activities_quizRevisionId_fkey" FOREIGN KEY ("quizRevisionId") REFERENCES "quiz_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_enrollments" ADD CONSTRAINT "campaign_enrollments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_enrollments" ADD CONSTRAINT "campaign_enrollments_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_enrollments" ADD CONSTRAINT "campaign_enrollments_releaseId_campaignId_fkey" FOREIGN KEY ("releaseId", "campaignId") REFERENCES "campaign_releases"("id", "campaignId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_progress" ADD CONSTRAINT "node_progress_enrollmentId_releaseId_userId_fkey" FOREIGN KEY ("enrollmentId", "releaseId", "userId") REFERENCES "campaign_enrollments"("id", "releaseId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_progress" ADD CONSTRAINT "node_progress_nodeId_releaseId_fkey" FOREIGN KEY ("nodeId", "releaseId") REFERENCES "campaign_nodes"("id", "releaseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_nodeProgressId_nodeId_userId_fkey" FOREIGN KEY ("nodeProgressId", "nodeId", "userId") REFERENCES "node_progress"("id", "nodeId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_activityId_nodeId_fkey" FOREIGN KEY ("activityId", "nodeId") REFERENCES "node_activities"("id", "nodeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_lessonCompletionId_userId_fkey" FOREIGN KEY ("lessonCompletionId", "userId") REFERENCES "lesson_revision_completions"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_quizAttemptId_userId_fkey" FOREIGN KEY ("quizAttemptId", "userId") REFERENCES "quiz_attempts"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_policies" ADD CONSTRAINT "reward_policies_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "campaign_releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_policies" ADD CONSTRAINT "reward_policies_nodeId_releaseId_fkey" FOREIGN KEY ("nodeId", "releaseId") REFERENCES "campaign_nodes"("id", "releaseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_policies" ADD CONSTRAINT "reward_policies_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "history_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_nodeIdentityId_campaignId_fkey" FOREIGN KEY ("nodeIdentityId", "campaignId") REFERENCES "campaign_node_identities"("id", "campaignId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_releaseId_campaignId_fkey" FOREIGN KEY ("releaseId", "campaignId") REFERENCES "campaign_releases"("id", "campaignId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_policyId_releaseId_scope_fkey" FOREIGN KEY ("policyId", "releaseId", "scope") REFERENCES "reward_policies"("id", "releaseId", "scope") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "history_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_expTransactionId_fkey" FOREIGN KEY ("expTransactionId") REFERENCES "exp_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- STAGE 12 REVIEW ADDITIONS (manual PostgreSQL constraints)
-- Do NOT run this file against development/production DB. Review against actual migration history first.
-- Prerequisite: extension vector must already be available before lesson_revision_chunks creation.

-- Across releases: one active enrollment per campaign/user.
CREATE UNIQUE INDEX "campaign_enrollments_one_active_per_campaign"
  ON "campaign_enrollments" ("userId", "campaignId")
  WHERE "status" = 'IN_PROGRESS';

-- Across releases: one grant per stable node identity, or one campaign completion grant.
CREATE UNIQUE INDEX "reward_grants_once_per_stable_node"
  ON "reward_grants" ("userId", "campaignId", "nodeIdentityId")
  WHERE "scope" = 'NODE';
CREATE UNIQUE INDEX "reward_grants_once_per_campaign"
  ON "reward_grants" ("userId", "campaignId")
  WHERE "scope" = 'CAMPAIGN';

-- NULL nodeId does not participate in normal unique(releaseId,nodeId).
CREATE UNIQUE INDEX "reward_policies_one_campaign_policy_per_release"
  ON "reward_policies" ("releaseId") WHERE "scope" = 'CAMPAIGN';

ALTER TABLE "reward_policies" ADD CONSTRAINT "reward_policies_scope_node_check"
  CHECK (("scope" = 'NODE' AND "nodeId" IS NOT NULL) OR ("scope" = 'CAMPAIGN' AND "nodeId" IS NULL));
ALTER TABLE "reward_policies" ADD CONSTRAINT "reward_policies_exp_nonnegative_check"
  CHECK ("expAmount" >= 0);
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_scope_identity_check"
  CHECK (("scope" = 'NODE' AND "nodeIdentityId" IS NOT NULL) OR ("scope" = 'CAMPAIGN' AND "nodeIdentityId" IS NULL));
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_exp_nonnegative_check"
  CHECK ("grantedExp" >= 0);

-- Only LESSON and QUIZ activity types are supported by the MVP.
ALTER TABLE "node_activities" ADD CONSTRAINT "node_activities_revision_by_type_check"
  CHECK (("type" = 'LESSON' AND "lessonRevisionId" IS NOT NULL AND "quizRevisionId" IS NULL)
      OR ("type" = 'QUIZ' AND "quizRevisionId" IS NOT NULL AND "lessonRevisionId" IS NULL));
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_one_evidence_check"
  CHECK ("lessonCompletionId" IS NULL OR "quizAttemptId" IS NULL);
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_completed_evidence_check"
  CHECK ("status" <> 'COMPLETED' OR
        (("lessonCompletionId" IS NOT NULL AND "quizAttemptId" IS NULL)
         OR ("lessonCompletionId" IS NULL AND "quizAttemptId" IS NOT NULL)));

ALTER TABLE "node_prerequisites" ADD CONSTRAINT "node_prerequisites_no_self_check"
  CHECK ("nodeId" <> "prerequisiteNodeId");
ALTER TABLE "campaign_releases" ADD CONSTRAINT "campaign_releases_version_positive_check" CHECK ("version" > 0);
ALTER TABLE "lesson_revisions" ADD CONSTRAINT "lesson_revisions_version_positive_check" CHECK ("version" > 0);
ALTER TABLE "quiz_revisions" ADD CONSTRAINT "quiz_revisions_version_positive_check" CHECK ("version" > 0);
ALTER TABLE "quiz_revisions" ADD CONSTRAINT "quiz_revisions_pass_score_range_check" CHECK ("passScore" BETWEEN 0 AND 100);
ALTER TABLE "quiz_revisions" ADD CONSTRAINT "quiz_revisions_time_limit_positive_check" CHECK ("timeLimit" IS NULL OR "timeLimit" > 0);
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_card_granted_requires_card_check"
  CHECK (NOT "cardGranted" OR "cardId" IS NOT NULL);

-- REMAINING BLOCKERS before applying:
-- 1) Compare against actual DB/migration history, not only two schema files.
-- 2) Published revision/release immutability and revision-matched progress evidence not enforced.
-- 3) Campaign/RewardPolicy stable identity cross-reference consistency needs service/DB validation.
-- 4) PostgreSQL test database smoke test and existing data backfill plan needed.
-- 5) Enum ADD VALUE multi-value compatibility depends on actual PostgreSQL version.
