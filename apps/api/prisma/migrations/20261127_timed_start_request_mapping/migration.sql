BEGIN;
CREATE UNIQUE INDEX "timed_sessions_mapping_scope_key" ON "timed_activity_sessions"("id","nodeProgressId","activityId");
CREATE TABLE "timed_activity_start_requests" (
  "nodeProgressId" TEXT NOT NULL,
  "activityId" TEXT NOT NULL,
  "requestKey" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  CONSTRAINT "timed_start_requests_pkey" PRIMARY KEY ("nodeProgressId","activityId","requestKey"),
  CONSTRAINT "timed_start_requests_session_fkey" FOREIGN KEY ("sessionId","nodeProgressId","activityId") REFERENCES "timed_activity_sessions"("id","nodeProgressId","activityId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "timed_start_requests_session_idx" ON "timed_activity_start_requests"("sessionId");
INSERT INTO "timed_activity_start_requests" ("nodeProgressId","activityId","requestKey","sessionId")
SELECT "nodeProgressId","activityId","startRequestKey","id" FROM "timed_activity_sessions";
COMMIT;
