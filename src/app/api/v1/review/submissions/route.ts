import { reviewSubmission } from '@/lib/api/v1/core';
import { v1Dependencies } from '@/lib/api/v1/supabase';
export const runtime = 'nodejs';
export function POST(request:Request){return reviewSubmission(request,v1Dependencies)}
