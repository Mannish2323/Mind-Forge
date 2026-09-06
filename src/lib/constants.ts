// ============================================================
// MindForge — Constants
// ============================================================

import type { JLPTLevel } from './types';

// --- XP Values ---
export const XP = {
  CORRECT_REVIEW: 10,
  HARD_REVIEW: 5,
  LESSON_COMPLETE: 15,
  STREAK_BONUS_PER_DAY: 5,
  DAILY_GOAL_BONUS: 25,
  ACHIEVEMENT_BONUS: 50,
} as const;

// --- SRS Defaults ---
export const SRS = {
  INITIAL_EASE_FACTOR: 2.5,
  MIN_EASE_FACTOR: 1.3,
  INITIAL_INTERVAL: 1, // days
  GRADUATING_INTERVAL: 6, // days
  EASY_BONUS: 1.3,
} as const;

// --- Plan Limits ---
export const PLAN_LIMITS = {
  free: {
    ai_daily_requests: 5,
    max_reviews_per_day: 50,
  },
  pro: {
    ai_daily_requests: 100,
    max_reviews_per_day: Infinity,
  },
} as const;

// --- JLPT Level Config ---
export const JLPT_LEVELS: { level: JLPTLevel; label: string; color: string }[] = [
  { level: 'N5', label: 'Beginner', color: '#4CAF50' },
  { level: 'N4', label: 'Elementary', color: '#2196F3' },
  { level: 'N3', label: 'Intermediate', color: '#FF9800' },
  { level: 'N2', label: 'Advanced', color: '#9C27B0' },
  { level: 'N1', label: 'Expert', color: '#F44336' },
];

// --- App Metadata ---
export const APP = {
  name: 'MindForge',
  description: 'Master Japanese with AI-powered learning',
  url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
} as const;

// --- Routes ---
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  DASHBOARD: '/dashboard',
  LEARN: '/learn',
  VOCABULARY: '/learn/vocabulary',
  KANJI: '/learn/kanji',
  GRAMMAR: '/learn/grammar',
  JLPT: '/learn/jlpt',
  REVIEW: '/review',
  PROFILE: '/profile',
  PRICING: '/pricing',
} as const;

// --- Protected routes that require auth ---
export const PROTECTED_ROUTES = [
  '/dashboard',
  '/learn',
  '/review',
  '/profile',
] as const;

// --- Public routes that shouldn't redirect when logged in ---
export const AUTH_ROUTES = [
  '/login',
  '/signup',
  '/forgot-password',
] as const;
