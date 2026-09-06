import { NextResponse } from 'next/server';
import { verifyWebhookSignature } from '@/lib/razorpay/client';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get('x-razorpay-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  // Verify webhook signature
  const isValid = verifyWebhookSignature(body, signature);
  if (!isValid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const event = JSON.parse(body);
  const supabase = createAdminClient();

  switch (event.event) {
    case 'payment.captured': {
      const payment = event.payload.payment.entity;
      const userId = payment.notes?.user_id;
      const planId = payment.notes?.plan_id;

      if (userId && planId) {
        // Record payment
        await supabase.from('payments').insert({
          user_id: userId,
          amount: payment.amount / 100,
          currency: payment.currency,
          razorpay_payment_id: payment.id,
          razorpay_order_id: payment.order_id,
          status: 'captured',
        });

        // Activate or update subscription
        const now = new Date();
        const periodEnd = new Date();
        periodEnd.setMonth(periodEnd.getMonth() + 1); // Monthly plan

        await supabase.from('subscriptions').upsert({
          user_id: userId,
          plan_id: planId,
          status: 'active',
          razorpay_customer_id: payment.customer_id,
          current_period_start: now.toISOString(),
          current_period_end: periodEnd.toISOString(),
        }, { onConflict: 'user_id' });
      }
      break;
    }

    case 'subscription.cancelled': {
      const sub = event.payload.subscription.entity;
      const userId = sub.notes?.user_id;

      if (userId) {
        await supabase
          .from('subscriptions')
          .update({ status: 'cancelled' })
          .eq('user_id', userId);
      }
      break;
    }

    default:
      // Unhandled event type
      break;
  }

  return NextResponse.json({ received: true });
}
