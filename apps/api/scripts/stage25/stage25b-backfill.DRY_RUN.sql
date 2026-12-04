\set ON_ERROR_STOP on
-- Stage25B: synthetic legacy -> DRAFT revision dry run. Disposable Docker only.
-- Everything below is rolled back, including the added valid legacy fixture.
BEGIN;
INSERT INTO lessons ("id","title","slug","content","gradeId","updatedAt")
VALUES ('s25b_l','Stage25B legacy lesson','s25b-lesson','<p>Lesson legacy content</p>','s16_grade',now());
INSERT INTO quizzes ("id","lessonId","title","updatedAt")
VALUES ('s25b_quiz','s25b_l','Stage25B legacy quiz',now());
INSERT INTO questions ("id","quizId","content","type","displayOrder","updatedAt")
VALUES ('s25b_q1','s25b_quiz','Which dynasty?','SINGLE_CHOICE',1,now()),
       ('s25b_q2','s25b_quiz','Which year?','SINGLE_CHOICE',2,now());
INSERT INTO answers ("id","questionId","content","isCorrect","displayOrder")
VALUES ('s25b_a1','s25b_q1','Tran',true,1),('s25b_a2','s25b_q1','Ly',false,2),
       ('s25b_a3','s25b_q2','1288',true,1),('s25b_a4','s25b_q2','1226',false,2);
CREATE TEMP TABLE s25b_before AS
SELECT (SELECT count(*) FROM quiz_attempts) attempts,
       (SELECT count(*) FROM quiz_attempt_answers) attempt_answers,
       (SELECT count(*) FROM reward_grants) grants,
       (SELECT count(*) FROM exp_transactions) exp_transactions,
       (SELECT count(*) FROM user_cards) user_cards;
DO $$
BEGIN
 IF (SELECT count(*) FROM questions WHERE "quizId"='s25b_quiz')<>2
 OR EXISTS (SELECT 1 FROM questions q WHERE q."quizId"='s25b_quiz' AND
    (SELECT count(*) FROM answers a WHERE a."questionId"=q.id)<2)
 OR EXISTS (SELECT 1 FROM questions q WHERE q."quizId"='s25b_quiz' AND
    (SELECT count(*) FROM answers a WHERE a."questionId"=q.id AND a."isCorrect")<>1)
 THEN RAISE EXCEPTION 'Invalid synthetic legacy quiz'; END IF;
 IF EXISTS (SELECT 1 FROM questions WHERE "quizId"='s25_quiz_missing') THEN
   RAISE EXCEPTION 'Expected incomplete quiz fixture missing'; END IF;
