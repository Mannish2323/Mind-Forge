import { createClient as createSdkClient } from '@supabase/supabase-js';
import { createClient as createCookieClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { V1Error, type PolicyInfo, type PolicyStatus, type V1Dependencies, type ReviewInput, type DuePage } from './core';
import { enforceRateLimit } from './durable-rate';

type PolicyRow={id:string;policy_type:'terms'|'privacy';version:string;title:string;document_path:string;document_sha256:string;effective_at:string};
const policyColumns='id,policy_type,version,title,document_path,document_sha256,effective_at';
const masters={ vocabulary:'vocab_master', kanji:'kanji_master', grammar:'grammar_master', sentence:'sentences_master' } as const;
const unavailable=()=>new V1Error('SERVICE_UNAVAILABLE',503,'Learning service temporarily unavailable');
function configuredEnv(value:string|undefined):string{
 if(!value||value.includes('placeholder')||value.startsWith('your_'))throw unavailable();return value;
}
function publicClient(){return createSdkClient(configuredEnv(process.env.NEXT_PUBLIC_SUPABASE_URL),configuredEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),{auth:{autoRefreshToken:false,persistSession:false}})}
function adminClient(){configuredEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);configuredEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);return createAdminClient()}
function publicPolicy(row:PolicyRow):PolicyInfo{
 if(!/^\/(?!\/)[a-zA-Z0-9/_-]+$/.test(row.document_path)||!row.effective_at)throw unavailable();
 return {type:row.policy_type,version:row.version,title:row.title,contentUrl:row.document_path,documentSha256:row.document_sha256,effectiveAt:row.effective_at};
}
async function requiredPolicies(client:ReturnType<typeof publicClient>):Promise<PolicyRow[]>{
 const {data,error}=await client.from('policy_versions').select(policyColumns).eq('is_active',true).eq('requires_acceptance',true).order('policy_type');
 if(error)throw unavailable();return (data??[]) as PolicyRow[];
}
async function reviewError(error:{message:string;code?:string},userId:string,input:ReviewInput,client:ReturnType<typeof adminClient>):Promise<never>{
 switch(error.message){
   case 'MF_IDEMPOTENCY_CONFLICT': throw new V1Error('IDEMPOTENCY_CONFLICT',409,'Review event already exists with different data');
   case 'MF_VALIDATION_FAILED':
   case 'MF_UNSUPPORTED_CONTENT_TYPE': throw new V1Error('VALIDATION_FAILED',422,'Request validation failed');
   case 'MF_CONTENT_NOT_FOUND_OR_RETIRED': {
     const {data,error:queryError}=await client.from(masters[input.contentType]).select('id,is_active').eq('id',input.contentId).maybeSingle();
     if(queryError)throw unavailable();
     if(data?.is_active===false)throw new V1Error('CONTENT_RETIRED',410,'Learning content has been retired');
     throw new V1Error('NOT_FOUND',404,'Learning content not found');
   }
   case 'MF_SESSION_NOT_FOUND_OR_CLOSED': {
     const {data,error:queryError}=await client.from('learning_sessions').select('id,status,ended_at').eq('user_id',userId).eq('id',input.sessionId!).maybeSingle();
     if(queryError)throw unavailable();
     if(data&&(data.status!=='open'||data.ended_at))throw new V1Error('SESSION_ALREADY_CLOSED',409,'Learning session already closed');
     throw new V1Error('NOT_FOUND',404,'Learning session not found');
   }
   default: throw unavailable();
 }
}
export const v1Dependencies:V1Dependencies={
 async authenticate(_request,token){
   configuredEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);configuredEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
   const client=token!==null?publicClient():await createCookieClient();
   const {data:{user},error}=token!==null?await client.auth.getUser(token):await client.auth.getUser();
   if(error){if(error.name==='AuthSessionMissingError'||error.status===400||error.status===401||error.status===403)return null;throw unavailable()}
   return user?{id:user.id,emailVerified:Boolean(user.email_confirmed_at)}:null;
 },
 rateLimit: (id,scope)=>enforceRateLimit(id,scope),
 async currentPolicies(){return (await requiredPolicies(publicClient())).map(publicPolicy)},
 async policyStatus(userId){
   const admin=adminClient(),required=await requiredPolicies(admin);
   const policies=required.map(publicPolicy);
   if(!required.some(r=>r.policy_type==='terms')||!required.some(r=>r.policy_type==='privacy'))return {status:'configuration_pending',required:policies,accepted:[]};
   const {data,error}=await admin.from('policy_consents').select('policy_version_id,document_sha256,accepted_at').eq('user_id',userId).in('policy_version_id',required.map(r=>r.id));
   if(error)throw unavailable();
   const accepted:PolicyStatus['accepted']=[];
   for(const row of required){const matching=data?.find(c=>c.policy_version_id===row.id&&c.document_sha256===row.document_sha256);if(matching)accepted.push({type:row.policy_type,version:row.version,acceptedAt:matching.accepted_at})}
   const check=await admin.rpc('has_current_policy_consents',{p_user_id:userId});
   if(check.error)throw unavailable();
   return {status:accepted.length===2&&check.data===true?'current':'acceptance_required',required:policies,accepted};
 },
 async submitReview(userId,input){
   const admin=adminClient();
   // Defense in depth: re-check policy immediately before the DB mutation; never trust a client ID.
   const gate=await admin.rpc('has_current_policy_consents',{p_user_id:userId});
   if(gate.error)throw unavailable();
   if(gate.data!==true)throw new V1Error('POLICY_ACCEPTANCE_REQUIRED',428,'Current policy acceptance required',{status:'acceptance_required',required:(await requiredPolicies(admin)).map(publicPolicy)});
   const {data,error}=await admin.rpc('submit_learning_review',{p_user_id:userId,p_content_id:input.contentId,p_content_type:input.contentType,p_result:input.result,p_client_event_id:input.clientEventId,p_response_time_ms:input.responseTimeMs??null,p_session_id:input.sessionId??null});
   if(error)return reviewError(error,userId,input,admin);
   if(!data||typeof data!=='object')throw unavailable();return data;
 },
 async dueReviews(userId,q){
   const {data,error}=await adminClient().rpc('get_due_review_cards',{p_user_id:userId,p_content_type:q.contentType,p_jlpt_level:q.jlptLevel,p_limit:q.limit,p_after_due:q.after?.dueAt??null,p_after_id:q.after?.id??null});
   if(error||!data||!Array.isArray(data.items)||!Number.isSafeInteger(data.dueCount)||data.dueCount<0)throw unavailable();
   return data as DuePage;
 },
 async listLevels(){
   const {data,error}=await publicClient().from('jlpt_levels').select('id,code,title,description,sort_order').eq('is_active',true).order('sort_order');
   if(error)throw unavailable();return (data??[]).map(r=>({id:r.id,code:r.code,title:r.title,description:r.description,sortOrder:r.sort_order}));
 }
};
