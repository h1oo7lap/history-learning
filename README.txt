A212C-P02 — TEST only
Extract into repository root. From apps/api run pnpm exec tsx prisma/seed/primary-p01-import.ts --apply-test
DATABASE_URL must target history_learning_backfill_test. Existing slugs cause abort; no overwrite. Draft parent creation is transactional; revision creation uses existing services in separate transactions. If revision creation fails, do not rerun blindly. KB is offline draft, not indexed. No publish, no MAIN, no taxonomy changes. Not runtime tested.
