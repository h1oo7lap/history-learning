-- Stage 15: transactional behavioral checks. Execute only after baseline + Stage12 + Stage13.
-- Entire fixture rolls back. An unexpected acceptance raises an error and fails the runner.
BEGIN;
INSERT INTO "education_levels" ("id","name","code","updatedAt") VALUES ('s15_level','Stage15 Level','S15LV',now());
INSERT INTO "grades" ("id","educationLevelId","name","code","updatedAt") VALUES ('s15_grade','s15_level','Stage15 Grade','S15GR',now());
INSERT INTO "campaigns" ("id","slug","gradeId","updatedAt") VALUES ('s15_campaign','s15-campaign','s15_grade',now());
INSERT INTO "campaign_releases" ("id","campaignId","version","title","status","publishedAt") VALUES ('s15_release','s15_campaign',1,'Published','PUBLISHED',now());
DO $$ BEGIN
  BEGIN
    UPDATE "campaign_releases" SET "title"='tampered' WHERE "id"='s15_release';
    RAISE EXCEPTION 'TEST FAILURE: published release title modification was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot modify published/retired %' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: published release cannot be edited';
  BEGIN
    DELETE FROM "campaign_releases" WHERE "id"='s15_release';
    RAISE EXCEPTION 'TEST FAILURE: published release deletion was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot delete published/retired %' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: published release cannot be deleted';
  BEGIN
    INSERT INTO "campaign_node_identities" ("id","campaignId","stableKey") VALUES ('s15_identity','s15_campaign','node-1');
    INSERT INTO "campaign_nodes" ("id","campaignId","releaseId","identityId","title","displayOrder") VALUES ('s15_node','s15_campaign','s15_release','s15_identity','Should fail',1);
    RAISE EXCEPTION 'TEST FAILURE: published release node insertion was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot change campaign_nodes of published/retired %' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: published release cannot gain a node';
END $$;
UPDATE "campaign_releases" SET "status"='RETIRED' WHERE "id"='s15_release';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM "campaign_releases" WHERE "id"='s15_release' AND "status"='RETIRED') THEN
    RAISE EXCEPTION 'TEST FAILURE: publish-to-retire transition did not persist';
  END IF;
  RAISE NOTICE 'PASS: published release can retire';
  BEGIN
    UPDATE "campaign_releases" SET "status"='DRAFT' WHERE "id"='s15_release';
    RAISE EXCEPTION 'TEST FAILURE: retired release was reopened';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot modify published/retired %' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: retired release cannot reopen';
END $$;
ROLLBACK;
-- Structural assertions for reward uniqueness (not a concurrent execution test).
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='reward_grants_once_per_stable_node') THEN
   RAISE EXCEPTION 'TEST FAILURE: node reward uniqueness index absent';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname=current_schema() AND indexname='reward_grants_once_per_campaign') THEN
   RAISE EXCEPTION 'TEST FAILURE: campaign reward uniqueness index absent';
 END IF;
 RAISE NOTICE 'PASS: reward uniqueness indexes exist (behavior not yet tested)';
END $$;
