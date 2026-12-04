BEGIN;
CREATE TYPE "TimedActivitySessionStatus" AS ENUM ('ACTIVE','COMPLETED','EXPIRED','CANCELLED');
CREATE TABLE "timed_activity_sessions" (
 "id" TEXT PRIMARY KEY,
 "nodeProgressId" TEXT NOT NULL,
 "activityId" TEXT NOT NULL,
 "nodeId" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "configHash" TEXT NOT NULL,
 "startRequestKey" TEXT NOT NULL,
 "status" "TimedActivitySessionStatus" NOT NULL DEFAULT 'ACTIVE',
 "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "expiresAt" TIMESTAMP(3) NOT NULL,
 "finalizedAt" TIMESTAMP(3),
 "attemptId" TEXT,
 CONSTRAINT "timed_sessions_progress_fkey" FOREIGN KEY ("nodeProgressId","nodeId","userId") REFERENCES "node_progress"("id","nodeId","userId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "timed_sessions_activity_fkey" FOREIGN KEY ("activityId","nodeId") REFERENCES "node_activities"("id","nodeId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "timed_sessions_attempt_fkey" FOREIGN KEY ("attemptId","nodeProgressId","activityId","nodeId","userId") REFERENCES "activity_attempts"("id","nodeProgressId","activityId","nodeId","userId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "timed_sessions_deadline_check" CHECK ("expiresAt" > "startedAt"),
 CONSTRAINT "timed_sessions_finalized_time_check" CHECK ("finalizedAt" IS NULL OR "finalizedAt" >= "startedAt"),
 CONSTRAINT "timed_sessions_lifecycle_check" CHECK (
   ("status" = 'ACTIVE' AND "finalizedAt" IS NULL AND "attemptId" IS NULL) OR
   ("status" IN ('COMPLETED','EXPIRED') AND "finalizedAt" IS NOT NULL AND "attemptId" IS NOT NULL) OR
   ("status" = 'CANCELLED' AND "finalizedAt" IS NOT NULL AND "attemptId" IS NULL)
 )
);
CREATE UNIQUE INDEX "timed_sessions_attempt_key" ON "timed_activity_sessions"("attemptId");
CREATE UNIQUE INDEX "timed_sessions_start_key" ON "timed_activity_sessions"("nodeProgressId","activityId","startRequestKey");
CREATE UNIQUE INDEX "timed_sessions_one_active_key" ON "timed_activity_sessions"("nodeProgressId","activityId") WHERE "status" = 'ACTIVE';
CREATE INDEX "timed_sessions_status_idx" ON "timed_activity_sessions"("nodeProgressId","activityId","status");
CREATE TABLE "timed_activity_events" (
 "id" TEXT PRIMARY KEY,
 "sessionId" TEXT NOT NULL,
 "requestKey" TEXT NOT NULL,
 "actionId" TEXT NOT NULL,
 "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "timed_events_session_fkey" FOREIGN KEY ("sessionId") REFERENCES "timed_activity_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "timed_events_request_key" ON "timed_activity_events"("sessionId","requestKey");
CREATE INDEX "timed_events_received_idx" ON "timed_activity_events"("sessionId","receivedAt");
COMMIT;
