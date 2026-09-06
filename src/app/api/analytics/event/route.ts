import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { event, properties } = body;

  if (!event) {
    return errorResponse('Missing required field: event');
  }

  // TODO: Store analytics events or forward to analytics service
  const supabase = await createClient();
  await supabase.from('analytics_events').insert({
    user_id: user!.id,
    event_name: event,
    properties: properties || {},
    created_at: new Date().toISOString(),
  });

  return successResponse({ tracked: true });
}
