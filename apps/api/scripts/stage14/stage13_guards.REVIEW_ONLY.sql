-- STAGE 13: append AFTER Stage 12 SQL, in an isolated test database only.
-- REVIEW ONLY. Not executed. PostgreSQL PL/pgSQL.
-- A published revision/release is immutable; RETIRED is the only allowed
-- status transition for a published campaign release.
CREATE OR REPLACE FUNCTION stage13_guard_published_parent() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status"::text = 'PUBLISHED' OR (TG_TABLE_NAME = 'campaign_releases' AND OLD."status"::text = 'RETIRED') THEN
      RAISE EXCEPTION 'Cannot delete published/retired %', TG_TABLE_NAME;
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."status"::text IN ('PUBLISHED', 'RETIRED') THEN
    IF TG_TABLE_NAME = 'campaign_releases'
       AND OLD."status"::text = 'PUBLISHED'
       AND NEW."status"::text = 'RETIRED'
       AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
      RETURN NEW;
    END IF;
    IF to_jsonb(NEW) IS DISTINCT FROM to_jsonb(OLD) THEN
      RAISE EXCEPTION 'Cannot modify published/retired %', TG_TABLE_NAME;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER stage13_lesson_revision_parent_guard
BEFORE UPDATE OR DELETE ON "lesson_revisions"
FOR EACH ROW EXECUTE FUNCTION stage13_guard_published_parent();
CREATE TRIGGER stage13_quiz_revision_parent_guard
BEFORE UPDATE OR DELETE ON "quiz_revisions"
FOR EACH ROW EXECUTE FUNCTION stage13_guard_published_parent();
CREATE TRIGGER stage13_release_parent_guard
BEFORE UPDATE OR DELETE ON "campaign_releases"
FOR EACH ROW EXECUTE FUNCTION stage13_guard_published_parent();

-- Child rows of a published revision/release cannot be inserted/edited/deleted.
-- Parent is locked FOR UPDATE to serialize publication with child edits.
CREATE OR REPLACE FUNCTION stage13_guard_published_child() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  row_data jsonb;
  parent_id text;
  parent_status text;
  parent_table text;
  side text;
BEGIN
  -- Check BOTH old and new parent when reparenting; never dereference
  -- NEW in DELETE or OLD in INSERT triggers.
  FOR side IN SELECT unnest(CASE TG_OP
    WHEN 'INSERT' THEN ARRAY['new']
    WHEN 'DELETE' THEN ARRAY['old']
    ELSE ARRAY['old','new'] END)
  LOOP
    IF side = 'old' THEN row_data := to_jsonb(OLD);
    ELSE row_data := to_jsonb(NEW); END IF;
    IF TG_TABLE_NAME IN ('lesson_revision_media','lesson_revision_topics','lesson_revision_periods',
                          'lesson_revision_characters','lesson_revision_events','lesson_revision_chunks') THEN
      parent_table := 'lesson_revisions';
      parent_id := row_data->>'lessonRevisionId';
    ELSIF TG_TABLE_NAME = 'revision_questions' THEN
      parent_table := 'quiz_revisions';
      parent_id := row_data->>'quizRevisionId';
    ELSIF TG_TABLE_NAME = 'revision_answers' THEN
      parent_table := 'quiz_revisions';
      SELECT "quizRevisionId" INTO parent_id FROM "revision_questions"
        WHERE id = row_data->>'revisionQuestionId';
    ELSIF TG_TABLE_NAME IN ('campaign_nodes','reward_policies','node_prerequisites') THEN
      parent_table := 'campaign_releases';
      parent_id := row_data->>'releaseId';
    ELSIF TG_TABLE_NAME = 'node_activities' THEN
      parent_table := 'campaign_releases';
      SELECT "releaseId" INTO parent_id FROM "campaign_nodes"
        WHERE id = row_data->>'nodeId';
    ELSE
      RAISE EXCEPTION 'Unsupported guarded table %', TG_TABLE_NAME;
    END IF;
    IF parent_id IS NULL THEN
      RAISE EXCEPTION 'Cannot resolve parent for %', TG_TABLE_NAME;
    END IF;
    IF parent_table = 'lesson_revisions' THEN
      SELECT "status"::text INTO parent_status FROM "lesson_revisions" WHERE id=parent_id FOR UPDATE;
    ELSIF parent_table = 'quiz_revisions' THEN
      SELECT "status"::text INTO parent_status FROM "quiz_revisions" WHERE id=parent_id FOR UPDATE;
    ELSE
      SELECT "status"::text INTO parent_status FROM "campaign_releases" WHERE id=parent_id FOR UPDATE;
    END IF;
    IF parent_status IS NULL THEN RAISE EXCEPTION 'Missing parent %', parent_id; END IF;
    IF parent_status IN ('PUBLISHED','RETIRED') THEN
      RAISE EXCEPTION 'Cannot change % of published/retired %', TG_TABLE_NAME, parent_table;
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'lesson_revision_media','lesson_revision_topics','lesson_revision_periods',
    'lesson_revision_characters','lesson_revision_events','lesson_revision_chunks',
    'revision_questions','revision_answers','campaign_nodes',
    'node_prerequisites','node_activities','reward_policies'
  ] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION stage13_guard_published_child()', 'stage13_' || t || '_guard', t);
  END LOOP;
