\set ON_ERROR_STOP on
DO $$
DECLARE t text; actual text; expected text;
BEGIN
 IF (SELECT count(*) FROM lesson_revisions WHERE "lessonId"='s25b_l')<>1
 OR (SELECT count(*) FROM quiz_revisions WHERE "quizId"='s25b_quiz')<>1
 OR (SELECT count(*) FROM revision_questions WHERE "quizRevisionId"='s25d_qr1')<>2
 OR (SELECT count(*) FROM revision_answers WHERE "revisionQuestionId" LIKE 's25d_r_s25b_q%')<>4
 THEN RAISE EXCEPTION 'Concurrent result duplicates or incomplete revision graph'; END IF;
 FOREACH t IN ARRAY ARRAY['quiz_attempts','quiz_attempt_answers','reward_grants','exp_transactions','user_cards','lesson_progress'] LOOP
  EXECUTE format('SELECT md5(coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.id)::text,''[]'')) FROM %I r',t) INTO actual;
  SELECT digest INTO expected FROM stage25d_snapshot WHERE table_name=t;
  IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Historical integrity mismatch for %',t; END IF;
 END LOOP;
 RAISE NOTICE 'PASS: two concurrent sessions produced one DRAFT revision graph (1/1/2/4)';
 RAISE NOTICE 'PASS: full-row JSON digests unchanged for attempts, attempt answers, rewards, EXP, cards, progress';
END $$;
