-- CreateTable
CREATE TABLE "atlas_scenes" (
    "id" TEXT NOT NULL,
    "endYear" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "image" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "atlas_scenes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "atlas_entries" (
    "id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startYear" INTEGER NOT NULL,
    "endYear" INTEGER NOT NULL,
    "lane" INTEGER NOT NULL DEFAULT 0,
    "role" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "people" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "image" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "atlas_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "atlas_relations" (
    "id" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "toName" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "atlas_relations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "atlas_family_trees" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "matchPeople" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "root" JSONB NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "atlas_family_trees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "atlas_portraits" (
    "name" TEXT NOT NULL,
    "thumbUrl" TEXT NOT NULL,
    "fullUrl" TEXT NOT NULL,

    CONSTRAINT "atlas_portraits_pkey" PRIMARY KEY ("name")
);

-- CreateIndex
CREATE UNIQUE INDEX "atlas_scenes_endYear_key" ON "atlas_scenes"("endYear");

-- CreateIndex
CREATE INDEX "atlas_scenes_displayOrder_idx" ON "atlas_scenes"("displayOrder");

-- CreateIndex
CREATE INDEX "atlas_entries_mode_displayOrder_idx" ON "atlas_entries"("mode", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "atlas_entries_mode_name_startYear_key" ON "atlas_entries"("mode", "name", "startYear");

-- CreateIndex
CREATE INDEX "atlas_relations_displayOrder_idx" ON "atlas_relations"("displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "atlas_relations_fromName_toName_kind_key" ON "atlas_relations"("fromName", "toName", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "atlas_family_trees_slug_key" ON "atlas_family_trees"("slug");

-- CreateIndex
CREATE INDEX "atlas_family_trees_displayOrder_idx" ON "atlas_family_trees"("displayOrder");
