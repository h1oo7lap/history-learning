BEGIN;
-- Lock the parent release until the activity write commits.
CREATE FUNCTION hl_require_draft_release(release_id text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE s text;
BEGIN
  SELECT status::text INTO s FROM campaign_releases WHERE id = release_id FOR SHARE;
  IF s IS DISTINCT FROM 'DRAFT' THEN
    RAISE EXCEPTION 'HL_RELEASE_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
END;
$$;
CREATE FUNCTION hl_require_draft_node(node_id text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  SELECT "releaseId" INTO r FROM campaign_nodes WHERE id = node_id FOR SHARE;
  PERFORM hl_require_draft_release(r);
END;
$$;
CREATE FUNCTION hl_guard_activity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM hl_require_draft_node(OLD."nodeId"); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM hl_require_draft_node(NEW."nodeId"); END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER hl_activity_immutable BEFORE INSERT OR UPDATE OR DELETE ON node_activities
FOR EACH ROW EXECUTE FUNCTION hl_guard_activity();
-- Prevent moving a node to a draft release to bypass the activity guard.
CREATE FUNCTION hl_guard_node_move() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."releaseId" IS DISTINCT FROM NEW."releaseId" OR OLD.id IS DISTINCT FROM NEW.id THEN
    PERFORM hl_require_draft_release(OLD."releaseId");
    PERFORM hl_require_draft_release(NEW."releaseId");
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER hl_node_move_guard BEFORE UPDATE ON campaign_nodes
FOR EACH ROW EXECUTE FUNCTION hl_guard_node_move();
CREATE FUNCTION hl_guard_release_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.status = 'PUBLISHED' AND NEW.status NOT IN ('PUBLISHED','RETIRED'))
     OR (OLD.status = 'RETIRED' AND NEW.status <> 'RETIRED') THEN
    RAISE EXCEPTION 'HL_RELEASE_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER hl_release_status_guard BEFORE UPDATE ON campaign_releases
FOR EACH ROW EXECUTE FUNCTION hl_guard_release_status();
COMMIT;
