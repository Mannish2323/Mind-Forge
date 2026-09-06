// ============================================================
// MindForge — Shared TypeScript Types
// ============================================================

// --- User Domain ---
export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  native_language: string;
  jlpt_level: JLPTLevel;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  daily_goal: number;
  notification_enabled: boolean;
  theme: 'light' | 'dark' | 'system';
  study_reminder_time: string | null;
}

// --- Learning Domain ---
export type JLPTLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type ContentType = 'vocabulary' | 'kanji' | 'grammar' | 'sentence' | 'idiom' | 'proverb';

export interface VocabItem {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  jlpt_level: JLPTLevel;
  part_of_speech: string;
  example_sentence: string | null;
  audio_url: string | null;
}

export interface KanjiItem {
  id: string;
  character: string;
  onyomi: string[];
  kunyomi: string[];
  meaning: string;
  stroke_count: number;
  jlpt_level: JLPTLevel;
  radical: string | null;
}

export interface GrammarItem {
  id: string;
  pattern: string;
  meaning: string;
  jlpt_level: JLPTLevel;
  explanation: string;
  examples: { japanese: string; english: string }[];
}

// --- Progress Domain ---
export type ProgressStatus = 'new' | 'learning' | 'reviewing' | 'mastered';

export interface UserProgress {
  id: string;
  user_id: string;
  content_id: string;
  content_type: ContentType;
  status: ProgressStatus;
  ease_factor: number;
  interval: number;
  repetitions: number;
  last_reviewed: string | null;
  next_review: string | null;
}

export interface ReviewResult {
  content_id: string;
  content_type: ContentType;
  result: 'correct' | 'incorrect' | 'hard' | 'easy';
  response_time_ms: number;
}

export interface LearningSession {
  id: string;
  user_id: string;
  session_type: ContentType;
  items_studied: number;
  correct_count: number;
  duration_seconds: number;
  xp_earned: number;
  started_at: string;
  ended_at: string | null;
}

// --- Gamification Domain ---
export type XPSource = 'review' | 'lesson' | 'streak_bonus' | 'achievement' | 'daily_goal';

export interface XPTransaction {
  id: string;
  user_id: string;
  amount: number;
  source: XPSource;
  reference_id: string | null;
  created_at: string;
}

export interface Streak {
  id: string;
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_activity_date: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp_reward: number;
  condition: Record<string, unknown>;
}

// --- Subscription Domain ---
export type PlanInterval = 'monthly' | 'yearly' | 'lifetime';
export type SubscriptionStatus = 'active' | 'cancelled' | 'past_due' | 'expired' | 'trialing';

export interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  interval: PlanInterval;
  features: string[];
  ai_daily_limit: number;
  is_active: boolean;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  razorpay_customer_id: string | null;
  razorpay_subscription_id: string | null;
  current_period_start: string;
  current_period_end: string;
}

// --- AI Domain ---
export interface AIUsage {
  id: string;
  user_id: string;
  date: string;
  request_count: number;
  tokens_used: number;
}

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AIConversation {
  id: string;
  user_id: string;
  messages: AIMessage[];
  topic: string | null;
  jlpt_level: JLPTLevel;
  created_at: string;
}

// --- API Response Types ---
export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> extends APIResponse<T[]> {
  total: number;
  page: number;
  limit: number;
}
