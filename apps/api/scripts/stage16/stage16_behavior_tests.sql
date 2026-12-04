-- Stage 16: behavioral tests. Run ONLY in a fresh disposable database after baseline + Stage12 + Stage13.
-- Assertions fail loudly; fixture is rolled back. Never use on a real database.
BEGIN;
INSERT INTO "education_levels" ("id","name","code","updatedAt") VALUES ('s16_level','Stage16','S16LEVEL',now());
INSERT INTO "grades" ("id","educationLevelId","name","code","updatedAt") VALUES ('s16_grade','s16_level','Stage16','S16GRADE',now());
INSERT INTO "users" ("id","email","passwordHash","fullName","updatedAt") VALUES ('s16_user','s16@example.invalid','unused','Stage16',now());
INSERT INTO "lessons" ("id","title","slug","content","gradeId","updatedAt") VALUES ('s16_lesson','Stage16 lesson','s16-lesson','content','s16_grade',now());
INSERT INTO "quizzes" ("id","lessonId","title","updatedAt") VALUES ('s16_quiz','s16_lesson','Stage16 quiz',now());
INSERT INTO "lesson_revisions" ("id","lessonId","version","title","content","contentHash","status","publishedAt") VALUES
 ('s16_lr1','s16_lesson',1,'Published lesson','v1','hash1','PUBLISHED',now()),
 ('s16_lr2','s16_lesson',2,'Draft lesson','v2','hash2','DRAFT',NULL);
INSERT INTO "quiz_revisions" ("id","quizId","version","title","status","publishedAt") VALUES
 ('s16_qr1','s16_quiz',1,'Published quiz','DRAFT',NULL),
 ('s16_qr2','s16_quiz',2,'Draft quiz','DRAFT',NULL);
INSERT INTO "revision_questions" ("id","quizRevisionId","content","type") VALUES ('s16_question','s16_qr1','Q1','SINGLE_CHOICE');
INSERT INTO "revision_answers" ("id","revisionQuestionId","content","isCorrect") VALUES ('s16_answer','s16_question','A1',true);
-- Publish only after the complete question/answer snapshot has been inserted.
UPDATE "quiz_revisions" SET "status"='PUBLISHED', "publishedAt"=now() WHERE "id"='s16_qr1';
DO $$ BEGIN
  BEGIN
    UPDATE "lesson_revisions" SET "title"='tampered' WHERE id='s16_lr1';
    RAISE EXCEPTION 'TEST FAILURE: published lesson revision changed';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot modify published/retired %' THEN RAISE; END IF;
  END;
  BEGIN
    DELETE FROM "lesson_revisions" WHERE id='s16_lr1';
    RAISE EXCEPTION 'TEST FAILURE: published lesson revision deleted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot delete published/retired %' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE "quiz_revisions" SET "title"='tampered' WHERE id='s16_qr1';
    RAISE EXCEPTION 'TEST FAILURE: published quiz revision changed';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot modify published/retired %' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE "revision_answers" SET "content"='tampered' WHERE id='s16_answer';
    RAISE EXCEPTION 'TEST FAILURE: published answer changed';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot change revision_answers of published/retired %' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: published lesson, quiz and answer immutability';
END $$;
INSERT INTO "campaigns" ("id","slug","gradeId","updatedAt") VALUES ('s16_campaign','s16-campaign','s16_grade',now());
INSERT INTO "campaign_releases" ("id","campaignId","version","title") VALUES
 ('s16_release1','s16_campaign',1,'Release 1'),('s16_release2','s16_campaign',2,'Release 2');
INSERT INTO "campaign_node_identities" ("id","campaignId","stableKey") VALUES ('s16_identity','s16_campaign','stable-node');
INSERT INTO "campaign_nodes" ("id","campaignId","releaseId","identityId","title","displayOrder") VALUES
 ('s16_node1','s16_campaign','s16_release1','s16_identity','Node 1',1),
 ('s16_node2','s16_campaign','s16_release2','s16_identity','Node 2',1);
INSERT INTO "node_activities" ("id","nodeId","stableKey","type","title","displayOrder","lessonRevisionId","quizRevisionId") VALUES
 ('s16_activity_l','s16_node1','lesson','LESSON','Lesson',1,'s16_lr1',NULL),
 ('s16_activity_q','s16_node1','quiz','QUIZ','Quiz',2,NULL,'s16_qr1');
INSERT INTO "campaign_enrollments" ("id","userId","campaignId","releaseId") VALUES ('s16_enrollment','s16_user','s16_campaign','s16_release1');
INSERT INTO "node_progress" ("id","enrollmentId","userId","releaseId","nodeId") VALUES ('s16_np','s16_enrollment','s16_user','s16_release1','s16_node1');
INSERT INTO "lesson_revision_completions" ("id","userId","lessonRevisionId") VALUES
 ('s16_completion_wrong','s16_user','s16_lr2'),('s16_completion_right','s16_user','s16_lr1');
