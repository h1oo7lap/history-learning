\set ON_ERROR_STOP on
BEGIN TRANSACTION READ ONLY;
DO $$
DECLARE valid_q int; valid_a int; correct_a int; incomplete int; attempts int;
BEGIN
 SELECT COUNT(*) INTO valid_q FROM questions WHERE "quizId"='s16_quiz';
 SELECT COUNT(*) INTO valid_a FROM answers WHERE "questionId" IN (SELECT id FROM questions WHERE "quizId"='s16_quiz');
 SELECT COUNT(*) INTO correct_a FROM answers WHERE "isCorrect" AND "questionId" IN (SELECT id FROM questions WHERE "quizId"='s16_quiz');
 SELECT COUNT(*) INTO incomplete FROM questions WHERE "quizId"='s25_quiz_missing';
 SELECT COUNT(*) INTO attempts FROM quiz_attempts;
 IF valid_q<>2 OR valid_a<>4 OR correct_a<>2 OR incomplete<>0 OR attempts<>3 THEN
   RAISE EXCEPTION 'Stage25A fixture mismatch: questions %, answers %, correct %, incomplete %, attempts %',valid_q,valid_a,correct_a,incomplete,attempts;
 END IF;
 RAISE NOTICE 'PASS: valid legacy quiz has 2 questions, 4 answers, 2 correct answers';
 RAISE NOTICE 'PASS: incomplete legacy quiz has no questions; 3 existing attempts retained';
END $$;
SELECT q.id AS quiz_id, COUNT(DISTINCT x.id) AS question_count, COUNT(a.id) AS answer_count
FROM quizzes q LEFT JOIN questions x ON x."quizId"=q.id
LEFT JOIN answers a ON a."questionId"=x.id
WHERE q.id IN ('s16_quiz','s25_quiz_missing') GROUP BY q.id ORDER BY q.id;
COMMIT;
