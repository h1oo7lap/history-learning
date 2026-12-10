BEGIN;
CREATE FUNCTION hl_guard_revision_root() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status::text <> 'DRAFT' THEN
    RAISE EXCEPTION 'HL_REVISION_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE FUNCTION hl_require_draft_revision(parent_table text, revision_id text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE s text;
BEGIN
  IF parent_table NOT IN ('lesson_revisions','quiz_revisions') THEN RAISE EXCEPTION 'Invalid revision table'; END IF;
  EXECUTE format('SELECT status::text FROM public.%I WHERE id = $1 FOR SHARE', parent_table) INTO s USING revision_id;
  IF s IS DISTINCT FROM 'DRAFT' THEN RAISE EXCEPTION 'HL_REVISION_IMMUTABLE' USING ERRCODE = '23514'; END IF;
END;
$$;
CREATE FUNCTION hl_guard_revision_child() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM hl_require_draft_revision(TG_ARGV[0], to_jsonb(OLD)->>TG_ARGV[1]); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM hl_require_draft_revision(TG_ARGV[0], to_jsonb(NEW)->>TG_ARGV[1]); END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE FUNCTION hl_require_draft_question(question_id text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  SELECT "quizRevisionId" INTO r FROM public.revision_questions WHERE id = question_id FOR SHARE;
  PERFORM hl_require_draft_revision('quiz_revisions', r);
END;
$$;
CREATE FUNCTION hl_guard_revision_answer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM hl_require_draft_question(OLD."revisionQuestionId"); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM hl_require_draft_question(NEW."revisionQuestionId"); END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER hl_revision_root_guard BEFORE UPDATE OR DELETE ON lesson_revisions FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_root();
CREATE TRIGGER hl_revision_root_guard BEFORE UPDATE OR DELETE ON quiz_revisions FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_root();
CREATE TRIGGER hl_revision_child_guard BEFORE INSERT OR UPDATE OR DELETE ON lesson_revision_media FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_child('lesson_revisions','lessonRevisionId');
CREATE TRIGGER hl_revision_child_guard BEFORE INSERT OR UPDATE OR DELETE ON lesson_revision_topics FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_child('lesson_revisions','lessonRevisionId');
CREATE TRIGGER hl_revision_child_guard BEFORE INSERT OR UPDATE OR DELETE ON lesson_revision_periods FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_child('lesson_revisions','lessonRevisionId');
CREATE TRIGGER hl_revision_child_guard BEFORE INSERT OR UPDATE OR DELETE ON lesson_revision_characters FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_child('lesson_revisions','lessonRevisionId');
CREATE TRIGGER hl_revision_child_guard BEFORE INSERT OR UPDATE OR DELETE ON lesson_revision_events FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_child('lesson_revisions','lessonRevisionId');
CREATE TRIGGER hl_revision_child_guard BEFORE INSERT OR UPDATE OR DELETE ON revision_questions FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_child('quiz_revisions','quizRevisionId');
CREATE TRIGGER hl_revision_answer_guard BEFORE INSERT OR UPDATE OR DELETE ON revision_answers FOR EACH ROW EXECUTE FUNCTION hl_guard_revision_answer();
COMMIT;