INSERT INTO "quiz_attempts" ("id","userId","quizId","quizRevisionId","submittedAt","passed") VALUES
 ('s16_attempt_wrong','s16_user','s16_quiz','s16_qr2',now(),true),
 ('s16_attempt_failed','s16_user','s16_quiz','s16_qr1',now(),false),
 ('s16_attempt_right','s16_user','s16_quiz','s16_qr1',now(),true);
DO $$ BEGIN
  BEGIN
    INSERT INTO "node_activity_progress" ("id","nodeProgressId","nodeId","userId","activityId","status","lessonCompletionId")
    VALUES ('s16_bad_l','s16_np','s16_node1','s16_user','s16_activity_l','COMPLETED','s16_completion_wrong');
    RAISE EXCEPTION 'TEST FAILURE: wrong lesson revision accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Lesson evidence revision mismatch%' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO "node_activity_progress" ("id","nodeProgressId","nodeId","userId","activityId","status","quizAttemptId")
    VALUES ('s16_bad_q','s16_np','s16_node1','s16_user','s16_activity_q','COMPLETED','s16_attempt_wrong');
    RAISE EXCEPTION 'TEST FAILURE: wrong quiz revision accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Quiz attempt is not a submitted pass%' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO "node_activity_progress" ("id","nodeProgressId","nodeId","userId","activityId","status","quizAttemptId")
    VALUES ('s16_bad_q2','s16_np','s16_node1','s16_user','s16_activity_q','COMPLETED','s16_attempt_failed');
    RAISE EXCEPTION 'TEST FAILURE: failed quiz accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Quiz attempt is not a submitted pass%' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: wrong lesson revision, wrong quiz revision and failed quiz rejected';
END $$;
INSERT INTO "node_activity_progress" ("id","nodeProgressId","nodeId","userId","activityId","status","lessonCompletionId") VALUES
 ('s16_good_l','s16_np','s16_node1','s16_user','s16_activity_l','COMPLETED','s16_completion_right');
INSERT INTO "node_activity_progress" ("id","nodeProgressId","nodeId","userId","activityId","status","quizAttemptId") VALUES
 ('s16_good_q','s16_np','s16_node1','s16_user','s16_activity_q','COMPLETED','s16_attempt_right');
DO $$ BEGIN
  BEGIN
    UPDATE "quiz_attempts" SET "passed"=false WHERE id='s16_attempt_right';
    RAISE EXCEPTION 'TEST FAILURE: referenced passing attempt invalidated';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'TEST FAILURE:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Cannot invalidate attempt used as completed evidence%' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'PASS: valid evidence accepted and referenced attempt protected';
END $$;
INSERT INTO "reward_policies" ("id","releaseId","nodeId","scope","expAmount") VALUES
 ('s16_policy_n1','s16_release1','s16_node1','NODE',10),
 ('s16_policy_n2','s16_release2','s16_node2','NODE',10),
 ('s16_policy_c1','s16_release1',NULL,'CAMPAIGN',50),
 ('s16_policy_c2','s16_release2',NULL,'CAMPAIGN',50);
INSERT INTO "reward_grants" ("id","userId","campaignId","releaseId","nodeIdentityId","scope","policyId","grantedExp") VALUES
 ('s16_grant_node','s16_user','s16_campaign','s16_release1','s16_identity','NODE','s16_policy_n1',10),
 ('s16_grant_campaign','s16_user','s16_campaign','s16_release1',NULL,'CAMPAIGN','s16_policy_c1',50);
DO $$ BEGIN
  BEGIN
    INSERT INTO "reward_grants" ("id","userId","campaignId","releaseId","nodeIdentityId","scope","policyId","grantedExp")
    VALUES ('s16_duplicate_node','s16_user','s16_campaign','s16_release2','s16_identity','NODE','s16_policy_n2',10);
    RAISE EXCEPTION 'TEST FAILURE: duplicate stable node reward accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
    WHEN OTHERS THEN RAISE;
  END;
  BEGIN
    INSERT INTO "reward_grants" ("id","userId","campaignId","releaseId","nodeIdentityId","scope","policyId","grantedExp")
    VALUES ('s16_duplicate_campaign','s16_user','s16_campaign','s16_release2',NULL,'CAMPAIGN','s16_policy_c2',50);
    RAISE EXCEPTION 'TEST FAILURE: duplicate campaign reward accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
    WHEN OTHERS THEN RAISE;
  END;
  RAISE NOTICE 'PASS: duplicate node/campaign rewards rejected across releases';
END $$;
ROLLBACK;
