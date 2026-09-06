import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';
import { calculateNextReview, resultToQuality } from '@/lib/srs/algorithm';
import { XP } from '@/lib/constants';

export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { contentId, type, result } = body;

  if (!contentId || !type || !result) {
    return errorResponse('Missing required fields: contentId, type, result');
  }

  const supabase = await createClient();

  // Get or create progress record
  const { data: existing } = await supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', user!.id)
    .eq('content_id', contentId)
    .single();

  const card = existing || {
    ease_factor: 2.5,
    interval: 0,
    repetitions: 0,
  };

  // Calculate next review using SRS
  const quality = resultToQuality(result);
  const srsResult = calculateNextReview(card, quality);

  // Upsert progress
  const { error: upsertError } = await supabase
    .from('user_progress')
    .upsert({
      user_id: user!.id,
      content_id: contentId,
      content_type: type,
      status: srsResult.repetitions >= 3 ? 'reviewing' : 'learning',
      ease_factor: srsResult.ease_factor,
      interval: srsResult.interval,
      repetitions: srsResult.repetitions,
      last_reviewed: new Date().toISOString(),
      next_review: srsResult.next_review.toISOString(),
    }, { onConflict: 'user_id,content_id' });

  if (upsertError) {
    return errorResponse('Failed to save progress', 500);
  }

  // Award XP
  const xpAmount = result === 'correct' || result === 'easy'
    ? XP.CORRECT_REVIEW
    : result === 'hard'
      ? XP.HARD_REVIEW
      : 0;

  if (xpAmount > 0) {
    await supabase.from('xp_transactions').insert({
      user_id: user!.id,
      amount: xpAmount,
      source: 'review',
      reference_id: contentId,
    });
  }

  // Save review history
  await supabase.from('review_history').insert({
    user_id: user!.id,
    content_id: contentId,
    content_type: type,
    result,
    reviewed_at: new Date().toISOString(),
  });

  return successResponse({
    xpEarned: xpAmount,
    nextReview: srsResult.next_review.toISOString(),
  });
}
