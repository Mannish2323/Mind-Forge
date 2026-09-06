import { getAuthenticatedUser, successResponse, errorResponse } from '@/lib/api/helpers';
import { verifyPaymentSignature } from '@/lib/razorpay/client';

export async function POST(request: Request) {
  const { user, error } = await getAuthenticatedUser();
  if (error) return error;

  const body = await request.json();
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return errorResponse('Missing payment verification fields');
  }

  const isValid = verifyPaymentSignature({
    order_id: razorpay_order_id,
    payment_id: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!isValid) {
    return errorResponse('Invalid payment signature', 400);
  }

  // Note: Final subscription activation happens via webhook
  // This is just client-side confirmation
  return successResponse({
    verified: true,
    message: 'Payment verified. Subscription will be activated shortly.',
    user_id: user!.id,
  });
}
