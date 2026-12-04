\set ON_ERROR_STOP on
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

CREATE TABLE stage25d_snapshot (table_name text PRIMARY KEY, digest text NOT NULL);
DO $$
DECLARE t text; digest text;
BEGIN
 FOREACH t IN ARRAY ARRAY['quiz_attempts','quiz_attempt_answers','reward_grants','exp_transactions','user_cards','lesson_progress'] LOOP
  EXECUTE format('SELECT md5(coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.id)::text,''[]'')) FROM %I r',t) INTO digest;
  INSERT INTO stage25d_snapshot(table_name,digest) VALUES (t,digest);
 END LOOP;
END $$;
COMMIT;
