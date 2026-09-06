-- MindForge cross-platform foundation v1
-- Requires: 001_initial_schema.sql
-- Coordinated cutover: apply only with the compatible /api/v1 server release.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Identity and preferences
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN public_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  ADD COLUMN avatar_path text,
  ADD COLUMN revision bigint NOT NULL DEFAULT 1,
  ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata';

CREATE UNIQUE INDEX profiles_public_id_key ON public.profiles (public_id);

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_revision_positive CHECK (revision > 0),
  ADD CONSTRAINT profiles_avatar_path_shape CHECK (
    avatar_path IS NULL OR avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$'
  ) NOT VALID;

ALTER TABLE public.user_preferences
  ADD COLUMN sound_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN leaderboard_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN revision bigint NOT NULL DEFAULT 1,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.user_preferences
  ADD CONSTRAINT user_preferences_daily_goal_range CHECK (daily_goal BETWEEN 1 AND 500) NOT VALID,
  ADD CONSTRAINT user_preferences_revision_positive CHECK (revision > 0);

-- -----------------------------------------------------------------------------
-- 2. JLPT reference data and learning masters
-- -----------------------------------------------------------------------------

CREATE TABLE public.jlpt_levels (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  code jlpt_level NOT NULL UNIQUE,
  title text NOT NULL,
  description text,
  sort_order smallint NOT NULL UNIQUE CHECK (sort_order BETWEEN 1 AND 5),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.jlpt_topics (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  level_id uuid NOT NULL REFERENCES public.jlpt_levels(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  description text,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (level_id, slug)
);

INSERT INTO public.jlpt_levels (code, title, description, sort_order)
VALUES
  ('N5', 'JLPT N5', 'Foundational Japanese', 1),
  ('N4', 'JLPT N4', 'Elementary Japanese', 2),
  ('N3', 'JLPT N3', 'Intermediate Japanese', 3),
  ('N2', 'JLPT N2', 'Upper-intermediate Japanese', 4),
  ('N1', 'JLPT N1', 'Advanced Japanese', 5)
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;

ALTER TABLE public.vocab_master
  ADD COLUMN topic_id uuid REFERENCES public.jlpt_topics(id) ON DELETE SET NULL,
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.kanji_master
  ADD COLUMN topic_id uuid REFERENCES public.jlpt_topics(id) ON DELETE SET NULL,
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.grammar_master
  ADD COLUMN topic_id uuid REFERENCES public.jlpt_topics(id) ON DELETE SET NULL,
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE public.sentences_master (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  sentence text NOT NULL CHECK (char_length(sentence) BETWEEN 1 AND 2000),
  reading text,
  translation text NOT NULL CHECK (char_length(translation) BETWEEN 1 AND 2000),
  explanation text,
  jlpt_level jlpt_level NOT NULL,
  topic_id uuid REFERENCES public.jlpt_topics(id) ON DELETE SET NULL,
  grammar_points text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  audio_path text,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX jlpt_topics_level_order_idx
  ON public.jlpt_topics (level_id, sort_order, id) WHERE is_active;
CREATE INDEX vocab_master_catalog_idx
  ON public.vocab_master (jlpt_level, topic_id, sort_order, id) WHERE is_active;
CREATE INDEX kanji_master_catalog_idx
  ON public.kanji_master (jlpt_level, topic_id, sort_order, id) WHERE is_active;
CREATE INDEX grammar_master_catalog_idx
  ON public.grammar_master (jlpt_level, topic_id, sort_order, id) WHERE is_active;
CREATE INDEX sentences_master_catalog_idx
  ON public.sentences_master (jlpt_level, topic_id, sort_order, id) WHERE is_active;

-- -----------------------------------------------------------------------------
-- 3. Learning, review, and gamification
-- -----------------------------------------------------------------------------

ALTER TABLE public.user_progress RENAME TO user_learning_progress;
ALTER INDEX public.idx_user_progress_user RENAME TO user_learning_progress_user_idx;
ALTER INDEX public.idx_user_progress_review RENAME TO user_learning_progress_due_idx;
ALTER TABLE public.user_learning_progress
  RENAME CONSTRAINT user_progress_pkey TO user_learning_progress_pkey;
ALTER TABLE public.user_learning_progress
  DROP CONSTRAINT user_progress_user_id_content_id_key;

ALTER TABLE public.user_learning_progress
  ADD COLUMN mastery_score numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN correct_count integer NOT NULL DEFAULT 0,
  ADD COLUMN incorrect_count integer NOT NULL DEFAULT 0,
  ADD COLUMN lapse_count integer NOT NULL DEFAULT 0,
  ADD COLUMN last_result review_result,
  ADD COLUMN algorithm_version text NOT NULL DEFAULT 'sm2-v1',
  ADD COLUMN revision bigint NOT NULL DEFAULT 1,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT user_learning_progress_identity_key UNIQUE (user_id, content_type, content_id),
  ADD CONSTRAINT user_learning_progress_ease_range CHECK (ease_factor BETWEEN 1.3 AND 5.0) NOT VALID,
  ADD CONSTRAINT user_learning_progress_interval_nonnegative CHECK ("interval" >= 0) NOT VALID,
  ADD CONSTRAINT user_learning_progress_counts_nonnegative CHECK (
    repetitions >= 0 AND correct_count >= 0 AND incorrect_count >= 0 AND lapse_count >= 0
  ),
  ADD CONSTRAINT user_learning_progress_mastery_range CHECK (mastery_score BETWEEN 0 AND 100),
  ADD CONSTRAINT user_learning_progress_revision_positive CHECK (revision > 0);

ALTER TABLE public.review_history
  ADD COLUMN progress_id uuid REFERENCES public.user_learning_progress(id) ON DELETE SET NULL,
  ADD COLUMN session_id uuid,
  ADD COLUMN client_event_id uuid,
  ADD COLUMN quality smallint CHECK (quality BETWEEN 0 AND 5),
  ADD COLUMN xp_earned integer NOT NULL DEFAULT 0 CHECK (xp_earned >= 0),
  ADD COLUMN previous_state jsonb,
  ADD COLUMN next_state jsonb,
  ADD COLUMN result_snapshot jsonb,
  ADD CONSTRAINT review_history_response_time_nonnegative CHECK (
    response_time_ms IS NULL OR response_time_ms BETWEEN 0 AND 600000
  ) NOT VALID;

ALTER TABLE public.learning_sessions
  ADD COLUMN platform text NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'android')),
  ADD COLUMN client_session_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  ADD COLUMN app_version text,
  ADD COLUMN topic_id uuid REFERENCES public.jlpt_topics(id) ON DELETE SET NULL,
  ADD COLUMN status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'abandoned')),
  ADD COLUMN completion_event_id uuid,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT learning_sessions_client_key UNIQUE (user_id, client_session_id),
  ADD CONSTRAINT learning_sessions_completion_event_key UNIQUE (user_id, completion_event_id),
  ADD CONSTRAINT learning_sessions_counts_nonnegative CHECK (
    items_studied >= 0 AND correct_count >= 0 AND duration_seconds >= 0 AND xp_earned >= 0
  ) NOT VALID;

