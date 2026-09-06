import { SRS } from '@/lib/constants';

// ============================================================
// Spaced Repetition Algorithm (SM-2 Variant)
// ============================================================

type ReviewQuality = 0 | 1 | 2 | 3 | 4 | 5;
// 0 = complete blackout
// 1 = incorrect, remembered upon seeing answer
// 2 = incorrect, easy to recall after seeing answer
// 3 = correct, with significant difficulty
// 4 = correct, with some hesitation
// 5 = correct, perfect response

export interface SRSCard {
  ease_factor: number;
  interval: number; // in days
  repetitions: number;
}

export interface SRSResult {
  ease_factor: number;
  interval: number;
  repetitions: number;
  next_review: Date;
}

export function calculateNextReview(
  card: SRSCard,
  quality: ReviewQuality
): SRSResult {
  let { ease_factor, interval, repetitions } = card;

  if (quality >= 3) {
    // Correct response
    if (repetitions === 0) {
      interval = SRS.INITIAL_INTERVAL;
    } else if (repetitions === 1) {
      interval = SRS.GRADUATING_INTERVAL;
    } else {
      interval = Math.round(interval * ease_factor);
    }
    repetitions += 1;
  } else {
    // Incorrect response — reset
    repetitions = 0;
    interval = SRS.INITIAL_INTERVAL;
  }

  // Update ease factor
  ease_factor =
    ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  ease_factor = Math.max(ease_factor, SRS.MIN_EASE_FACTOR);

  // Calculate next review date
  const next_review = new Date();
  next_review.setDate(next_review.getDate() + interval);

  return {
    ease_factor,
    interval,
    repetitions,
    next_review,
  };
}

// Map user result to SM-2 quality
export function resultToQuality(
  result: 'correct' | 'incorrect' | 'hard' | 'easy'
): ReviewQuality {
  switch (result) {
    case 'easy': return 5;
    case 'correct': return 4;
    case 'hard': return 3;
    case 'incorrect': return 1;
  }
}
