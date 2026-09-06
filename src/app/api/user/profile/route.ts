import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';

export async function GET() {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const supabase = await createClient();
  const { data: profile, error: dbError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user!.id)
    .single();

  if (dbError) {
    return errorResponse('Failed to fetch profile', 500);
  }

  return successResponse(profile);
}

export async function PATCH(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const supabase = await createClient();

  const { data: profile, error: dbError } = await supabase
    .from('profiles')
    .update({
      display_name: body.display_name,
      native_language: body.native_language,
      jlpt_level: body.jlpt_level,
      timezone: body.timezone,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user!.id)
    .select()
    .single();

  if (dbError) {
    return errorResponse('Failed to update profile', 500);
  }

  return successResponse(profile);
}
