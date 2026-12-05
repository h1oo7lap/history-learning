-- STAGE 24A: READ ONLY. Run only on an explicitly approved restored CLONE.
-- Use psql -X -v ON_ERROR_STOP=1 -f ... in a read-only account.
-- BEGIN READ ONLY ensures no accidental DML/DDL in this transaction.
BEGIN READ ONLY;
SELECT current_database() AS db_name, current_user AS db_user,
       inet_server_addr() AS server_ip, inet_server_port() AS server_port,
       current_setting('server_version') AS postgres_version;
SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','pg_trgm','unaccent') ORDER BY extname;
SELECT to_regclass('public._prisma_migrations') AS migration_table,
       to_regclass('public.lessons') AS lessons_table,
       to_regclass('public.quizzes') AS quizzes_table,
       to_regclass('public.quiz_attempts') AS attempts_table,
       to_regclass('public.lesson_revisions') AS lesson_revision_table,
       to_regclass('public.quiz_revisions') AS quiz_revision_table;
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema='public' AND table_name IN ('lessons','quizzes','quiz_attempts','lesson_revisions','quiz_revisions')
  AND column_name IN ('id','lessonId','quizId','currentRevisionId','quizRevisionId','contentJson','contentHash','version','status')
ORDER BY table_name,column_name;
SELECT relname AS table_name, n_live_tup AS estimated_rows
FROM pg_stat_user_tables WHERE schemaname='public' AND relname IN
('lessons','quizzes','questions','answers','quiz_attempts','quiz_attempt_answers','lesson_progress','lesson_revisions','quiz_revisions','campaigns','reward_grants')
ORDER BY relname;
SELECT c.relname AS table_name, pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname IN
('lessons','quizzes','questions','answers','quiz_attempts','quiz_attempt_answers','lesson_progress')
ORDER BY c.relname;
COMMIT;
-- Note: migration history and exact row counts require gated queries below
-- after confirming table existence and column names from the above output.
