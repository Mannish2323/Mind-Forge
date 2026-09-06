import { getAuthenticatedUser, successResponse, errorResponse, checkRateLimit } from '@/lib/api/helpers';
import { generateAIResponse } from '@/lib/ai/client';
import { PLAN_LIMITS } from '@/lib/constants';
import type { JLPTLevel } from '@/lib/types';

export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { term, type, level } = body as {
    term: string;
    type: 'vocabulary' | 'kanji' | 'grammar';
    level: JLPTLevel;
  };

  if (!term || !type || !level) {
    return errorResponse('Missing required fields: term, type, level');
  }

  const dailyLimit = PLAN_LIMITS.free.ai_daily_requests;
  const rateLimitKey = `ai:${user!.id}`;
  if (!checkRateLimit(rateLimitKey, dailyLimit)) {
    return errorResponse('Daily AI limit reached', 429);
  }

  try {
    const prompt = `Explain the ${type} "${term}" for a JLPT ${level} student. Include meaning, usage, example sentences, and any common mistakes.`;
    const response = await generateAIResponse({ message: prompt, level });
    return successResponse(response);
  } catch {
    return errorResponse('AI service unavailable', 503);
  }
}
