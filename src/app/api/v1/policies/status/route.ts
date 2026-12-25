import { getPolicyStatus } from '@/lib/api/v1/core';
import { v1Dependencies } from '@/lib/api/v1/supabase';
export const runtime = 'nodejs';
export function GET(request:Request){return getPolicyStatus(request,v1Dependencies)}
