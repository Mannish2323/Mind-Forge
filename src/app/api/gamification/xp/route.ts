import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

export async function GET() {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const supabase = await createClient();

  // Total XP
  const { data: xpData, error: xpError } = await supabase
    .from('xp_transactions')
    .select('amount')
    .eq('user_id', user!.id);

  if (xpError) {
    return errorResponse('Failed to fetch XP', 500);
  }

  const totalXP = xpData?.reduce((sum, t) => sum + t.amount, 0) || 0;

  // Today's XP
  const today = new Date().toISOString().split('T')[0];
  const { data: todayData } = await supabase
    .from('xp_transactions')
    .select('amount')
    .eq('user_id', user!.id)
    .gte('created_at', `${today}T00:00:00Z`);

  const todayXP = todayData?.reduce((sum, t) => sum + t.amount, 0) || 0;

  return successResponse({ totalXP, todayXP });
}
