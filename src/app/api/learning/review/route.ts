import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

// GET — Fetch due review cards for today
export async function GET() {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const supabase = await createClient();
  const now = new Date().toISOString();

  const { data, error: dbError } = await supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', user!.id)
    .lte('next_review', now)
    .in('status', ['learning', 'reviewing'])
    .order('next_review', { ascending: true })
    .limit(50);

  if (dbError) {
    return errorResponse('Failed to fetch review cards', 500);
  }

  return successResponse({
    cards: data || [],
    totalDue: data?.length || 0,
  });
}