END $$;
-- DRAFT only; publishing is deliberately out of scope.
-- Hash is illustrative, NOT the application's canonical hash algorithm.
INSERT INTO lesson_revisions ("id","lessonId","version","title","content","contentJson","contentHash","status")
SELECT 's25b_lr1',l.id,1,l.title,l.content,l."contentJson",md5(l.content),'DRAFT'
FROM lessons l WHERE l.id='s25b_l'
AND NOT EXISTS (SELECT 1 FROM lesson_revisions r WHERE r."lessonId"=l.id);
INSERT INTO quiz_revisions ("id","quizId","version","title","description","passScore","timeLimit","status")
SELECT 's25b_qr1',q.id,1,q.title,q.description,q."passScore",q."timeLimit",'DRAFT'
FROM quizzes q WHERE q.id='s25b_quiz'
AND EXISTS (SELECT 1 FROM questions x WHERE x."quizId"=q.id)
AND NOT EXISTS (SELECT 1 FROM quiz_revisions r WHERE r."quizId"=q.id);
INSERT INTO revision_questions ("id","quizRevisionId","content","type","points","explanation","displayOrder")
SELECT 's25b_r_'||q.id,'s25b_qr1',q.content,q.type,q.points,q.explanation,q."displayOrder"
FROM questions q WHERE q."quizId"='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM revision_questions rq WHERE rq.id='s25b_r_'||q.id);
INSERT INTO revision_answers ("id","revisionQuestionId","content","isCorrect","displayOrder")
SELECT 's25b_r_'||a.id,'s25b_r_'||q.id,a.content,a."isCorrect",a."displayOrder"
FROM answers a JOIN questions q ON q.id=a."questionId" WHERE q."quizId"='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM revision_answers ra WHERE ra.id='s25b_r_'||a.id);
-- Repeat identical operations to demonstrate guarded inserts are no-ops.
INSERT INTO lesson_revisions ("id","lessonId","version","title","content","contentHash","status")
SELECT 's25b_lr1',l.id,1,l.title,l.content,md5(l.content),'DRAFT'
FROM lessons l WHERE l.id='s25b_l'
AND NOT EXISTS (SELECT 1 FROM lesson_revisions r WHERE r."lessonId"=l.id);
INSERT INTO quiz_revisions ("id","quizId","version","title","status")
SELECT 's25b_qr1',q.id,1,q.title,'DRAFT' FROM quizzes q WHERE q.id='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM quiz_revisions r WHERE r."quizId"=q.id);
INSERT INTO revision_questions ("id","quizRevisionId","content","type")
SELECT 's25b_r_'||q.id,'s25b_qr1',q.content,q.type FROM questions q
WHERE q."quizId"='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM revision_questions rq WHERE rq.id='s25b_r_'||q.id);
INSERT INTO revision_answers ("id","revisionQuestionId","content","isCorrect")
SELECT 's25b_r_'||a.id,'s25b_r_'||q.id,a.content,a."isCorrect"
FROM answers a JOIN questions q ON q.id=a."questionId" WHERE q."quizId"='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM revision_answers ra WHERE ra.id='s25b_r_'||a.id);
DO $$
BEGIN
 IF (SELECT count(*) FROM lesson_revisions WHERE "lessonId"='s25b_l')<>1
 OR (SELECT count(*) FROM quiz_revisions WHERE "quizId"='s25b_quiz')<>1
 OR (SELECT count(*) FROM revision_questions WHERE "quizRevisionId"='s25b_qr1')<>2
 OR (SELECT count(*) FROM revision_answers WHERE "revisionQuestionId" LIKE 's25b_r_s25b_q%')<>4
 THEN RAISE EXCEPTION 'Backfill snapshot count mismatch'; END IF;
 IF EXISTS (SELECT 1 FROM quiz_revisions WHERE "quizId"='s25_quiz_missing')
 THEN RAISE EXCEPTION 'Incomplete quiz was backfilled'; END IF;
 IF EXISTS (SELECT 1 FROM s25b_before b WHERE
 b.attempts<>(SELECT count(*) FROM quiz_attempts)
 OR b.attempt_answers<>(SELECT count(*) FROM quiz_attempt_answers)
 OR b.grants<>(SELECT count(*) FROM reward_grants)
 OR b.exp_transactions<>(SELECT count(*) FROM exp_transactions)
 OR b.user_cards<>(SELECT count(*) FROM user_cards))
 THEN RAISE EXCEPTION 'Historical/reward row counts changed'; END IF;
 RAISE NOTICE 'PASS: synthetic legacy lesson and quiz converted to DRAFT revisions with 2 questions and 4 answers';
 RAISE NOTICE 'PASS: repeated guarded inserts no-op; incomplete quiz skipped; attempt/reward counts unchanged';
END $$;
ROLLBACK;
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM lesson_revisions WHERE id='s25b_lr1')
 OR EXISTS (SELECT 1 FROM quiz_revisions WHERE id='s25b_qr1')
 OR EXISTS (SELECT 1 FROM lessons WHERE id='s25b_l')
 THEN RAISE EXCEPTION 'Rollback did not remove synthetic fixture/backfill'; END IF;
 RAISE NOTICE 'PASS: transaction rollback restored original fixture state';
END $$;
