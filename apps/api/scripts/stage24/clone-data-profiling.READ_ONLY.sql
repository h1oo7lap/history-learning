-- STAGE 24B: READ ONLY, RESTORED CLONE ONLY.
-- Preconditions: lessons, quizzes, questions, answers, quiz_attempts,
-- quiz_attempt_answers, lesson_progress and _prisma_migrations exist.
-- DO NOT RUN against a live database. No backfill is performed.
BEGIN READ ONLY;
SELECT migration_name, checksum, finished_at, rolled_back_at, logs IS NOT NULL AS has_logs
FROM public._prisma_migrations ORDER BY started_at;
SELECT 'lessons' AS entity, count(*) AS total FROM public.lessons
UNION ALL SELECT 'quizzes',count(*) FROM public.quizzes
UNION ALL SELECT 'questions',count(*) FROM public.questions
UNION ALL SELECT 'answers',count(*) FROM public.answers
UNION ALL SELECT 'quiz_attempts',count(*) FROM public.quiz_attempts
UNION ALL SELECT 'quiz_attempt_answers',count(*) FROM public.quiz_attempt_answers
UNION ALL SELECT 'lesson_progress',count(*) FROM public.lesson_progress;
SELECT count(*) AS quizzes_without_lesson FROM public.quizzes q
LEFT JOIN public.lessons l ON l.id=q."lessonId" WHERE l.id IS NULL;
SELECT count(*) AS questions_without_answers FROM public.questions q
LEFT JOIN public.answers a ON a."questionId"=q.id WHERE a.id IS NULL;
SELECT count(*) AS questions_without_correct_answers FROM public.questions q
WHERE NOT EXISTS (SELECT 1 FROM public.answers a WHERE a."questionId"=q.id AND a."isCorrect"=true);
SELECT count(*) AS attempts_with_legacy_answers FROM public.quiz_attempts a
WHERE EXISTS (SELECT 1 FROM public.quiz_attempt_answers aa WHERE aa."attemptId"=a.id);
COMMIT;