END $$;

-- Validate evidence and exact activity revision before completion.
CREATE OR REPLACE FUNCTION stage13_validate_activity_completion() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  activity_type text;
  expected_lesson text;
  expected_quiz text;
  actual_lesson text;
  actual_quiz text;
  attempt_passed boolean;
  attempt_submitted timestamp;
BEGIN
  IF NEW."status"::text <> 'COMPLETED' THEN RETURN NEW; END IF;
  SELECT "type"::text, "lessonRevisionId", "quizRevisionId"
    INTO activity_type, expected_lesson, expected_quiz
    FROM "node_activities" WHERE id=NEW."activityId" AND "nodeId"=NEW."nodeId";
  IF NOT FOUND THEN RAISE EXCEPTION 'Activity does not match node'; END IF;
  IF activity_type = 'LESSON' THEN
    IF NEW."lessonCompletionId" IS NULL OR NEW."quizAttemptId" IS NOT NULL THEN
      RAISE EXCEPTION 'Lesson completion requires lesson evidence only';
    END IF;
    SELECT "lessonRevisionId" INTO actual_lesson FROM "lesson_revision_completions"
      WHERE id=NEW."lessonCompletionId" AND "userId"=NEW."userId";
    IF actual_lesson IS DISTINCT FROM expected_lesson THEN
      RAISE EXCEPTION 'Lesson evidence revision mismatch';
    END IF;
  ELSIF activity_type = 'QUIZ' THEN
    IF NEW."quizAttemptId" IS NULL OR NEW."lessonCompletionId" IS NOT NULL THEN
      RAISE EXCEPTION 'Quiz completion requires quiz evidence only';
    END IF;
    SELECT "quizRevisionId", "passed", "submittedAt"
      INTO actual_quiz, attempt_passed, attempt_submitted
      FROM "quiz_attempts" WHERE id=NEW."quizAttemptId" AND "userId"=NEW."userId";
    IF actual_quiz IS DISTINCT FROM expected_quiz
       OR attempt_passed IS DISTINCT FROM TRUE OR attempt_submitted IS NULL THEN
      RAISE EXCEPTION 'Quiz attempt is not a submitted pass for required revision';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported activity completion type %', activity_type;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stage13_activity_completion_guard
BEFORE INSERT OR UPDATE ON "node_activity_progress"
FOR EACH ROW EXECUTE FUNCTION stage13_validate_activity_completion();

-- Prevent a referenced successful attempt from later being invalidated.
CREATE OR REPLACE FUNCTION stage13_guard_completed_attempt() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "node_activity_progress" p
             WHERE p."quizAttemptId"=OLD.id AND p."status"='COMPLETED') THEN
    IF TG_OP='DELETE' THEN
      RAISE EXCEPTION 'Cannot delete attempt used as completed evidence';
    END IF;
    IF NEW."quizRevisionId" IS DISTINCT FROM OLD."quizRevisionId"
       OR NEW."userId" IS DISTINCT FROM OLD."userId"
       OR NEW."passed" IS DISTINCT FROM OLD."passed"
       OR NEW."submittedAt" IS DISTINCT FROM OLD."submittedAt" THEN
      RAISE EXCEPTION 'Cannot invalidate attempt used as completed evidence';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stage13_completed_attempt_guard
BEFORE UPDATE OR DELETE ON "quiz_attempts"
FOR EACH ROW EXECUTE FUNCTION stage13_guard_completed_attempt();
