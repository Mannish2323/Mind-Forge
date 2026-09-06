import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

export async function GET() {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const supabase = await createClient();
  const { data: streak, error: dbError } = await supabase
    .from('streaks')
    .select('*')
    .eq('user_id', user!.id)
    .single();

  if (dbError && dbError.code !== 'PGRST116') {
    return errorResponse('Failed to fetch streak', 500);
  }

  return successResponse(
    streak || { current_streak: 0, longest_streak: 0, last_activity_date: null }
  );
}