UPDATE public.learning_sessions
SET status = CASE WHEN ended_at IS NULL THEN 'open' ELSE 'completed' END;

ALTER TABLE public.review_history
  ADD CONSTRAINT review_history_session_id_fkey
  FOREIGN KEY (session_id) REFERENCES public.learning_sessions(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX review_history_client_event_key
  ON public.review_history (user_id, client_event_id)
  WHERE client_event_id IS NOT NULL;
CREATE INDEX review_history_user_reviewed_idx
  ON public.review_history (user_id, reviewed_at DESC, id DESC);

ALTER TABLE public.xp_transactions
  ADD COLUMN client_event_id uuid,
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object');

CREATE UNIQUE INDEX xp_transactions_client_event_key
  ON public.xp_transactions (user_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

ALTER TABLE public.streaks
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT streaks_nonnegative CHECK (current_streak >= 0 AND longest_streak >= current_streak) NOT VALID;

ALTER TABLE public.achievements
  ADD COLUMN code text,
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.achievements
SET code = 'legacy-' || replace(id::text, '-', '')
WHERE code IS NULL;

ALTER TABLE public.achievements
  ALTER COLUMN code SET NOT NULL,
  ADD CONSTRAINT achievements_code_key UNIQUE (code);

ALTER TABLE public.user_achievements
  ADD COLUMN source_event_id uuid;

CREATE UNIQUE INDEX user_achievements_source_event_key
  ON public.user_achievements (user_id, source_event_id)
  WHERE source_event_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. AI persistence and quotas
-- -----------------------------------------------------------------------------

ALTER TABLE public.ai_conversations
  ADD COLUMN title text,
  ADD COLUMN is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN idempotency_key uuid,
  ADD COLUMN last_message_at timestamptz,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

COMMENT ON COLUMN public.ai_conversations.messages IS
  'Deprecated compatibility field. New messages are stored in ai_messages.';

CREATE UNIQUE INDEX ai_conversations_idempotency_key
  ON public.ai_conversations (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX ai_conversations_user_activity_idx
  ON public.ai_conversations (user_id, is_archived, last_message_at DESC NULLS LAST, id DESC);

CREATE TABLE public.ai_messages (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 20000),
  provider text,
  model text,
  input_tokens integer CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens integer CHECK (output_tokens IS NULL OR output_tokens >= 0),
  client_event_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, client_event_id)
);

CREATE INDEX ai_messages_conversation_order_idx
  ON public.ai_messages (conversation_id, created_at, id);

ALTER TABLE public.ai_usage
  DROP CONSTRAINT ai_usage_user_id_date_key;

ALTER TABLE public.ai_usage
  ADD COLUMN feature text NOT NULL DEFAULT 'tutor' CHECK (feature IN ('tutor', 'explain', 'speaking')),
  ADD COLUMN last_request_at timestamptz,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT ai_usage_user_date_feature_key UNIQUE (user_id, date, feature),
  ADD CONSTRAINT ai_usage_counts_nonnegative CHECK (request_count >= 0 AND tokens_used >= 0) NOT VALID;

DROP INDEX IF EXISTS public.idx_ai_usage_user_date;
CREATE INDEX ai_usage_user_date_idx ON public.ai_usage (user_id, date, feature);

-- -----------------------------------------------------------------------------
-- 5. Plans, provider records, and unified entitlements
-- -----------------------------------------------------------------------------

ALTER TABLE public.plans
  ADD COLUMN code text,
  ADD COLUMN web_price_minor integer,
  ADD COLUMN razorpay_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN google_play_product_id text,
  ADD COLUMN entitlement_key text NOT NULL DEFAULT 'premium',
  ADD COLUMN grants_entitlement boolean NOT NULL DEFAULT false,
  ADD COLUMN feature_limits jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(feature_limits) = 'object'),
  ADD COLUMN display_order integer NOT NULL DEFAULT 0,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

WITH ranked_plans AS (
  SELECT
    id,
    name,
    row_number() OVER (PARTITION BY name ORDER BY created_at, id) AS name_rank
  FROM public.plans
)
UPDATE public.plans AS p
SET
  code = CASE
    WHEN rp.name = 'Free' AND rp.name_rank = 1 THEN 'free'
    WHEN rp.name = 'Pro Monthly' AND rp.name_rank = 1 THEN 'pro_monthly'
    WHEN rp.name = 'Pro Yearly' AND rp.name_rank = 1 THEN 'pro_yearly'
    ELSE 'legacy_' || replace(p.id::text, '-', '')
  END,
  web_price_minor = p.price * 100,
  razorpay_enabled = (p.price > 0),
  grants_entitlement = (p.price > 0),
  feature_limits = CASE
    WHEN p.price = 0
      THEN '{"ai.tutor.daily":5,"ai.explain.daily":5,"review.daily":50}'::jsonb
    ELSE '{"ai.tutor.daily":100,"ai.explain.daily":100,"review.daily":-1}'::jsonb
  END,
  display_order = CASE rp.name
    WHEN 'Free' THEN 0
    WHEN 'Pro Monthly' THEN 10
    WHEN 'Pro Yearly' THEN 20
    ELSE 100
  END
FROM ranked_plans AS rp
WHERE rp.id = p.id;

ALTER TABLE public.plans
  ALTER COLUMN code SET NOT NULL,
  ALTER COLUMN web_price_minor SET NOT NULL,
  ADD CONSTRAINT plans_code_key UNIQUE (code),
  ADD CONSTRAINT plans_price_nonnegative CHECK (web_price_minor >= 0),
  ADD CONSTRAINT plans_currency_shape CHECK (currency ~ '^[A-Z]{3}$') NOT VALID,
  ADD CONSTRAINT plans_entitlement_key_shape CHECK (entitlement_key ~ '^[a-z][a-z0-9_.-]{1,63}$');

COMMENT ON COLUMN public.plans.price IS
  'Legacy whole-currency amount. New payment code must use web_price_minor.';

ALTER TABLE public.subscriptions
  DROP CONSTRAINT subscriptions_user_id_key;

