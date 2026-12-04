BEGIN;
ALTER TYPE "NodeActivityType" ADD VALUE 'MINIGAME';
ALTER TYPE "NodeActivityType" ADD VALUE 'SIMULATION';
CREATE TABLE "activity_attempts" (
 "id" TEXT PRIMARY KEY,
 "nodeProgressId" TEXT NOT NULL,
 "activityId" TEXT NOT NULL,
 "nodeId" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "requestKey" TEXT NOT NULL,
 "configHash" TEXT NOT NULL,
 "submission" JSONB NOT NULL,
 "score" INTEGER NOT NULL CHECK ("score" BETWEEN 0 AND 100),
 "passed" BOOLEAN NOT NULL,
 "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "activity_attempts_nodeProgressId_nodeId_userId_fkey" FOREIGN KEY ("nodeProgressId", "nodeId", "userId") REFERENCES "node_progress"("id", "nodeId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "activity_attempts_activityId_nodeId_fkey" FOREIGN KEY ("activityId", "nodeId") REFERENCES "node_activities"("id", "nodeId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "activity_attempts_nodeProgressId_activityId_requestKey_key" ON "activity_attempts"("nodeProgressId", "activityId", "requestKey");
CREATE UNIQUE INDEX "activity_attempts_evidence_key" ON "activity_attempts"("id", "nodeProgressId", "activityId", "nodeId", "userId");
CREATE INDEX "activity_attempts_nodeProgressId_activityId_submittedAt_idx" ON "activity_attempts"("nodeProgressId", "activityId", "submittedAt");
ALTER TABLE "node_activity_progress" ADD COLUMN "activityAttemptId" TEXT;
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_interactive_evidence_fkey" FOREIGN KEY ("activityAttemptId", "nodeProgressId", "activityId", "nodeId", "userId") REFERENCES "activity_attempts"("id", "nodeProgressId", "activityId", "nodeId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "node_activity_progress" ADD CONSTRAINT "node_activity_progress_single_evidence_check" CHECK (num_nonnulls("lessonCompletionId", "quizAttemptId", "activityAttemptId") <= 1);
COMMIT;
