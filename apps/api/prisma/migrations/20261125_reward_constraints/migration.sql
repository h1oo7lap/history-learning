BEGIN;

-- 1. Only one campaign reward policy per release.

CREATE UNIQUE INDEX "reward_policies_campaign_release_key"
ON "reward_policies" ("releaseId")
WHERE "scope" = 'CAMPAIGN';


-- 2. Only one node reward per user and stable node identity.

CREATE UNIQUE INDEX "reward_grants_node_once_key"
ON "reward_grants" (
    "userId",
    "campaignId",
    "nodeIdentityId"
)
WHERE "scope" = 'NODE';


-- 3. Only one campaign reward per user.

CREATE UNIQUE INDEX "reward_grants_campaign_once_key"
ON "reward_grants" (
    "userId",
    "campaignId"
)
WHERE "scope" = 'CAMPAIGN';


-- 4. Validate reward policy scope.

ALTER TABLE "reward_policies"
ADD CONSTRAINT "reward_policies_scope_node_check"
CHECK (
    ("scope" = 'NODE' AND "nodeId" IS NOT NULL)
    OR
    ("scope" = 'CAMPAIGN' AND "nodeId" IS NULL)
);


-- 5. Validate reward grant scope.

ALTER TABLE "reward_grants"
ADD CONSTRAINT "reward_grants_scope_identity_check"
CHECK (
    ("scope" = 'NODE' AND "nodeIdentityId" IS NOT NULL)
    OR
    ("scope" = 'CAMPAIGN' AND "nodeIdentityId" IS NULL)
);


-- 6. Prevent negative reward EXP.

ALTER TABLE "reward_policies"
ADD CONSTRAINT "reward_policies_exp_nonnegative_check"
CHECK ("expAmount" >= 0);

ALTER TABLE "reward_grants"
ADD CONSTRAINT "reward_grants_exp_nonnegative_check"
CHECK ("grantedExp" >= 0);

COMMIT;