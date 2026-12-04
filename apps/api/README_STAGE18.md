# Stage 18 — CampaignRewardService (source patch)

Copy `src/gamification/campaign-reward.service.ts` and `src/gamification/gamification.module.ts` into `api/src/gamification/`.

No database changes or migrations are performed. This service assumes the Stage 12 migration and its partial unique indexes have been applied to the target database; do not call it against the existing live database yet.

This is an implementation draft, not a verified build. After the target schema is migrated in an isolated environment and Prisma Client regenerated, run `pnpm exec tsc --noEmit -p tsconfig.json` and transaction integration tests.

Behavior: checks completion, locks user row to serialize claims, looks for a prior grant across releases, creates a grant and EXP transaction, updates totalExp, creates card inventory record (if absent), updates grant metadata—all in one Prisma interactive transaction. A card already owned is not duplicated and `cardGranted` remains false. `alreadyClaimed` is returned for repeated requests.

Before production: validate authorization (userId from authenticated context), test failure rollback and concurrent requests, verify DB triggers allow updating grant metadata, add a controller and decide how to handle missing RewardPolicy. The service is not yet exposed through HTTP.
