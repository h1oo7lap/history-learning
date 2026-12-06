-- Stage 24D: transaction-only simulated pointer assignment; ROLLBACK is mandatory.
-- Intended ONLY for disposable Stage17/19B fixtures, never a live DB.
\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE l_count int; q_count int; missing int;
BEGIN
 SELECT COUNT(*) INTO l_count FROM lesson_revisions
 WHERE "lessonId"='s16_lesson' AND status='PUBLISHED' AND "publishedAt" IS NOT NULL;
 SELECT COUNT(*) INTO q_count FROM quiz_revisions
 WHERE "quizId"='s16_quiz' AND status='PUBLISHED' AND "publishedAt" IS NOT NULL;
 IF l_count <> 1 OR q_count <> 1 THEN
  RAISE EXCEPTION 'Ambiguous published revision candidates: lesson %, quiz %',l_count,q_count;
 END IF;
 SELECT COUNT(*) INTO missing FROM lessons WHERE id='s16_lesson' AND "currentRevisionId" IS NULL;
 IF missing<>1 THEN RAISE EXCEPTION 'Unexpected fixture lesson pointer state'; END IF;
 SELECT COUNT(*) INTO missing FROM quizzes WHERE id='s16_quiz' AND "currentRevisionId" IS NULL;
 IF missing<>1 THEN RAISE EXCEPTION 'Unexpected fixture quiz pointer state'; END IF;
END $$;
CREATE TEMP TABLE stage24d_before AS
SELECT (SELECT COUNT(*) FROM quiz_attempts) attempts,
       (SELECT COUNT(*) FROM reward_grants) grants,
       (SELECT COUNT(*) FROM exp_transactions) exp_tx,
       (SELECT COUNT(*) FROM user_cards) cards;
UPDATE lessons SET "currentRevisionId"='s16_lr1' WHERE id='s16_lesson' AND "currentRevisionId" IS NULL;
UPDATE quizzes SET "currentRevisionId"='s16_qr1' WHERE id='s16_quiz' AND "currentRevisionId" IS NULL;
-- Repeating the exact same guarded update must be a no-op.
UPDATE lessons SET "currentRevisionId"='s16_lr1' WHERE id='s16_lesson' AND "currentRevisionId" IS NULL;
UPDATE quizzes SET "currentRevisionId"='s16_qr1' WHERE id='s16_quiz' AND "currentRevisionId" IS NULL;
DO $$
BEGIN
 IF (SELECT "currentRevisionId" FROM lessons WHERE id='s16_lesson') IS DISTINCT FROM 's16_lr1'
 OR (SELECT "currentRevisionId" FROM quizzes WHERE id='s16_quiz') IS DISTINCT FROM 's16_qr1'
 THEN RAISE EXCEPTION 'Pointer assignment failed'; END IF;
 IF EXISTS (
 SELECT 1 FROM stage24d_before b WHERE
 b.attempts<>(SELECT COUNT(*) FROM quiz_attempts) OR
 b.grants<>(SELECT COUNT(*) FROM reward_grants) OR
 b.exp_tx<>(SELECT COUNT(*) FROM exp_transactions) OR
 b.cards<>(SELECT COUNT(*) FROM user_cards)
 ) THEN RAISE EXCEPTION 'Unintended side effect count'; END IF;
 RAISE NOTICE 'PASS: unique published candidates, guarded pointer assignment, repeat no-op, reward/attempt counts unchanged';
END $$;
ROLLBACK;
DO $$
BEGIN
 IF (SELECT "currentRevisionId" FROM lessons WHERE id='s16_lesson') IS NOT NULL
 OR (SELECT "currentRevisionId" FROM quizzes WHERE id='s16_quiz') IS NOT NULL
 THEN RAISE EXCEPTION 'ROLLBACK did not restore pointers'; END IF;
 RAISE NOTICE 'PASS: ROLLBACK restored both original NULL pointers';
END $$;
