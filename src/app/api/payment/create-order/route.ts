import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';
import { getRazorpayInstance } from '@/lib/razorpay/client';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { planId } = body;

  if (!planId) {
    return errorResponse('Missing required field: planId');
  }

  // Fetch plan details
  const supabase = await createClient();
  const { data: plan, error: planError } = await supabase
    .from('plans')
    .select('*')
    .eq('id', planId)
    .eq('is_active', true)
    .single();

  if (planError || !plan) {
    return errorResponse('Invalid plan', 404);
  }

  try {
    const razorpay = getRazorpayInstance();
    const order = await razorpay.orders.create({
      amount: plan.price * 100, // Razorpay expects paisa
      currency: plan.currency || 'INR',
      receipt: `mindforge_${user!.id}_${Date.now()}`,
      notes: {
        user_id: user!.id,
        plan_id: planId,
      },
    });

    return successResponse({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch {
    return errorResponse('Failed to create payment order', 500);
  }
}
