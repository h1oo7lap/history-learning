-- Stage 24C: READ-ONLY backfill eligibility assessment on DISPOSABLE fixture database.
-- No writes, no migration-history dependency, no automatic legacy attempt remapping.
BEGIN TRANSACTION READ ONLY;
SELECT 'lessons' AS entity, COUNT(*) AS exact_rows FROM public.lessons
UNION ALL SELECT 'quizzes', COUNT(*) FROM public.quizzes
UNION ALL SELECT 'questions', COUNT(*) FROM public.questions
UNION ALL SELECT 'answers', COUNT(*) FROM public.answers
UNION ALL SELECT 'quiz_attempts', COUNT(*) FROM public.quiz_attempts
UNION ALL SELECT 'quiz_attempt_answers', COUNT(*) FROM public.quiz_attempt_answers
UNION ALL SELECT 'lesson_progress', COUNT(*) FROM public.lesson_progress
UNION ALL SELECT 'lesson_revisions', COUNT(*) FROM public.lesson_revisions
UNION ALL SELECT 'quiz_revisions', COUNT(*) FROM public.quiz_revisions;
SELECT 'lessons_without_current_revision' AS check_name, COUNT(*) AS affected FROM public.lessons WHERE "currentRevisionId" IS NULL
UNION ALL SELECT 'quizzes_without_current_revision', COUNT(*) FROM public.quizzes WHERE "currentRevisionId" IS NULL
UNION ALL SELECT 'attempts_without_revision', COUNT(*) FROM public.quiz_attempts WHERE "quizRevisionId" IS NULL
UNION ALL SELECT 'attempts_with_legacy_answer_rows', COUNT(DISTINCT a.id) FROM public.quiz_attempts a JOIN public.quiz_attempt_answers aa ON aa."attemptId" = a.id
UNION ALL SELECT 'questions_without_answers', COUNT(*) FROM public.questions q WHERE NOT EXISTS (SELECT 1 FROM public.answers a WHERE a."questionId" = q.id)
UNION ALL SELECT 'questions_without_correct_answer', COUNT(*) FROM public.questions q WHERE NOT EXISTS (SELECT 1 FROM public.answers a WHERE a."questionId" = q.id AND a."isCorrect" IS TRUE)
UNION ALL SELECT 'quizzes_without_questions', COUNT(*) FROM public.quizzes q WHERE NOT EXISTS (SELECT 1 FROM public.questions x WHERE x."quizId" = q.id);
SELECT 'lesson_revision_counts' AS section, l.id AS entity_id, COUNT(r.id) AS revision_count,
       l."currentRevisionId" AS current_revision_id
FROM public.lessons l LEFT JOIN public.lesson_revisions r ON r."lessonId"=l.id
GROUP BY l.id,l."currentRevisionId" ORDER BY l.id LIMIT 100;
SELECT 'quiz_revision_counts' AS section, q.id AS entity_id, COUNT(r.id) AS revision_count,
       q."currentRevisionId" AS current_revision_id
FROM public.quizzes q LEFT JOIN public.quiz_revisions r ON r."quizId"=q.id
GROUP BY q.id,q."currentRevisionId" ORDER BY q.id LIMIT 100;
COMMIT;
