import { randomUUID, createHash } from 'node:crypto';

export type V1ErrorCode =
  | 'AUTH_REQUIRED' | 'EMAIL_NOT_VERIFIED' | 'FORBIDDEN'
  | 'BAD_REQUEST' | 'PAYLOAD_TOO_LARGE' | 'UNSUPPORTED_MEDIA_TYPE'
  | 'VALIDATION_FAILED' | 'POLICY_ACCEPTANCE_REQUIRED' | 'POLICIES_NOT_PUBLISHED'
  | 'RATE_LIMITED' | 'SERVICE_UNAVAILABLE' | 'INTERNAL_ERROR'
  | 'NOT_FOUND' | 'CONTENT_RETIRED' | 'SESSION_ALREADY_CLOSED' | 'IDEMPOTENCY_CONFLICT';

export class V1Error extends Error {
  constructor(public code: V1ErrorCode, public status: number, message: string,
    public details?: unknown, public headers: Record<string,string> = {}) { super(message); }
}
export type User = { id: string; emailVerified: boolean };
export type PolicyInfo = { type: 'terms'|'privacy'; version: string; title: string; contentUrl: string; documentSha256: string; effectiveAt: string };
export type PolicyStatus = { status: 'current'|'acceptance_required'|'configuration_pending'; required: PolicyInfo[]; accepted: {type:'terms'|'privacy';version:string;acceptedAt:string}[] };
export type ReviewInput = { clientEventId: string; contentId: string; contentType: 'vocabulary'|'kanji'|'grammar'|'sentence'; result: 'incorrect'|'hard'|'correct'|'easy'; responseTimeMs?: number; sessionId?: string };
export type DueQuery = { contentType:ReviewInput['contentType']|null; jlptLevel:'N5'|'N4'|'N3'|'N2'|'N1'|null; limit:number; after:{dueAt:string;id:string}|null };
export type DuePage = { items:unknown[]; dueCount:number; next:{dueAt:string;id:string}|null };
export type Level = { id: string; code: string; title: string; description: string|null; sortOrder: number };
export interface V1Dependencies {
  authenticate(request: Request, token: string|null): Promise<User|null>;
  rateLimit(userId: string, scope: string): Promise<void>;
  policyStatus(userId: string): Promise<PolicyStatus>;
  currentPolicies(): Promise<PolicyInfo[]>;
  submitReview(userId: string, input: ReviewInput): Promise<unknown>;
  listLevels(): Promise<Level[]>;
  dueReviews(userId:string,query:DueQuery):Promise<DuePage>;
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function issue(field:string,reason:string): never { throw new V1Error('VALIDATION_FAILED',422,'Request validation failed',[{field,reason}]); }
function isObject(v:unknown):v is Record<string,unknown>{return typeof v==='object'&&v!==null&&!Array.isArray(v);}
function uuidField(value:unknown,field:string):string{if(typeof value!=='string'||!uuid.test(value))issue(field,'invalid_uuid');return value;}
export async function boundedJson(request:Request):Promise<unknown>{
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new V1Error('UNSUPPORTED_MEDIA_TYPE',415,'Expected application/json');
  const length=request.headers.get('content-length');if(length!==null&&(/^\d+$/.test(length)?Number(length)>65536:true))throw new V1Error('PAYLOAD_TOO_LARGE',413,'Request exceeds 64 KiB');
  if(!request.body)throw new V1Error('BAD_REQUEST',400,'Missing JSON body');
  const reader=request.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0, text='';
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>65536){await reader.cancel();throw new V1Error('PAYLOAD_TOO_LARGE',413,'Request exceeds 64 KiB');}text+=decoder.decode(value,{stream:true})}text+=decoder.decode();return JSON.parse(text)}
  catch(error){if(error instanceof V1Error)throw error;throw new V1Error('BAD_REQUEST',400,'Malformed JSON body')}
  finally{reader.releaseLock()}
}
export function validateReview(input:unknown):ReviewInput{
  if(!isObject(input))issue('body','expected_object');
  const allowed=new Set(['clientEventId','contentId','contentType','result','responseTimeMs','sessionId']);
  for(const key of Object.keys(input))if(!allowed.has(key))issue('body','unknown_field');
  const {clientEventId,contentId,contentType,result,responseTimeMs,sessionId}=input;
  if(contentType!=='vocabulary'&&contentType!=='kanji'&&contentType!=='grammar'&&contentType!=='sentence')issue('contentType','invalid_enum');
  if(result!=='incorrect'&&result!=='hard'&&result!=='correct'&&result!=='easy')issue('result','invalid_enum');
  const normalized:ReviewInput={clientEventId:uuidField(clientEventId,'clientEventId'),contentId:uuidField(contentId,'contentId'),contentType,result};
  if(responseTimeMs!==undefined){if(typeof responseTimeMs!=='number'||!Number.isInteger(responseTimeMs)||responseTimeMs<0||responseTimeMs>600000)issue('responseTimeMs','invalid_integer');normalized.responseTimeMs=responseTimeMs}
  if(sessionId!==undefined)normalized.sessionId=uuidField(sessionId,'sessionId');
  return normalized;
}
async function authenticated(request:Request,deps:V1Dependencies,scope:string,policy:boolean){
  const auth=request.headers.get('authorization');let token:string|null=null;
  if(auth!==null){const match=/^Bearer ([^\s,]+)$/.exec(auth);if(!match||match[1].length>8192)throw new V1Error('AUTH_REQUIRED',401,'Invalid credentials');token=match[1]}
  // Web cookie mutations must be same-origin; native clients authenticate with bearer tokens.
  if(token===null&&!['GET','HEAD','OPTIONS'].includes(request.method)){
    const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)throw new V1Error('FORBIDDEN',403,'Cross-origin mutation rejected');
  }
  const user=await deps.authenticate(request,token);
  if(!user)throw new V1Error('AUTH_REQUIRED',401,'Authentication required');
  if(!user.emailVerified)throw new V1Error('EMAIL_NOT_VERIFIED',403,'Verify your email first');
  await deps.rateLimit(user.id,scope);
  if(policy){const state=await deps.policyStatus(user.id);if(state.status!=='current')throw new V1Error('POLICY_ACCEPTANCE_REQUIRED',428,'Current policy acceptance required', {status:state.status,required:state.required})}
  return user;
}
async function envelope(action:()=>Promise<unknown>,nextCursor?:()=>string|null):Promise<Response>{
  const meta={requestId:randomUUID(),apiVersion:'v1'};
  try {const data=await action();return Response.json({success:true,data,meta:{...meta,...(nextCursor?{nextCursor:nextCursor()}:{})}},{status:200,headers:{'Cache-Control':'private, no-store'}})}
  catch(error){const e=error instanceof V1Error?error:new V1Error('INTERNAL_ERROR',500,'Unable to complete request');return Response.json({success:false,error:{code:e.code,message:e.message,...(e.details!==undefined?{details:e.details}:{})},meta},{status:e.status,headers:{'Cache-Control':'private, no-store',...e.headers}})}
}
export function reviewSubmission(request:Request,deps:V1Dependencies){return envelope(async()=>{
  const user=await authenticated(request,deps,'review-submissions',true);
  const input=validateReview(await boundedJson(request));
  return deps.submitReview(user.id,input);
})}
export function getPolicyStatus(request:Request,deps:V1Dependencies){return envelope(async()=>{
  const user=await authenticated(request,deps,'policy-status',false);
  return deps.policyStatus(user.id);
})}
export function getCurrentPolicies(request:Request,deps:V1Dependencies){return envelope(async()=>{
  const params=new URL(request.url).searchParams;
  for(const key of params.keys())if(!['platform','locale'].includes(key)||params.getAll(key).length!==1)issue('query','unsupported_or_duplicate');
  const platform=params.get('platform');if(platform!==null&&platform!=='web'&&platform!=='android')issue('platform','invalid_enum');
  const locale=params.get('locale');if(locale!==null&&!/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(locale))issue('locale','invalid_locale');
  const policies=await deps.currentPolicies(),terms=policies.find(p=>p.type==='terms'),privacy=policies.find(p=>p.type==='privacy');
  if(!terms||!privacy)throw new V1Error('POLICIES_NOT_PUBLISHED',503,'Required policy documents are not published');
  return {policies:{terms,privacy}}
})}
export function getLevels(request:Request,deps:V1Dependencies){return envelope(async()=>{
  if(new URL(request.url).searchParams.size)issue('query','unsupported');
  return {levels:await deps.listLevels()}
})}

