\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(8725125);

INSERT INTO lesson_revisions ("id","lessonId","version","title","content","contentHash","status")
SELECT 's25d_lr1',l.id,1,l.title,l.content,md5(l.content),'DRAFT' FROM lessons l
WHERE l.id='s25b_l' AND NOT EXISTS (SELECT 1 FROM lesson_revisions r WHERE r."lessonId"=l.id);
INSERT INTO quiz_revisions ("id","quizId","version","title","status")
SELECT 's25d_qr1',q.id,1,q.title,'DRAFT' FROM quizzes q WHERE q.id='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM quiz_revisions r WHERE r."quizId"=q.id);
INSERT INTO revision_questions ("id","quizRevisionId","content","type","points","explanation","displayOrder")
SELECT 's25d_r_'||q.id,'s25d_qr1',q.content,q.type,q.points,q.explanation,q."displayOrder"
FROM questions q WHERE q."quizId"='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM revision_questions rq WHERE rq.id='s25d_r_'||q.id);
INSERT INTO revision_answers ("id","revisionQuestionId","content","isCorrect","displayOrder")
SELECT 's25d_r_'||a.id,'s25d_r_'||q.id,a.content,a."isCorrect",a."displayOrder"
FROM answers a JOIN questions q ON q.id=a."questionId" WHERE q."quizId"='s25b_quiz'
AND NOT EXISTS (SELECT 1 FROM revision_answers ra WHERE ra.id='s25d_r_'||a.id);
SELECT pg_sleep(5);
COMMIT;
