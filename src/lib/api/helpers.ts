import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { APIResponse } from '@/lib/types';

// Standard success response
export function successResponse<T>(data: T, status = 200) {
  const response: APIResponse<T> = { success: true, data };
  return NextResponse.json(response, { status });
}

// Standard error response
export function errorResponse(message: string, status = 400) {
  const response: APIResponse = { success: false, error: message };
  return NextResponse.json(response, { status });
}

// Get authenticated user or return 401
export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, error: errorResponse('Unauthorized', 401) };
  }

  return { user, error: null };
}

// Simple in-memory rate limiter (for development; use Redis in production)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  identifier: string,
  maxRequests: number,
  windowMs: number = 86400000 // 24 hours
): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(identifier, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= maxRequests) {
    return false;
  }

  entry.count++;
  return true;
}
