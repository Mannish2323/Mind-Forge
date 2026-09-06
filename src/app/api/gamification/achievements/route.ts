import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

export async function GET() {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const supabase = await createClient();

  // Get all achievements with user's unlock status
  const { data: achievements, error: achError } = await supabase
    .from('achievements')
    .select(`
      *,
      user_achievements!left(
        unlocked_at
      )
    `)
    .eq('user_achievements.user_id', user!.id);

  if (achError) {
    return errorResponse('Failed to fetch achievements', 500);
  }

  return successResponse(achievements);
}
