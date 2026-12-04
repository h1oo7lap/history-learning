CREATE TABLE "atlas_aliases" (
 "key" TEXT PRIMARY KEY,
 "kind" TEXT NOT NULL CHECK ("kind" IN ('character','event','period')),
 "name" TEXT NOT NULL,
 "targetId" TEXT NOT NULL,
 "enabled" BOOLEAN NOT NULL DEFAULT true
);
