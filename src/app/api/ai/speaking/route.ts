import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

// Speaking practice endpoint — placeholder for future implementation
export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { text, level } = body;

  if (!text || !level) {
    return errorResponse('Missing required fields: text, level');
  }

  // TODO: Integrate speech-to-text and pronunciation scoring
  return successResponse({
    message: 'Speaking practice coming soon',
    user_id: user!.id,
  });
}
