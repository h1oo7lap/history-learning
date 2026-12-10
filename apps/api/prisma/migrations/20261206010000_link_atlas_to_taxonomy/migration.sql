-- AlterTable
ALTER TABLE "atlas_entries" ADD COLUMN     "eventId" TEXT,
ADD COLUMN     "periodId" TEXT;

-- AlterTable
ALTER TABLE "atlas_relations" ADD COLUMN     "fromCharacterId" TEXT,
ADD COLUMN     "toCharacterId" TEXT;

-- CreateTable
CREATE TABLE "atlas_entry_characters" (
    "entryId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "atlas_entry_characters_pkey" PRIMARY KEY ("entryId","characterId")
);

-- DropTable
DROP TABLE IF EXISTS "atlas_portraits";

-- CreateIndex
CREATE INDEX "atlas_entries_periodId_idx" ON "atlas_entries"("periodId");

-- CreateIndex
CREATE INDEX "atlas_entries_eventId_idx" ON "atlas_entries"("eventId");

-- CreateIndex
CREATE INDEX "atlas_entry_characters_characterId_idx" ON "atlas_entry_characters"("characterId");

-- CreateIndex
CREATE INDEX "atlas_relations_fromCharacterId_idx" ON "atlas_relations"("fromCharacterId");

-- CreateIndex
CREATE INDEX "atlas_relations_toCharacterId_idx" ON "atlas_relations"("toCharacterId");

-- AddForeignKey
ALTER TABLE "atlas_entries" ADD CONSTRAINT "atlas_entries_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "historical_periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atlas_entries" ADD CONSTRAINT "atlas_entries_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "historical_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atlas_entry_characters" ADD CONSTRAINT "atlas_entry_characters_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "atlas_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atlas_entry_characters" ADD CONSTRAINT "atlas_entry_characters_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "historical_characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atlas_relations" ADD CONSTRAINT "atlas_relations_fromCharacterId_fkey" FOREIGN KEY ("fromCharacterId") REFERENCES "historical_characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atlas_relations" ADD CONSTRAINT "atlas_relations_toCharacterId_fkey" FOREIGN KEY ("toCharacterId") REFERENCES "historical_characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
