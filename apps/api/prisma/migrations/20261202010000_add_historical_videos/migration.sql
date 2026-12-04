BEGIN;

-- CreateEnum
CREATE TYPE "VideoProvider" AS ENUM ('YOUTUBE', 'MP4', 'CLOUDINARY');

-- CreateEnum
CREATE TYPE "HistoricalVideoKind" AS ENUM ('DOCUMENTARY', 'ARCHIVE', 'ANIMATION', 'REENACTMENT', 'HERITAGE', 'RECONSTRUCTION', 'BIOGRAPHY', 'LECTURE', 'REVIEW');

-- AlterEnum
ALTER TYPE "NodeActivityType" ADD VALUE 'VIDEO';

-- AlterTable
ALTER TABLE "node_activities" ADD COLUMN     "videoId" TEXT;

-- CreateTable
CREATE TABLE "historical_videos" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "provider" "VideoProvider" NOT NULL DEFAULT 'YOUTUBE',
    "playbackKey" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "publisher" TEXT,
    "rightsNote" TEXT,
    "durationSeconds" INTEGER,
    "thumbnailUrl" TEXT,
    "language" TEXT NOT NULL DEFAULT 'vi',
    "kind" "HistoricalVideoKind" NOT NULL,
    "gradeId" TEXT NOT NULL,
    "topicId" TEXT,
    "periodId" TEXT,
    "embedReviewed" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "historical_videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_progress" (
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL DEFAULT '',
    "activityId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "watchedSeconds" INTEGER NOT NULL DEFAULT 0,
    "coverage" JSONB NOT NULL DEFAULT '[]',
    "completedAt" TIMESTAMP(3),
    "sessionId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL DEFAULT 0,
    "lastSampleAt" TIMESTAMP(3) NOT NULL,
    "playing" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "video_progress_pkey" PRIMARY KEY ("userId","videoId","scopeKey")
);

-- CreateTable
CREATE TABLE "video_favorites" (
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_favorites_pkey" PRIMARY KEY ("userId","videoId")
);

-- CreateTable
CREATE TABLE "video_transcripts" (
    "videoId" TEXT NOT NULL,
    "segments" JSONB NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "video_transcripts_pkey" PRIMARY KEY ("videoId")
);

-- CreateTable
CREATE TABLE "video_lesson_links" (
    "videoId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,

    CONSTRAINT "video_lesson_links_pkey" PRIMARY KEY ("videoId","lessonId")
);

-- CreateTable
CREATE TABLE "video_character_links" (
    "videoId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,

    CONSTRAINT "video_character_links_pkey" PRIMARY KEY ("videoId","characterId")
);

-- CreateTable
CREATE TABLE "video_event_links" (
    "videoId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,

    CONSTRAINT "video_event_links_pkey" PRIMARY KEY ("videoId","eventId")
);

-- CreateIndex
CREATE UNIQUE INDEX "historical_videos_slug_key" ON "historical_videos"("slug");

-- CreateIndex
CREATE INDEX "historical_videos_status_gradeId_publishedAt_idx" ON "historical_videos"("status", "gradeId", "publishedAt");

-- CreateIndex
CREATE INDEX "historical_videos_status_featured_idx" ON "historical_videos"("status", "featured");

-- CreateIndex
CREATE INDEX "historical_videos_status_topicId_idx" ON "historical_videos"("status", "topicId");

-- CreateIndex
CREATE INDEX "historical_videos_status_periodId_idx" ON "historical_videos"("status", "periodId");

-- CreateIndex
CREATE INDEX "historical_videos_status_kind_idx" ON "historical_videos"("status", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "historical_videos_provider_playbackKey_key" ON "historical_videos"("provider", "playbackKey");

-- CreateIndex
CREATE INDEX "video_progress_userId_scopeKey_updatedAt_idx" ON "video_progress"("userId", "scopeKey", "updatedAt");

-- CreateIndex
CREATE INDEX "video_progress_videoId_idx" ON "video_progress"("videoId");

-- CreateIndex
CREATE INDEX "video_progress_activityId_idx" ON "video_progress"("activityId");

-- CreateIndex
CREATE INDEX "video_favorites_videoId_idx" ON "video_favorites"("videoId");

-- CreateIndex
CREATE INDEX "video_lesson_links_lessonId_idx" ON "video_lesson_links"("lessonId");

-- CreateIndex
CREATE INDEX "video_character_links_characterId_idx" ON "video_character_links"("characterId");

-- CreateIndex
CREATE INDEX "video_event_links_eventId_idx" ON "video_event_links"("eventId");

-- CreateIndex
CREATE INDEX "node_activities_videoId_idx" ON "node_activities"("videoId");

-- CreateIndex
CREATE UNIQUE INDEX "node_activities_id_videoId_key" ON "node_activities"("id", "videoId");

-- AddForeignKey
ALTER TABLE "node_activities" ADD CONSTRAINT "node_activities_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_videos" ADD CONSTRAINT "historical_videos_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_videos" ADD CONSTRAINT "historical_videos_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_videos" ADD CONSTRAINT "historical_videos_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "historical_periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_activityId_videoId_fkey" FOREIGN KEY ("activityId", "videoId") REFERENCES "node_activities"("id", "videoId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_favorites" ADD CONSTRAINT "video_favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_favorites" ADD CONSTRAINT "video_favorites_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_transcripts" ADD CONSTRAINT "video_transcripts_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_lesson_links" ADD CONSTRAINT "video_lesson_links_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_lesson_links" ADD CONSTRAINT "video_lesson_links_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_character_links" ADD CONSTRAINT "video_character_links_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_character_links" ADD CONSTRAINT "video_character_links_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "historical_characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_event_links" ADD CONSTRAINT "video_event_links_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "historical_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_event_links" ADD CONSTRAINT "video_event_links_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "historical_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "node_activities" ADD CONSTRAINT "node_activities_video_type_check"
    CHECK (("type"::text = 'VIDEO') = ("videoId" IS NOT NULL));

ALTER TABLE "historical_videos" ADD CONSTRAINT "historical_videos_publication_check"
    CHECK (("durationSeconds" IS NULL OR "durationSeconds" BETWEEN 1 AND 14400)
       AND ("status"::text <> 'PUBLISHED' OR
           ("durationSeconds" IS NOT NULL AND "embedReviewed" AND NULLIF(TRIM("rightsNote"), '') IS NOT NULL AND "publishedAt" IS NOT NULL)));

ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_scope_check"
    CHECK (("activityId" IS NULL AND "scopeKey" = '') OR ("activityId" IS NOT NULL AND "scopeKey" = "activityId"));

ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_sample_check"
    CHECK ("position" BETWEEN 0 AND 14400 AND "watchedSeconds" BETWEEN 0 AND 14400
        AND "sequence" >= 0 AND jsonb_typeof("coverage") = 'array');

COMMIT;
