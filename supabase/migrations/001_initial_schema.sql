-- ============================================================
-- MindForge — Complete Database Schema
-- Run this in your Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE jlpt_level AS ENUM ('N5', 'N4', 'N3', 'N2', 'N1');
CREATE TYPE content_type AS ENUM ('vocabulary', 'kanji', 'grammar', 'sentence', 'idiom', 'proverb');
CREATE TYPE progress_status AS ENUM ('new', 'learning', 'reviewing', 'mastered');
CREATE TYPE review_result AS ENUM ('correct', 'incorrect', 'hard', 'easy');
CREATE TYPE xp_source AS ENUM ('review', 'lesson', 'streak_bonus', 'achievement', 'daily_goal');
CREATE TYPE plan_interval AS ENUM ('monthly', 'yearly', 'lifetime');
CREATE TYPE subscription_status AS ENUM ('active', 'cancelled', 'past_due', 'expired', 'trialing');
CREATE TYPE payment_status AS ENUM ('created', 'authorized', 'captured', 'refunded', 'failed');

-- ============================================================
-- USERS DOMAIN
-- ============================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  native_language TEXT DEFAULT 'en',
  jlpt_level jlpt_level DEFAULT 'N5',
  timezone TEXT DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_preferences (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  daily_goal INTEGER DEFAULT 20,
  notification_enabled BOOLEAN DEFAULT TRUE,
  theme TEXT DEFAULT 'dark' CHECK (theme IN ('light', 'dark', 'system')),
  study_reminder_time TIME
);

-- ============================================================
-- LEARNING DOMAIN (Master Content)
-- ============================================================

CREATE TABLE vocab_master (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  word TEXT NOT NULL,
  reading TEXT NOT NULL,
  meaning TEXT NOT NULL,
  jlpt_level jlpt_level NOT NULL,
  part_of_speech TEXT,
  example_sentence TEXT,
  audio_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE kanji_master (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  character TEXT NOT NULL UNIQUE,
  onyomi TEXT[] DEFAULT '{}',
  kunyomi TEXT[] DEFAULT '{}',
  meaning TEXT NOT NULL,
  stroke_count INTEGER NOT NULL,
  jlpt_level jlpt_level NOT NULL,
  radical TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE grammar_master (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pattern TEXT NOT NULL,
  meaning TEXT NOT NULL,
  jlpt_level jlpt_level NOT NULL,
  explanation TEXT,
  examples JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PROGRESS DOMAIN
-- ============================================================

CREATE TABLE user_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content_id UUID NOT NULL,
  content_type content_type NOT NULL,
  status progress_status DEFAULT 'new',
  ease_factor FLOAT DEFAULT 2.5,
  interval INTEGER DEFAULT 0,
  repetitions INTEGER DEFAULT 0,
  last_reviewed TIMESTAMPTZ,
  next_review TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, content_id)
);

CREATE TABLE review_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content_id UUID NOT NULL,
  content_type content_type NOT NULL,
  result review_result NOT NULL,
  response_time_ms INTEGER,
  reviewed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE learning_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_type content_type NOT NULL,
  items_studied INTEGER DEFAULT 0,
  correct_count INTEGER DEFAULT 0,
  duration_seconds INTEGER DEFAULT 0,
  xp_earned INTEGER DEFAULT 0,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- ============================================================
-- GAMIFICATION DOMAIN
-- ============================================================

CREATE TABLE xp_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  source xp_source NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE streaks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_activity_date DATE
);

CREATE TABLE achievements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  xp_reward INTEGER DEFAULT 0,
  condition JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_achievements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, achievement_id)
);

-- ============================================================
-- SUBSCRIPTION DOMAIN
-- ============================================================

CREATE TABLE plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  currency TEXT DEFAULT 'INR',
  interval plan_interval NOT NULL,
  features JSONB DEFAULT '[]',
  ai_daily_limit INTEGER DEFAULT 5,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES plans(id),
  status subscription_status DEFAULT 'active',
  razorpay_customer_id TEXT,
  razorpay_subscription_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES subscriptions(id),
  amount INTEGER NOT NULL,
  currency TEXT DEFAULT 'INR',
  razorpay_payment_id TEXT,
  razorpay_order_id TEXT,
  status payment_status DEFAULT 'created',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- AI DOMAIN
-- ============================================================

CREATE TABLE ai_usage (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INTEGER DEFAULT 0,
  tokens_used INTEGER DEFAULT 0,
  UNIQUE(user_id, date)
);

