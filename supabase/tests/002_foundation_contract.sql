-- Read-only post-migration contract checks for MindForge foundation v1.
-- Run after migrations 001 and 002 with a database owner/admin connection.

BEGIN;

DO $$
DECLARE
  v_name text;
  v_required_tables text[] := ARRAY[
    'profiles', 'user_preferences',
    'vocab_master', 'kanji_master', 'grammar_master', 'sentences_master',
    'user_learning_progress', 'review_history', 'learning_sessions',
    'jlpt_levels', 'jlpt_topics',
    'xp_transactions', 'streaks', 'achievements', 'user_achievements',
    'ai_conversations', 'ai_messages', 'ai_usage',
    'plans', 'subscriptions', 'payments', 'entitlements',
    'policy_consents', 'feedback', 'deletion_requests',
    'policy_versions', 'payment_events', 'api_idempotency_keys'
  ];
BEGIN
  FOREACH v_name IN ARRAY v_required_tables LOOP
    IF to_regclass('public.' || v_name) IS NULL THEN
      RAISE EXCEPTION 'Missing required table: public.%', v_name;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_class AS c
      JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = v_name
        AND c.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'RLS is not enabled on public.%', v_name;
    END IF;
  END LOOP;

  IF to_regclass('public.user_progress') IS NOT NULL THEN
    RAISE EXCEPTION 'Legacy public.user_progress still exists after v1 cutover';
  END IF;
END;
$$;

DO $$
DECLARE
  v_role text;
  v_table text;
  v_privilege text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND cmd = 'ALL'
  ) THEN
    RAISE EXCEPTION 'A broad FOR ALL policy remains in public schema';
  END IF;

  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH v_table IN ARRAY ARRAY[
      'user_learning_progress', 'review_history', 'learning_sessions',
      'xp_transactions', 'streaks', 'user_achievements',
      'ai_usage', 'subscriptions', 'payments', 'entitlements',
      'policy_consents', 'feedback', 'deletion_requests',
      'payment_events', 'api_idempotency_keys'
    ] LOOP
      FOREACH v_privilege IN ARRAY ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] LOOP
        IF has_table_privilege(v_role, 'public.' || v_table, v_privilege) THEN
          RAISE EXCEPTION '% unexpectedly has % on public.%', v_role, v_privilege, v_table;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
END;
$$;

DO $$
BEGIN
  IF has_function_privilege(
    'authenticated',
    'public.submit_learning_review(uuid,uuid,content_type,review_result,uuid,integer,uuid)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'authenticated can execute submit_learning_review';
  END IF;

  IF has_function_privilege(
    'authenticated',
    'public.recompute_premium_entitlement(uuid)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'authenticated can execute recompute_premium_entitlement';
  END IF;

  IF NOT has_function_privilege(
    'service_role',
    'public.submit_learning_review(uuid,uuid,content_type,review_result,uuid,integer,uuid)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'service_role cannot execute submit_learning_review';
  END IF;

  IF has_column_privilege(
    'authenticated', 'public.subscriptions',
    'provider_purchase_token_encrypted', 'SELECT'
  ) OR has_column_privilege(
    'authenticated', 'public.subscriptions',
    'provider_purchase_token_hash', 'SELECT'
  ) OR has_column_privilege(
    'authenticated', 'public.feedback', 'internal_notes', 'SELECT'
  ) OR has_column_privilege(
    'authenticated', 'public.deletion_requests', 'internal_notes', 'SELECT'
  ) THEN
    RAISE EXCEPTION 'authenticated can read a restricted column';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'submit_learning_review', 'complete_learning_session',
        'increment_ai_usage', 'reserve_ai_usage',
        'has_current_policy_consents', 'accept_current_policies',
        'recompute_premium_entitlement', 'get_weekly_leaderboard'
      )
      AND p.prosecdef
  ) THEN
    RAISE EXCEPTION 'A service-only domain function is unexpectedly SECURITY DEFINER';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'handle_new_user'
      AND p.prosecdef
      AND array_to_string(p.proconfig, ',') LIKE 'search_path=%'
  ) THEN
    RAISE EXCEPTION 'handle_new_user is missing SECURITY DEFINER + pinned search_path';
  END IF;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.policy_versions
    WHERE is_active AND version LIKE '%draft%'
  ) THEN
    RAISE EXCEPTION 'A draft policy version is active';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'avatars' AND NOT public AND file_size_limit = 5242880
  ) THEN
    RAISE EXCEPTION 'Private avatars bucket is missing or misconfigured';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'learning-audio' AND public AND file_size_limit = 20971520
  ) THEN
    RAISE EXCEPTION 'Public learning-audio bucket is missing or misconfigured';
  END IF;
END;
$$;

ROLLBACK;
