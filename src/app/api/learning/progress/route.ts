import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

export async function GET(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const contentType = searchParams.get('type'); // vocabulary, kanji, grammar

  const supabase = await createClient();
  let query = supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', user!.id);

  if (contentType) {
    query = query.eq('content_type', contentType);
  }

  const { data, error: dbError } = await query;

  if (dbError) {
    return errorResponse('Failed to fetch progress', 500);
  }

  return successResponse(data);
}