const ownerScope=(userId:string)=>createHash('sha256').update('review-due:'+userId).digest('hex');
export function parseDueQuery(request:Request,userId:string):DueQuery{
 const params=new URL(request.url).searchParams;
 for(const key of params.keys())if(!['contentType','jlptLevel','limit','cursor'].includes(key)||params.getAll(key).length!==1)issue('query','unsupported_or_duplicate');
 const type=params.get('contentType'),level=params.get('jlptLevel'),rawLimit=params.get('limit')??'20';
 if(type!==null&&type!=='vocabulary'&&type!=='kanji'&&type!=='grammar'&&type!=='sentence')issue('contentType','invalid_enum');
 if(level!==null&&level!=='N5'&&level!=='N4'&&level!=='N3'&&level!=='N2'&&level!=='N1')issue('jlptLevel','invalid_enum');
 if(!/^[1-9]\d{0,2}$/.test(rawLimit)||Number(rawLimit)>100)issue('limit','invalid_integer');
 const q:DueQuery={contentType:type,jlptLevel:level,limit:Number(rawLimit),after:null};
 const cursor=params.get('cursor');if(cursor!==null){
   try{
     if(cursor.length>1024||!/^[A-Za-z0-9_-]+$/.test(cursor))throw Error();
     const c=JSON.parse(Buffer.from(cursor,'base64url').toString('utf8'));
     if(c.v!==1||c.owner!==ownerScope(userId)||c.type!==type||c.level!==level||typeof c.dueAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(c.dueAt)||!Number.isFinite(Date.parse(c.dueAt))||!uuid.test(c.id))throw Error();
     q.after={dueAt:c.dueAt,id:c.id};
   }catch{issue('cursor','invalid_or_wrong_scope')}
 }
 return q;
}
export function getDueReviews(request:Request,deps:V1Dependencies){let cursor:string|null=null;return envelope(async()=>{
 const user=await authenticated(request,deps,'review-due',true),q=parseDueQuery(request,user.id),r=await deps.dueReviews(user.id,q);
 if(r.next)cursor=Buffer.from(JSON.stringify({v:1,owner:ownerScope(user.id),type:q.contentType,level:q.jlptLevel,...r.next})).toString('base64url');
 return {items:r.items,dueCount:r.dueCount};
},()=>cursor)}
