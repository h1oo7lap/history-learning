-- Disposable DB only. Stage 17 fixture must have been committed first.
INSERT INTO "history_cards" ("id","name","slug","type","updatedAt")
VALUES ('s19_card','Stage19 card','s19-card','ARTIFACT',now());
UPDATE "reward_policies" SET "cardId"='s19_card' WHERE "id"='s16_policy_n1';
UPDATE "campaign_enrollments" SET "status"='COMPLETED',"completedAt"=now() WHERE "id"='s16_enrollment';
UPDATE "node_progress" SET "status"='COMPLETED',"completedAt"=now() WHERE "id"='s16_np';