ALTER TABLE public.subscriptions
  ADD COLUMN provider text NOT NULL DEFAULT 'razorpay' CHECK (provider IN ('razorpay', 'google_play', 'manual')),
  ADD COLUMN provider_subscription_id text,
  ADD COLUMN provider_customer_id text,
  ADD COLUMN provider_product_id text,
  ADD COLUMN provider_purchase_token_encrypted text,
  ADD COLUMN provider_purchase_token_hash text,
  ADD COLUMN raw_status text,
  ADD COLUMN auto_renew boolean,
  ADD COLUMN cancel_at_period_end boolean NOT NULL DEFAULT false,
  ADD COLUMN cancelled_at timestamptz,
  ADD COLUMN ended_at timestamptz,
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  ADD COLUMN revision bigint NOT NULL DEFAULT 1,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT subscriptions_revision_positive CHECK (revision > 0);

UPDATE public.subscriptions
SET
  provider_subscription_id = razorpay_subscription_id,
  provider_customer_id = razorpay_customer_id;

CREATE UNIQUE INDEX subscriptions_provider_subscription_key
  ON public.subscriptions (provider, provider_subscription_id)
  WHERE provider_subscription_id IS NOT NULL;
CREATE UNIQUE INDEX subscriptions_purchase_token_hash_key
  ON public.subscriptions (provider, provider_purchase_token_hash)
  WHERE provider_purchase_token_hash IS NOT NULL;
CREATE INDEX subscriptions_user_status_idx
  ON public.subscriptions (user_id, status, current_period_end DESC NULLS LAST);

ALTER TABLE public.payments
  DROP CONSTRAINT payments_user_id_fkey,
  DROP CONSTRAINT payments_subscription_id_fkey,
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  ADD COLUMN provider text NOT NULL DEFAULT 'razorpay' CHECK (provider IN ('razorpay', 'google_play', 'manual')),
  ADD COLUMN provider_payment_id text,
  ADD COLUMN provider_order_id text,
  ADD COLUMN provider_event_id text,
  ADD COLUMN amount_minor integer,
  ADD COLUMN refunded_amount_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN raw_status text,
  ADD COLUMN idempotency_key uuid,
  ADD COLUMN paid_at timestamptz,
  ADD COLUMN subject_reference_hash text,
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD CONSTRAINT payments_subscription_id_fkey FOREIGN KEY (subscription_id)
    REFERENCES public.subscriptions(id) ON DELETE SET NULL;

UPDATE public.payments
SET
  provider_payment_id = razorpay_payment_id,
  provider_order_id = razorpay_order_id,
  amount_minor = amount * 100;

ALTER TABLE public.payments
  ALTER COLUMN amount_minor SET NOT NULL,
  ADD CONSTRAINT payments_amount_nonnegative CHECK (
    amount_minor >= 0 AND refunded_amount_minor BETWEEN 0 AND amount_minor
  );

COMMENT ON COLUMN public.payments.amount IS
  'Legacy whole-currency amount. New payment code must use amount_minor.';

CREATE UNIQUE INDEX payments_provider_payment_key
  ON public.payments (provider, provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;
CREATE UNIQUE INDEX payments_provider_order_key
  ON public.payments (provider, provider_order_id)
  WHERE provider_order_id IS NOT NULL;
CREATE UNIQUE INDEX payments_idempotency_key
  ON public.payments (user_id, idempotency_key)
  WHERE user_id IS NOT NULL AND idempotency_key IS NOT NULL;
CREATE INDEX payments_user_created_idx
  ON public.payments (user_id, created_at DESC, id DESC);

CREATE TABLE public.entitlements (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entitlement_key text NOT NULL CHECK (entitlement_key ~ '^[a-z][a-z0-9_.-]{1,63}$'),
  status text NOT NULL CHECK (status IN ('active', 'expired', 'revoked')),
  source text NOT NULL CHECK (source IN ('free', 'razorpay', 'google_play', 'manual')),
  source_subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  revoked_at timestamptz,
  reason text,
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, entitlement_key),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX entitlements_effective_idx
  ON public.entitlements (user_id, entitlement_key, status, ends_at);

CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider text NOT NULL CHECK (provider IN ('razorpay', 'google_play')),
  provider_event_id text NOT NULL,
  event_type text NOT NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  payment_id uuid REFERENCES public.payments(id) ON DELETE SET NULL,
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  payload jsonb,
  processing_status text NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'processed', 'ignored', 'failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error_code text,
  occurred_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (provider, provider_event_id)
);

CREATE INDEX payment_events_processing_idx
  ON public.payment_events (processing_status, received_at);

-- -----------------------------------------------------------------------------
-- 6. Policies, feedback, deletion, and API infrastructure
-- -----------------------------------------------------------------------------

CREATE TABLE public.policy_versions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  policy_type text NOT NULL CHECK (policy_type IN ('terms', 'privacy')),
  version text NOT NULL CHECK (version ~ '^[0-9]+\.[0-9]+(?:\.[0-9]+)?(?:-[a-z0-9.-]+)?$'),
  title text NOT NULL,
  document_path text NOT NULL,
  document_sha256 text NOT NULL CHECK (document_sha256 ~ '^[0-9a-f]{64}$'),
  published_at timestamptz,
  effective_at timestamptz,
  requires_acceptance boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (policy_type, version),
  CHECK (NOT is_active OR (published_at IS NOT NULL AND effective_at IS NOT NULL))
);

CREATE UNIQUE INDEX policy_versions_one_active_type
  ON public.policy_versions (policy_type) WHERE is_active;

INSERT INTO public.policy_versions (
  policy_type, version, title, document_path, document_sha256,
  requires_acceptance, is_active
)
VALUES
  (
    'terms', '1.0-draft', 'MindForge Terms of Service', '/terms',
    '66da946936efc96870e8da832d6a2eece2c47c4a603b879fe3cdde88c61ca384',
    true, false
  ),
  (
    'privacy', '1.0-draft', 'MindForge Privacy Policy', '/privacy',
    '635774d9d4bd3b14768e66a37093997dbf02a9a08be89d1736899c4cc0a55d9e',
    true, false
  )
ON CONFLICT (policy_type, version) DO NOTHING;

CREATE TABLE public.policy_consents (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  policy_version_id uuid NOT NULL REFERENCES public.policy_versions(id) ON DELETE RESTRICT,
  platform text NOT NULL CHECK (platform IN ('web', 'android')),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  user_agent text,
  ip_hash text CHECK (ip_hash IS NULL OR ip_hash ~ '^[0-9a-f]{64}$'),
  document_sha256 text NOT NULL CHECK (document_sha256 ~ '^[0-9a-f]{64}$'),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  UNIQUE (user_id, policy_version_id)
);

