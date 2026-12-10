-- Stage 25A synthetic legacy fixture. DISPOSABLE DATABASE ONLY.
-- Requires Stage 17/19B fixture. Adds legacy question/answer rows; never rewrites attempts.
BEGIN;
INSERT INTO "questions" ("id","quizId","content","type","updatedAt") VALUES
 ('s25_q1','s16_quiz','Which dynasty?','SINGLE_CHOICE',now()),
 ('s25_q2','s16_quiz','Which year?','SINGLE_CHOICE',now());
INSERT INTO "answers" ("id","questionId","content","isCorrect") VALUES
 ('s25_a1','s25_q1','Tran',true),('s25_a2','s25_q1','Ly',false),
 ('s25_a3','s25_q2','1288',true),('s25_a4','s25_q2','1226',false);
-- Deliberately incomplete second quiz: no legacy questions.
INSERT INTO "lessons" ("id","title","slug","content","gradeId","updatedAt") VALUES
 ('s25_l_missing','Legacy missing questions','s25-missing-questions','<p>Legacy lesson</p>','s16_grade',now());
INSERT INTO "quizzes" ("id","lessonId","title","updatedAt") VALUES
 ('s25_quiz_missing','s25_l_missing','Incomplete legacy quiz',now());
COMMIT;
