BEGIN;

DO $$
DECLARE
    p_node reward_policies%ROWTYPE;
    p_campaign reward_policies%ROWTYPE;
    g_node reward_grants%ROWTYPE;
    g_campaign reward_grants%ROWTYPE;
    actual_constraint text;
BEGIN
    -- Safety guard
    IF current_database() <> 'history_learning_test' THEN
        RAISE EXCEPTION 'BLOCKED: unsafe database';
    END IF;

    -- Reuse existing integration test fixtures.
    SELECT * INTO STRICT p_node
    FROM reward_policies
    WHERE scope = 'NODE'
    AND id LIKE 's29d_%'
    LIMIT 1;

    SELECT * INTO STRICT p_campaign
    FROM reward_policies
    WHERE scope = 'CAMPAIGN'
    AND id LIKE 's29d_%'
    LIMIT 1;

    SELECT * INTO STRICT g_node
    FROM reward_grants
    WHERE scope = 'NODE'
    AND "userId" LIKE 's29d_%'
    LIMIT 1;

    SELECT * INTO STRICT g_campaign
    FROM reward_grants
    WHERE scope = 'CAMPAIGN'
    AND "userId" LIKE 's29d_%'
    LIMIT 1;

    -- DB01: Duplicate campaign policy
    BEGIN
        INSERT INTO reward_policies
        SELECT (jsonb_populate_record(
            p_campaign,
            jsonb_build_object('id', 'constraint_test_policy')
        )).*;

        RAISE EXCEPTION 'DB01 FAIL: duplicate accepted';
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_policies_campaign_release_key' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB01 PASS';
    END;

    -- DB02: Duplicate node grant
    BEGIN
        INSERT INTO reward_grants
        SELECT (jsonb_populate_record(
            g_node,
            jsonb_build_object(
                'id', 'constraint_test_node_grant',
                'expTransactionId', NULL
            )
        )).*;

        RAISE EXCEPTION 'DB02 FAIL: duplicate accepted';
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_grants_node_once_key' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB02 PASS';
    END;

    -- DB03: Duplicate campaign grant
    BEGIN
        INSERT INTO reward_grants
        SELECT (jsonb_populate_record(
            g_campaign,
            jsonb_build_object(
                'id', 'constraint_test_campaign_grant',
                'expTransactionId', NULL
            )
        )).*;

        RAISE EXCEPTION 'DB03 FAIL: duplicate accepted';
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_grants_campaign_once_key' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB03 PASS';
    END;

    -- DB04: NODE policy without nodeId
    BEGIN
        UPDATE reward_policies
        SET "nodeId" = NULL
        WHERE id = p_node.id;

        RAISE EXCEPTION 'DB04 FAIL: invalid scope accepted';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_policies_scope_node_check' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB04 PASS';
    END;

    -- DB05: NODE grant without nodeIdentityId
    BEGIN
        UPDATE reward_grants
        SET "nodeIdentityId" = NULL
        WHERE id = g_node.id;

        RAISE EXCEPTION 'DB05 FAIL: invalid scope accepted';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_grants_scope_identity_check' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB05 PASS';
    END;

    -- DB06: Negative policy EXP
    BEGIN
        UPDATE reward_policies
        SET "expAmount" = -1
        WHERE id = p_node.id;

        RAISE EXCEPTION 'DB06 FAIL: negative EXP accepted';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_policies_exp_nonnegative_check' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB06 PASS';
    END;

    -- DB07: Negative granted EXP
    BEGIN
        UPDATE reward_grants
        SET "grantedExp" = -1
        WHERE id = g_node.id;

        RAISE EXCEPTION 'DB07 FAIL: negative EXP accepted';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            actual_constraint = CONSTRAINT_NAME;

        IF actual_constraint <>
            'reward_grants_exp_nonnegative_check' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'DB07 PASS';
    END;

    RAISE NOTICE 'ALL 7 REWARD CONSTRAINT TESTS PASSED';
END;
$$;

ROLLBACK;