CREATE INDEX policy_consents_user_time_idx
  ON public.policy_consents (user_id, accepted_at DESC);

CREATE TABLE public.feedback (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('bug', 'content', 'billing', 'suggestion', 'other')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 5000),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  platform text NOT NULL CHECK (platform IN ('web', 'android')),
  app_version text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(context) = 'object'),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  public_resolution text,
  internal_notes text,
  idempotency_key uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX feedback_user_created_idx ON public.feedback (user_id, created_at DESC, id DESC);

CREATE TABLE public.deletion_requests (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'rejected', 'cancelled')),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 1000),
  idempotency_key uuid NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  scheduled_for timestamptz NOT NULL,
  processing_started_at timestamptz,
  completed_at timestamptz,
  cancellation_deadline timestamptz NOT NULL,
  public_status_message text,
  internal_notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key),
  CHECK (cancellation_deadline <= scheduled_for)
);

CREATE UNIQUE INDEX deletion_requests_one_active_user
  ON public.deletion_requests (user_id)
  WHERE status IN ('pending', 'processing');

CREATE TABLE public.api_idempotency_keys (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  route text NOT NULL,
  idempotency_key uuid NOT NULL,
  request_sha256 text NOT NULL CHECK (request_sha256 ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'processing' CHECK (state IN ('processing', 'completed', 'failed')),
  response_status integer CHECK (response_status BETWEEN 100 AND 599),
  response_body jsonb,
  locked_until timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, route, idempotency_key)
);

CREATE INDEX api_idempotency_expiry_idx ON public.api_idempotency_keys (expires_at);

-- -----------------------------------------------------------------------------
-- 7. Integrity triggers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'profiles', 'user_preferences', 'jlpt_levels', 'jlpt_topics',
    'vocab_master', 'kanji_master', 'grammar_master', 'sentences_master',
    'user_learning_progress', 'learning_sessions', 'streaks', 'achievements',
    'plans', 'subscriptions', 'payments', 'entitlements', 'ai_conversations',
    'ai_usage', 'feedback', 'deletion_requests', 'api_idempotency_keys'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I '
      'FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      v_table
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_profile_timezone()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_timezone_names AS tz
    WHERE tz.name = NEW.timezone
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'MF_INVALID_TIMEZONE';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_profile_timezone() FROM PUBLIC, anon, authenticated;

UPDATE public.profiles AS p
SET timezone = 'UTC'
WHERE p.timezone IS NULL
   OR NOT EXISTS (
     SELECT 1 FROM pg_catalog.pg_timezone_names AS tz WHERE tz.name = p.timezone
   );

ALTER TABLE public.profiles ALTER COLUMN timezone SET NOT NULL;

DROP TRIGGER IF EXISTS validate_profile_timezone ON public.profiles;
CREATE TRIGGER validate_profile_timezone
  BEFORE INSERT OR UPDATE OF timezone ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_timezone();

CREATE OR REPLACE FUNCTION public.validate_learning_content_reference()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  CASE NEW.content_type
    WHEN 'vocabulary' THEN
      PERFORM 1 FROM public.vocab_master WHERE id = NEW.content_id;
    WHEN 'kanji' THEN
      PERFORM 1 FROM public.kanji_master WHERE id = NEW.content_id;
    WHEN 'grammar' THEN
      PERFORM 1 FROM public.grammar_master WHERE id = NEW.content_id;
    WHEN 'sentence' THEN
      PERFORM 1 FROM public.sentences_master WHERE id = NEW.content_id;
    ELSE
      RAISE EXCEPTION USING
        ERRCODE = '23514',
        MESSAGE = 'MF_UNSUPPORTED_CONTENT_TYPE';
  END CASE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'MF_CONTENT_NOT_FOUND';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_learning_content_reference() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS validate_learning_content_reference ON public.user_learning_progress;
CREATE TRIGGER validate_learning_content_reference
  BEFORE INSERT OR UPDATE OF content_id, content_type
  ON public.user_learning_progress
  FOR EACH ROW EXECUTE FUNCTION public.validate_learning_content_reference();

DROP TRIGGER IF EXISTS validate_review_content_reference ON public.review_history;
CREATE TRIGGER validate_review_content_reference
  BEFORE INSERT OR UPDATE OF content_id, content_type
  ON public.review_history
  FOR EACH ROW EXECUTE FUNCTION public.validate_learning_content_reference();

CREATE OR REPLACE FUNCTION public.touch_ai_conversation_from_message()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  UPDATE public.ai_conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_ai_conversation_from_message() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER touch_ai_conversation_from_message
  AFTER INSERT ON public.ai_messages
  FOR EACH ROW EXECUTE FUNCTION public.touch_ai_conversation_from_message();

-- Auto-create all required one-to-one rows for a new Supabase Auth identity.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_username text;
  v_display_name text;
