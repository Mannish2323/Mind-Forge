import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse } from '@/lib/api/helpers';

export async function GET() {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const supabase = await createClient();

  // Get top 50 users by XP (this week)
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const { data, error: dbError } = await supabase
    .rpc('get_weekly_leaderboard', {
      p_since: weekAgo.toISOString(),
      p_limit: 50,
    });

  if (dbError) {
    // Fallback: return empty leaderboard if RPC not set up
    return successResponse({ leaderboard: [], user_rank: null });
  }

  return successResponse({
    leaderboard: data || [],
    user_id: user!.id,
  });
}
