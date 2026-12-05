-- Stage 26C review-only PostgreSQL query design. DO NOT RUN against production without approval.
-- Intended for a separately authorized READ ONLY transaction after verifying migrations.
-- Legacy readiness: counts, missing questions/answers, revision coverage, attempt NULL revision.
BEGIN TRANSACTION READ ONLY;
SELECT
 (SELECT count(*) FROM lessons) AS lessons,
 (SELECT count(*) FROM lesson_revisions) AS lesson_revisions,
 (SELECT count(*) FROM quizzes) AS quizzes,
 (SELECT count(*) FROM quiz_revisions) AS quiz_revisions,
 (SELECT count(*) FROM quiz_attempts) AS attempts,
 (SELECT count(*) FROM quiz_attempts WHERE "quizRevisionId" IS NULL) AS legacy_attempts;
SELECT q.id AS "quizId",
       count(DISTINCT qu.id) AS question_count,
       count(a.id) AS answer_count,
       count(a.id) FILTER (WHERE a."isCorrect" IS TRUE) AS correct_answer_count
FROM quizzes q
LEFT JOIN questions qu ON qu."quizId" = q.id
LEFT JOIN answers a ON a."questionId" = qu.id
GROUP BY q.id
ORDER BY q.id;
SELECT l.id AS "lessonId", l."currentRevisionId", count(r.id) AS revision_count
FROM lessons l LEFT JOIN lesson_revisions r ON r."lessonId"=l.id
GROUP BY l.id, l."currentRevisionId" ORDER BY l.id;
ROLLBACK;