BEGIN
  v_username := 'user_' || left(replace(NEW.id::text, '-', ''), 24);
  v_display_name := left(coalesce(NEW.raw_user_meta_data ->> 'display_name', ''), 80);

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (NEW.id, v_username, v_display_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.streaks (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Atomic spaced-repetition submission. This is the only v1 path that awards
-- review XP or advances a review streak.
CREATE OR REPLACE FUNCTION public.submit_learning_review(
  p_user_id uuid,
  p_content_id uuid,
  p_content_type content_type,
  p_result review_result,
  p_client_event_id uuid,
  p_response_time_ms integer DEFAULT NULL,
  p_session_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_existing public.review_history%ROWTYPE;
  v_progress public.user_learning_progress%ROWTYPE;
  v_now timestamptz := now();
  v_quality smallint;
  v_xp integer;
  v_previous_state jsonb;
  v_next_state jsonb;
  v_review_id uuid := pg_catalog.gen_random_uuid();
  v_total_xp bigint;
  v_timezone text;
  v_activity_date date;
  v_current_streak integer;
  v_longest_streak integer;
  v_interval integer;
  v_repetitions integer;
  v_ease double precision;
  v_status public.progress_status;
  v_mastery numeric(5,2);
  v_result jsonb;
BEGIN
  IF p_user_id IS NULL OR p_content_id IS NULL OR p_content_type IS NULL
     OR p_result IS NULL OR p_client_event_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_VALIDATION_FAILED';
  END IF;

  IF p_response_time_ms IS NOT NULL
     AND (p_response_time_ms < 0 OR p_response_time_ms > 600000) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_VALIDATION_FAILED';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':' || p_client_event_id::text, 0)
  );

  SELECT * INTO v_existing
  FROM public.review_history
  WHERE user_id = p_user_id AND client_event_id = p_client_event_id;

  IF FOUND THEN
    IF v_existing.content_id <> p_content_id
       OR v_existing.content_type <> p_content_type
       OR v_existing.result <> p_result
       OR v_existing.response_time_ms IS DISTINCT FROM p_response_time_ms
       OR v_existing.session_id IS DISTINCT FROM p_session_id THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'MF_IDEMPOTENCY_CONFLICT';
    END IF;

    RETURN coalesce(v_existing.result_snapshot, '{}'::jsonb)
      || jsonb_build_object('replayed', true);
  END IF;

  CASE p_content_type
    WHEN 'vocabulary' THEN
      PERFORM 1 FROM public.vocab_master WHERE id = p_content_id AND is_active;
    WHEN 'kanji' THEN
      PERFORM 1 FROM public.kanji_master WHERE id = p_content_id AND is_active;
    WHEN 'grammar' THEN
      PERFORM 1 FROM public.grammar_master WHERE id = p_content_id AND is_active;
    WHEN 'sentence' THEN
      PERFORM 1 FROM public.sentences_master WHERE id = p_content_id AND is_active;
    ELSE
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_UNSUPPORTED_CONTENT_TYPE';
  END CASE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'MF_CONTENT_NOT_FOUND_OR_RETIRED';
  END IF;

  INSERT INTO public.user_learning_progress (
    user_id, content_id, content_type, status, next_review
  )
  VALUES (p_user_id, p_content_id, p_content_type, 'new', v_now)
  ON CONFLICT (user_id, content_type, content_id) DO NOTHING;

  SELECT * INTO v_progress
  FROM public.user_learning_progress
  WHERE user_id = p_user_id
    AND content_type = p_content_type
    AND content_id = p_content_id
  FOR UPDATE;

  v_previous_state := jsonb_build_object(
    'status', v_progress.status,
    'easeFactor', v_progress.ease_factor,
    'intervalDays', v_progress."interval",
    'repetitions', v_progress.repetitions,
    'masteryScore', v_progress.mastery_score,
    'nextReview', v_progress.next_review
  );

  v_quality := CASE p_result
    WHEN 'incorrect' THEN 0
    WHEN 'hard' THEN 3
    WHEN 'correct' THEN 4
    WHEN 'easy' THEN 5
  END;

  v_xp := CASE p_result
    WHEN 'incorrect' THEN 2
    WHEN 'hard' THEN 5
    WHEN 'correct' THEN 7
    WHEN 'easy' THEN 10
  END;

  v_ease := greatest(
    1.3,
    v_progress.ease_factor +
      (0.1 - (5 - v_quality) * (0.08 + (5 - v_quality) * 0.02))
  );

  IF v_quality < 3 THEN
    v_repetitions := 0;
    v_interval := 1;
    v_status := 'learning';
    v_mastery := greatest(0, v_progress.mastery_score - 8);
  ELSE
    v_repetitions := v_progress.repetitions + 1;
    v_interval := CASE
      WHEN v_repetitions = 1 THEN 1
      WHEN v_repetitions = 2 THEN 6
      ELSE greatest(1, round(v_progress."interval" * v_ease)::integer)
    END;
    v_status := CASE WHEN v_repetitions >= 8 THEN 'mastered' ELSE 'reviewing' END;
    v_mastery := least(
      100,
      v_progress.mastery_score + CASE p_result WHEN 'hard' THEN 4 WHEN 'correct' THEN 7 ELSE 10 END
    );
  END IF;

  UPDATE public.user_learning_progress
  SET
    status = v_status,
    ease_factor = v_ease,
    "interval" = v_interval,
    repetitions = v_repetitions,
    last_reviewed = v_now,
    next_review = v_now + make_interval(days => v_interval),
    mastery_score = v_mastery,
    correct_count = correct_count + CASE WHEN p_result <> 'incorrect' THEN 1 ELSE 0 END,
    incorrect_count = incorrect_count + CASE WHEN p_result = 'incorrect' THEN 1 ELSE 0 END,
    lapse_count = lapse_count + CASE WHEN p_result = 'incorrect' THEN 1 ELSE 0 END,
    last_result = p_result,
    algorithm_version = 'sm2-v1',
    revision = revision + 1
  WHERE id = v_progress.id
  RETURNING * INTO v_progress;

  IF p_session_id IS NOT NULL THEN
    UPDATE public.learning_sessions
    SET
      items_studied = items_studied + 1,
      correct_count = correct_count + CASE WHEN p_result <> 'incorrect' THEN 1 ELSE 0 END,
      xp_earned = xp_earned + v_xp
    WHERE id = p_session_id
      AND user_id = p_user_id
      AND status = 'open'
      AND ended_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'MF_SESSION_NOT_FOUND_OR_CLOSED';
    END IF;
  END IF;

  INSERT INTO public.xp_transactions (
    user_id, amount, source, reference_id, client_event_id, metadata
  )
  VALUES (
    p_user_id, v_xp, 'review', v_review_id::text, p_client_event_id,
    jsonb_build_object('contentType', p_content_type, 'contentId', p_content_id)
  );

  SELECT coalesce(sum(amount), 0) INTO v_total_xp
  FROM public.xp_transactions
  WHERE user_id = p_user_id;

  SELECT timezone INTO v_timezone FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'MF_PROFILE_NOT_FOUND';
  END IF;
  v_activity_date := (v_now AT TIME ZONE v_timezone)::date;

  INSERT INTO public.streaks (
    user_id, current_streak, longest_streak, last_activity_date
  )
  VALUES (p_user_id, 1, 1, v_activity_date)
  ON CONFLICT (user_id) DO UPDATE SET
    current_streak = CASE
      WHEN public.streaks.last_activity_date = EXCLUDED.last_activity_date
        THEN public.streaks.current_streak
      WHEN public.streaks.last_activity_date = EXCLUDED.last_activity_date - 1
        THEN public.streaks.current_streak + 1
      WHEN public.streaks.last_activity_date < EXCLUDED.last_activity_date - 1
           OR public.streaks.last_activity_date IS NULL
        THEN 1
      ELSE public.streaks.current_streak
    END,
    longest_streak = greatest(
      public.streaks.longest_streak,
      CASE
        WHEN public.streaks.last_activity_date = EXCLUDED.last_activity_date
          THEN public.streaks.current_streak
        WHEN public.streaks.last_activity_date = EXCLUDED.last_activity_date - 1
          THEN public.streaks.current_streak + 1
        WHEN public.streaks.last_activity_date < EXCLUDED.last_activity_date - 1
             OR public.streaks.last_activity_date IS NULL
          THEN 1
        ELSE public.streaks.current_streak
      END
    ),
    last_activity_date = greatest(public.streaks.last_activity_date, EXCLUDED.last_activity_date)
  RETURNING current_streak, longest_streak INTO v_current_streak, v_longest_streak;

  v_next_state := jsonb_build_object(
    'status', v_progress.status,
    'easeFactor', v_progress.ease_factor,
    'intervalDays', v_progress."interval",
    'repetitions', v_progress.repetitions,
    'masteryScore', v_progress.mastery_score,
    'nextReview', v_progress.next_review,
    'revision', v_progress.revision
  );

  v_result := jsonb_build_object(
    'reviewId', v_review_id,
    'progress', v_next_state,
    'xpAwarded', v_xp,
    'totalXp', v_total_xp,
    'streak', jsonb_build_object(
      'current', v_current_streak,
      'longest', v_longest_streak
    ),
    'reviewedAt', v_now,
    'replayed', false
  );

  INSERT INTO public.review_history (
    id, user_id, progress_id, session_id, content_id, content_type,
    result, quality, response_time_ms, xp_earned, client_event_id,
    previous_state, next_state, result_snapshot, reviewed_at
  )
  VALUES (
    v_review_id, p_user_id, v_progress.id, p_session_id, p_content_id,
    p_content_type, p_result, v_quality, p_response_time_ms, v_xp,
    p_client_event_id, v_previous_state, v_next_state, v_result, v_now
  );

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_learning_review(
  uuid, uuid, content_type, review_result, uuid, integer, uuid
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_learning_review(
  uuid, uuid, content_type, review_result, uuid, integer, uuid
) TO service_role;

CREATE OR REPLACE FUNCTION public.complete_learning_session(
  p_user_id uuid,
  p_session_id uuid,
  p_completion_event_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_session public.learning_sessions%ROWTYPE;
  v_now timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_session_id IS NULL OR p_completion_event_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_VALIDATION_FAILED';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':' || p_completion_event_id::text, 0)
  );

  SELECT * INTO v_session
  FROM public.learning_sessions
  WHERE id = p_session_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'MF_SESSION_NOT_FOUND';
  END IF;

  IF v_session.status <> 'open' OR v_session.ended_at IS NOT NULL THEN
    IF v_session.completion_event_id = p_completion_event_id THEN
      RETURN jsonb_build_object(
        'id', v_session.id,
        'status', v_session.status,
        'itemsStudied', v_session.items_studied,
        'correctCount', v_session.correct_count,
        'durationSeconds', v_session.duration_seconds,
        'xpEarned', v_session.xp_earned,
        'startedAt', v_session.started_at,
        'endedAt', v_session.ended_at,
        'replayed', true
      );
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'MF_SESSION_ALREADY_CLOSED';
  END IF;

  UPDATE public.learning_sessions
  SET
    status = 'completed',
    ended_at = v_now,
    completion_event_id = p_completion_event_id,
    duration_seconds = greatest(
      duration_seconds,
      floor(extract(epoch FROM (v_now - started_at)))::integer
    )
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  RETURN jsonb_build_object(
    'id', v_session.id,
    'status', v_session.status,
    'itemsStudied', v_session.items_studied,
    'correctCount', v_session.correct_count,
    'durationSeconds', v_session.duration_seconds,
    'xpEarned', v_session.xp_earned,
    'startedAt', v_session.started_at,
    'endedAt', v_session.ended_at,
    'replayed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_learning_session(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_learning_session(uuid, uuid, uuid)
  TO service_role;

-- Replace the prototype definer function with a service-only invoker function.
DROP FUNCTION IF EXISTS public.increment_ai_usage(uuid, date);
CREATE FUNCTION public.increment_ai_usage(p_user_id uuid, p_date date)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  INSERT INTO public.ai_usage (
    user_id, date, feature, request_count, tokens_used, last_request_at
  )
  VALUES (p_user_id, p_date, 'tutor', 1, 0, now())
  ON CONFLICT (user_id, date, feature)
  DO UPDATE SET
    request_count = public.ai_usage.request_count + 1,
    last_request_at = now();
$$;

REVOKE ALL ON FUNCTION public.increment_ai_usage(uuid, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_ai_usage(uuid, date) TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_ai_usage(
  p_user_id uuid,
  p_date date,
  p_feature text,
  p_daily_limit integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_used integer;
BEGIN
  IF p_user_id IS NULL OR p_date IS NULL
     OR p_feature NOT IN ('tutor', 'explain', 'speaking')
     OR p_daily_limit <= 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_VALIDATION_FAILED';
  END IF;

  INSERT INTO public.ai_usage (
    user_id, date, feature, request_count, tokens_used, last_request_at
  )
  VALUES (p_user_id, p_date, p_feature, 1, 0, now())
  ON CONFLICT (user_id, date, feature)
  DO UPDATE SET
    request_count = public.ai_usage.request_count + 1,
    last_request_at = now()
  WHERE public.ai_usage.request_count < p_daily_limit
  RETURNING request_count INTO v_used;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'MF_AI_QUOTA_EXCEEDED';
  END IF;

  RETURN jsonb_build_object(
    'feature', p_feature,
    'used', v_used,
    'limit', p_daily_limit,
    'remaining', greatest(0, p_daily_limit - v_used)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_ai_usage(uuid, date, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, date, text, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION public.has_current_policy_consents(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    (SELECT count(DISTINCT pv.policy_type)
       FROM public.policy_versions AS pv
      WHERE pv.is_active AND pv.requires_acceptance) = 2
    AND NOT EXISTS (
      SELECT 1
      FROM public.policy_versions AS pv
      WHERE pv.is_active
        AND pv.requires_acceptance
        AND NOT EXISTS (
          SELECT 1
          FROM public.policy_consents AS pc
          WHERE pc.user_id = p_user_id
            AND pc.policy_version_id = pv.id
            AND pc.document_sha256 = pv.document_sha256
        )
    );
$$;

REVOKE ALL ON FUNCTION public.has_current_policy_consents(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_current_policy_consents(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.accept_current_policies(
  p_user_id uuid,
  p_terms_version text,
  p_privacy_version text,
  p_platform text,
  p_user_agent text DEFAULT NULL,
  p_ip_hash text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_terms public.policy_versions%ROWTYPE;
  v_privacy public.policy_versions%ROWTYPE;
  v_accepted_at timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_terms_version IS NULL OR p_privacy_version IS NULL
     OR p_platform IS NULL OR p_platform NOT IN ('web', 'android')
     OR (p_ip_hash IS NOT NULL AND p_ip_hash !~ '^[0-9a-f]{64}$') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_VALIDATION_FAILED';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('policy:' || p_user_id::text, 0)
  );

  SELECT * INTO v_terms
  FROM public.policy_versions
  WHERE policy_type = 'terms' AND is_active AND requires_acceptance;

  SELECT * INTO v_privacy
  FROM public.policy_versions
  WHERE policy_type = 'privacy' AND is_active AND requires_acceptance;

  IF v_terms.id IS NULL OR v_privacy.id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'MF_POLICIES_NOT_PUBLISHED';
  END IF;

  IF v_terms.version <> p_terms_version OR v_privacy.version <> p_privacy_version THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'MF_POLICY_VERSION_STALE';
  END IF;

  INSERT INTO public.policy_consents (
    user_id, policy_version_id, platform, accepted_at, user_agent,
    ip_hash, document_sha256
  )
  VALUES
    (
      p_user_id, v_terms.id, p_platform, v_accepted_at,
      left(p_user_agent, 512), p_ip_hash, v_terms.document_sha256
    ),
    (
      p_user_id, v_privacy.id, p_platform, v_accepted_at,
      left(p_user_agent, 512), p_ip_hash, v_privacy.document_sha256
    )
  ON CONFLICT (user_id, policy_version_id) DO NOTHING;

  RETURN jsonb_build_object(
    'status', 'current',
    'acceptedAt', v_accepted_at,
    'versions', jsonb_build_object(
      'terms', v_terms.version,
      'privacy', v_privacy.version
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_current_policies(
  uuid, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_current_policies(
  uuid, text, text, text, text, text
) TO service_role;

CREATE OR REPLACE FUNCTION public.recompute_premium_entitlement(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_subscription public.subscriptions%ROWTYPE;
  v_interval public.plan_interval;
  v_entitlement public.entitlements%ROWTYPE;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MF_VALIDATION_FAILED';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('entitlement:' || p_user_id::text, 0)
  );

  SELECT s.*
  INTO v_subscription
  FROM public.subscriptions AS s
  JOIN public.plans AS p ON p.id = s.plan_id
  WHERE s.user_id = p_user_id
    AND s.status IN ('active', 'trialing')
    AND p.entitlement_key = 'premium'
    AND p.grants_entitlement
    AND (p.interval = 'lifetime' OR s.current_period_end > now())
  ORDER BY
    (p.interval = 'lifetime') DESC,
    s.current_period_end DESC NULLS LAST,
    s.id
  LIMIT 1;

  IF NOT FOUND THEN
    UPDATE public.entitlements
    SET
      status = 'expired',
      ends_at = greatest(
        coalesce(ends_at, now()),
        starts_at + interval '1 microsecond'
      ),
      reason = 'no_verified_active_source',
      revision = revision + 1
    WHERE user_id = p_user_id
      AND entitlement_key = 'premium'
      AND status <> 'expired'
    RETURNING * INTO v_entitlement;

    IF v_entitlement.id IS NULL THEN
      RETURN jsonb_build_object('entitlementKey', 'premium', 'status', 'absent');
    END IF;
  ELSE
    SELECT p.interval INTO v_interval
    FROM public.plans AS p
    WHERE p.id = v_subscription.plan_id;

    INSERT INTO public.entitlements (
      user_id, entitlement_key, status, source, source_subscription_id,
      starts_at, ends_at, revoked_at, reason
    )
    VALUES (
      p_user_id, 'premium', 'active', v_subscription.provider,
      v_subscription.id,
      coalesce(v_subscription.current_period_start, v_subscription.created_at),
      CASE WHEN v_interval = 'lifetime' THEN NULL ELSE v_subscription.current_period_end END,
      NULL, 'verified_provider_subscription'
    )
    ON CONFLICT (user_id, entitlement_key) DO UPDATE SET
      status = 'active',
      source = EXCLUDED.source,
      source_subscription_id = EXCLUDED.source_subscription_id,
      starts_at = EXCLUDED.starts_at,
      ends_at = EXCLUDED.ends_at,
      revoked_at = NULL,
      reason = EXCLUDED.reason,
      revision = public.entitlements.revision + 1
    RETURNING * INTO v_entitlement;
  END IF;

  RETURN jsonb_build_object(
    'entitlementKey', v_entitlement.entitlement_key,
    'status', v_entitlement.status,
    'source', v_entitlement.source,
    'startsAt', v_entitlement.starts_at,
    'endsAt', v_entitlement.ends_at,
    'revision', v_entitlement.revision
  );
END;
$$;

REVOKE ALL ON FUNCTION public.recompute_premium_entitlement(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_premium_entitlement(uuid) TO service_role;

-- Replace the prototype definer leaderboard and never expose auth.users IDs.
DROP FUNCTION IF EXISTS public.get_weekly_leaderboard(timestamptz, integer);
CREATE FUNCTION public.get_weekly_leaderboard(
  p_since timestamptz,
  p_limit integer
)
RETURNS TABLE (
  public_id uuid,
  username text,
  display_name text,
  avatar_path text,
  total_xp bigint,
  rank bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH ranked AS (
    SELECT
      p.public_id,
      p.username,
      p.display_name,
      p.avatar_path,
      coalesce(sum(x.amount) FILTER (WHERE x.created_at >= p_since), 0)::bigint AS total_xp
    FROM public.profiles AS p
    JOIN public.user_preferences AS pref
      ON pref.user_id = p.id AND pref.leaderboard_opt_in
    LEFT JOIN public.xp_transactions AS x ON x.user_id = p.id
    GROUP BY p.id, p.public_id, p.username, p.display_name, p.avatar_path
  )
  SELECT
    ranked.public_id,
    ranked.username,
    ranked.display_name,
    ranked.avatar_path,
    ranked.total_xp,
    row_number() OVER (ORDER BY ranked.total_xp DESC, ranked.public_id) AS rank
  FROM ranked
  ORDER BY total_xp DESC, public_id
  LIMIT least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

REVOKE ALL ON FUNCTION public.get_weekly_leaderboard(timestamptz, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_leaderboard(timestamptz, integer)
  TO service_role;

-- -----------------------------------------------------------------------------
-- 8. Explicit grants and Row Level Security
-- -----------------------------------------------------------------------------

-- Remove every broad prototype policy before granting v1 access.
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can manage own preferences" ON public.user_preferences;
DROP POLICY IF EXISTS "Users can manage own progress" ON public.user_learning_progress;
DROP POLICY IF EXISTS "Users can view own review history" ON public.review_history;
DROP POLICY IF EXISTS "Users can manage own sessions" ON public.learning_sessions;
DROP POLICY IF EXISTS "Users can view own XP" ON public.xp_transactions;
DROP POLICY IF EXISTS "Users can manage own streak" ON public.streaks;
DROP POLICY IF EXISTS "Users can view own achievements" ON public.user_achievements;
DROP POLICY IF EXISTS "Users can view own subscription" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can view own payments" ON public.payments;
DROP POLICY IF EXISTS "Users can manage own AI usage" ON public.ai_usage;
DROP POLICY IF EXISTS "Users can manage own AI conversations" ON public.ai_conversations;
DROP POLICY IF EXISTS "Users can manage own analytics" ON public.analytics_events;
DROP POLICY IF EXISTS "Anyone can read vocab" ON public.vocab_master;
DROP POLICY IF EXISTS "Anyone can read kanji" ON public.kanji_master;
DROP POLICY IF EXISTS "Anyone can read grammar" ON public.grammar_master;
DROP POLICY IF EXISTS "Anyone can read achievements" ON public.achievements;
DROP POLICY IF EXISTS "Anyone can read plans" ON public.plans;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'profiles', 'user_preferences', 'jlpt_levels', 'jlpt_topics',
    'vocab_master', 'kanji_master', 'grammar_master', 'sentences_master',
    'user_learning_progress', 'review_history', 'learning_sessions',
    'xp_transactions', 'streaks', 'achievements', 'user_achievements',
    'ai_conversations', 'ai_messages', 'ai_usage', 'plans', 'subscriptions',
    'payments', 'entitlements', 'payment_events', 'policy_versions',
    'policy_consents', 'feedback', 'deletion_requests', 'api_idempotency_keys',
    'analytics_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', v_table);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', v_table);
  END LOOP;
END;
$$;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Public/reference read grants. RLS still filters inactive records.
GRANT SELECT ON public.jlpt_levels, public.policy_versions, public.plans
  TO anon, authenticated;
GRANT SELECT ON public.jlpt_topics, public.vocab_master, public.kanji_master,
  public.grammar_master, public.sentences_master, public.achievements
  TO authenticated;

-- Safe self-readable columns. All application-table writes remain server-only.
GRANT SELECT ON public.profiles, public.user_preferences,
  public.user_learning_progress, public.review_history, public.learning_sessions,
  public.xp_transactions, public.streaks, public.user_achievements,
  public.ai_usage, public.ai_conversations, public.ai_messages,
  public.analytics_events
  TO authenticated;

GRANT SELECT (
  id, user_id, plan_id, status, provider, provider_product_id,
  auto_renew, cancel_at_period_end, current_period_start, current_period_end,
  cancelled_at, ended_at, revision, created_at, updated_at
) ON public.subscriptions TO authenticated;

GRANT SELECT (
  id, user_id, subscription_id, plan_id, provider, amount_minor, currency,
  refunded_amount_minor, status, paid_at, created_at, updated_at
) ON public.payments TO authenticated;

GRANT SELECT (
  id, user_id, entitlement_key, status, source, source_subscription_id,
  starts_at, ends_at, revoked_at, reason, revision, created_at, updated_at
) ON public.entitlements TO authenticated;

GRANT SELECT (
  id, user_id, policy_version_id, platform, accepted_at, document_sha256
) ON public.policy_consents TO authenticated;

GRANT SELECT (
  id, user_id, category, message, rating, platform, app_version, status,
  public_resolution, created_at, updated_at
) ON public.feedback TO authenticated;

GRANT SELECT (
  id, user_id, status, reason, requested_at, scheduled_for,
  processing_started_at, completed_at, cancellation_deadline,
  public_status_message, updated_at
) ON public.deletion_requests TO authenticated;

CREATE POLICY profiles_select_self
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY user_preferences_select_self
  ON public.user_preferences FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_learning_progress_select_self
  ON public.user_learning_progress FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY review_history_select_self
  ON public.review_history FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY learning_sessions_select_self
  ON public.learning_sessions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY xp_transactions_select_self
  ON public.xp_transactions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY streaks_select_self
  ON public.streaks FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_achievements_select_self
  ON public.user_achievements FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY subscriptions_select_self
  ON public.subscriptions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY payments_select_self
  ON public.payments FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY entitlements_select_self
  ON public.entitlements FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_usage_select_self
  ON public.ai_usage FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_conversations_select_self
  ON public.ai_conversations FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_messages_select_self
  ON public.ai_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.ai_conversations AS c
      WHERE c.id = ai_messages.conversation_id
        AND c.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY policy_consents_select_self
  ON public.policy_consents FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY feedback_select_self
  ON public.feedback FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY deletion_requests_select_self
  ON public.deletion_requests FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY analytics_events_select_self
  ON public.analytics_events FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY jlpt_levels_select_active
  ON public.jlpt_levels FOR SELECT TO anon, authenticated
  USING (is_active);

CREATE POLICY jlpt_topics_select_active
  ON public.jlpt_topics FOR SELECT TO authenticated
  USING (is_active);

CREATE POLICY vocab_master_select_active
  ON public.vocab_master FOR SELECT TO authenticated
  USING (is_active);

CREATE POLICY kanji_master_select_active
  ON public.kanji_master FOR SELECT TO authenticated
  USING (is_active);

CREATE POLICY grammar_master_select_active
  ON public.grammar_master FOR SELECT TO authenticated
  USING (is_active);

CREATE POLICY sentences_master_select_active
  ON public.sentences_master FOR SELECT TO authenticated
  USING (is_active);

CREATE POLICY achievements_select_active
  ON public.achievements FOR SELECT TO authenticated
  USING (is_active);

CREATE POLICY plans_select_active
  ON public.plans FOR SELECT TO anon, authenticated
  USING (is_active);

CREATE POLICY policy_versions_select_active
  ON public.policy_versions FOR SELECT TO anon, authenticated
  USING (is_active);

-- payment_events and api_idempotency_keys intentionally have no client policy.

-- -----------------------------------------------------------------------------
-- 9. Supabase Storage buckets and object policies
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
VALUES
  (
    'avatars', 'avatars', false, 5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  ),
  (
    'learning-audio', 'learning-audio', true, 20971520,
    ARRAY['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/mp4']::text[]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS avatars_select_own ON storage.objects;
DROP POLICY IF EXISTS avatars_insert_own ON storage.objects;
DROP POLICY IF EXISTS avatars_update_own ON storage.objects;
DROP POLICY IF EXISTS avatars_delete_own ON storage.objects;
DROP POLICY IF EXISTS learning_audio_select_public ON storage.objects;

CREATE POLICY avatars_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY avatars_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND name ~ ('^' || (SELECT auth.uid())::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$')
  );

CREATE POLICY avatars_update_own
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND name ~ ('^' || (SELECT auth.uid())::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$')
  );

CREATE POLICY avatars_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY learning_audio_select_public
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'learning-audio');

COMMIT;
