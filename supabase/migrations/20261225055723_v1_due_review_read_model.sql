-- Local review candidate. Run with migrations 001/002 and compatible server only.
-- Service-only, read-only polymorphic join. Never call from public clients.
BEGIN;
CREATE FUNCTION public.get_due_review_cards(
  p_user_id uuid,
  p_content_type public.content_type DEFAULT NULL,
  p_jlpt_level public.jlpt_level DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_after_due timestamptz DEFAULT NULL,
  p_after_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE output jsonb;
BEGIN
  IF p_user_id IS NULL OR p_limit IS NULL OR p_limit < 1 OR p_limit > 100
    OR (p_after_due IS NULL) <> (p_after_id IS NULL)
    OR (p_content_type IS NOT NULL AND p_content_type NOT IN ('vocabulary','kanji','grammar','sentence')) THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='MF_VALIDATION_FAILED';
  END IF;
  WITH user_due AS MATERIALIZED (
    SELECT p.id, p.content_type, p.content_id, p.status, p.repetitions,
           p.mastery_score, p.next_review, p.revision
    FROM public.user_learning_progress p
    WHERE p.user_id=p_user_id AND p.next_review <= now()
      AND (p_content_type IS NULL OR p.content_type=p_content_type)
  ), active_due AS MATERIALIZED (
    SELECT d.*, v.jlpt_level, jsonb_build_object('front',v.word,'reading',v.reading,'meaning',v.meaning,'exampleSentence',v.example_sentence) AS card
      FROM user_due d JOIN public.vocab_master v ON d.content_type='vocabulary' AND v.id=d.content_id AND v.is_active
    UNION ALL
    SELECT d.*, k.jlpt_level, jsonb_build_object('front',k.character,'onyomi',k.onyomi,'kunyomi',k.kunyomi,'meaning',k.meaning,'strokeCount',k.stroke_count)
      FROM user_due d JOIN public.kanji_master k ON d.content_type='kanji' AND k.id=d.content_id AND k.is_active
    UNION ALL
    SELECT d.*, g.jlpt_level, jsonb_build_object('front',g.pattern,'meaning',g.meaning,'explanation',g.explanation,'examples',g.examples)
      FROM user_due d JOIN public.grammar_master g ON d.content_type='grammar' AND g.id=d.content_id AND g.is_active
    UNION ALL
    SELECT d.*, s.jlpt_level, jsonb_build_object('front',s.sentence,'reading',s.reading,'meaning',s.translation,'explanation',s.explanation)
      FROM user_due d JOIN public.sentences_master s ON d.content_type='sentence' AND s.id=d.content_id AND s.is_active
  ), filtered AS MATERIALIZED (
    SELECT * FROM active_due a WHERE p_jlpt_level IS NULL OR a.jlpt_level=p_jlpt_level
  ), candidates AS MATERIALIZED (
    SELECT * FROM filtered f
     WHERE p_after_due IS NULL OR (f.next_review,f.id)>(p_after_due,p_after_id)
     ORDER BY f.next_review,f.id LIMIT p_limit+1
  ), page AS (
    SELECT * FROM candidates ORDER BY next_review,id LIMIT p_limit
  )
  SELECT jsonb_build_object(
    'items',coalesce((SELECT jsonb_agg(jsonb_build_object(
     'progressId',p.id,'contentId',p.content_id,'contentType',p.content_type,'jlptLevel',p.jlpt_level,
     'card',p.card,'progress',jsonb_build_object('status',p.status,'repetitions',p.repetitions,
       'masteryScore',p.mastery_score,'nextReview',p.next_review,'revision',p.revision))
     ORDER BY p.next_review,p.id) FROM page p),'[]'::jsonb),
    'dueCount',(SELECT count(*) FROM filtered),
    'next',CASE WHEN (SELECT count(*) FROM candidates)>p_limit THEN
      (SELECT jsonb_build_object('dueAt',p.next_review,'id',p.id) FROM page p ORDER BY p.next_review DESC,p.id DESC LIMIT 1)
    ELSE NULL END
  ) INTO output;
  RETURN output;
END;
$$;
REVOKE ALL ON FUNCTION public.get_due_review_cards(uuid,public.content_type,public.jlpt_level,integer,timestamptz,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_due_review_cards(uuid,public.content_type,public.jlpt_level,integer,timestamptz,uuid) TO service_role;
COMMIT;