CREATE TABLE ai_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  messages JSONB DEFAULT '[]',
  topic TEXT,
  jlpt_level jlpt_level DEFAULT 'N5',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ANALYTICS DOMAIN
-- ============================================================

CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_user_progress_user ON user_progress(user_id);
CREATE INDEX idx_user_progress_review ON user_progress(user_id, next_review);
CREATE INDEX idx_review_history_user ON review_history(user_id);
CREATE INDEX idx_xp_transactions_user ON xp_transactions(user_id);
CREATE INDEX idx_xp_transactions_date ON xp_transactions(user_id, created_at);
CREATE INDEX idx_ai_usage_user_date ON ai_usage(user_id, date);
CREATE INDEX idx_analytics_events_user ON analytics_events(user_id, created_at);
CREATE INDEX idx_vocab_jlpt ON vocab_master(jlpt_level);
CREATE INDEX idx_kanji_jlpt ON kanji_master(jlpt_level);
CREATE INDEX idx_grammar_jlpt ON grammar_master(jlpt_level);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Enable RLS on all user-facing tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- Users can read/write their own data
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can manage own preferences" ON user_preferences FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own progress" ON user_progress FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own review history" ON review_history FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own sessions" ON learning_sessions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own XP" ON xp_transactions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own streak" ON streaks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own achievements" ON user_achievements FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own subscription" ON subscriptions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own payments" ON payments FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own AI usage" ON ai_usage FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own AI conversations" ON ai_conversations FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own analytics" ON analytics_events FOR ALL USING (auth.uid() = user_id);

-- Master content tables are readable by everyone
ALTER TABLE vocab_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE kanji_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE grammar_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read vocab" ON vocab_master FOR SELECT USING (true);
CREATE POLICY "Anyone can read kanji" ON kanji_master FOR SELECT USING (true);
CREATE POLICY "Anyone can read grammar" ON grammar_master FOR SELECT USING (true);
CREATE POLICY "Anyone can read achievements" ON achievements FOR SELECT USING (true);
CREATE POLICY "Anyone can read plans" ON plans FOR SELECT USING (true);

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || LEFT(NEW.id::TEXT, 8)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', '')
  );

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id);

  INSERT INTO public.streaks (user_id)
  VALUES (NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Increment AI usage counter
CREATE OR REPLACE FUNCTION increment_ai_usage(p_user_id UUID, p_date DATE)
RETURNS VOID AS $$
BEGIN
  INSERT INTO ai_usage (user_id, date, request_count, tokens_used)
  VALUES (p_user_id, p_date, 1, 0)
  ON CONFLICT (user_id, date)
  DO UPDATE SET request_count = ai_usage.request_count + 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get weekly leaderboard
CREATE OR REPLACE FUNCTION get_weekly_leaderboard(p_since TIMESTAMPTZ, p_limit INTEGER)
RETURNS TABLE (
  user_id UUID,
  username TEXT,
  display_name TEXT,
  avatar_url TEXT,
  total_xp BIGINT,
  rank BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id AS user_id,
    p.username,
    p.display_name,
    p.avatar_url,
    COALESCE(SUM(x.amount), 0) AS total_xp,
    ROW_NUMBER() OVER (ORDER BY COALESCE(SUM(x.amount), 0) DESC) AS rank
  FROM profiles p
  LEFT JOIN xp_transactions x ON p.id = x.user_id AND x.created_at >= p_since
  GROUP BY p.id, p.username, p.display_name, p.avatar_url
  ORDER BY total_xp DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- SEED DATA: Default Plans
-- ============================================================

INSERT INTO plans (name, price, currency, interval, features, ai_daily_limit, is_active)
VALUES
  ('Free', 0, 'INR', 'monthly',
   '["Basic vocabulary & kanji", "Spaced repetition", "5 AI tutor questions/day", "50 reviews/day"]'::JSONB,
   5, TRUE),
  ('Pro Monthly', 499, 'INR', 'monthly',
   '["Everything in Free", "100 AI tutor questions/day", "Unlimited reviews", "JLPT mock tests", "Speaking practice", "Priority support"]'::JSONB,
   100, TRUE),
  ('Pro Yearly', 3999, 'INR', 'yearly',
   '["Everything in Pro Monthly", "2 months free", "Early access to features"]'::JSONB,
   100, TRUE);
