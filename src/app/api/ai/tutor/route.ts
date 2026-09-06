import { getAuthenticatedUser, successResponse, errorResponse, checkRateLimit } from '@/lib/api/helpers';
import { generateAIResponse } from '@/lib/ai/client';
import { createClient } from '@/lib/supabase/server';
import { PLAN_LIMITS } from '@/lib/constants';
import type { JLPTLevel } from '@/lib/types';

export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { message, level } = body as { message: string; level: JLPTLevel };

  if (!message || !level) {
    return errorResponse('Missing required fields: message, level');
  }

  // Check subscription and rate limit
  const supabase = await createClient();
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('*, plans(*)')
    .eq('user_id', user!.id)
    .eq('status', 'active')
    .single();

  const dailyLimit = subscription
    ? PLAN_LIMITS.pro.ai_daily_requests
    : PLAN_LIMITS.free.ai_daily_requests;

  const rateLimitKey = `ai:${user!.id}`;
  if (!checkRateLimit(rateLimitKey, dailyLimit)) {
    return errorResponse(
      `Daily AI limit reached (${dailyLimit} requests). Upgrade to Pro for more.`,
      429
    );
  }

  try {
    const aiResponse = await generateAIResponse({ message, level });

    // Track AI usage
    const today = new Date().toISOString().split('T')[0];
    await supabase.rpc('increment_ai_usage', {
      p_user_id: user!.id,
      p_date: today,
    });

    return successResponse(aiResponse);
  } catch {
    return errorResponse('AI service unavailable', 503);
  }
}
