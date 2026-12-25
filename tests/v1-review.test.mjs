import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
const require=createRequire(import.meta.url);
const {reviewSubmission,getPolicyStatus,getCurrentPolicies,getLevels,getDueReviews,V1Error}=require(process.env.MF_V1_COMPILED+'/core.js');
const {enforceRateLimit}=require(process.env.MF_V1_COMPILED+'/durable-rate.js');
const a='10000000-1111-4111-8111-111111111111',b='20000000-2222-4222-8222-222222222222',card='30000000-3333-4333-8333-333333333333', event='40000000-4444-4444-8444-444444444444';
const body={clientEventId:event,contentId:card,contentType:'vocabulary',result:'correct',responseTimeMs:1100};
const url='https://mindforge.test/api/v1/review/submissions';
const request=(data=body,headers={'Authorization':'Bearer android-a','Content-Type':'application/json'})=>new Request(url,{method:'POST',headers,body:typeof data==='string'?data:JSON.stringify(data)});
const valid={status:'current',required:[],accepted:[]};
function deps(overrides={}){return {authenticate:async(_r,token)=>token==='android-a'||token===null?{id:a,emailVerified:true}:token==='unverified'?{id:b,emailVerified:false}:null,rateLimit:async()=>{},policyStatus:async()=>valid,currentPolicies:async()=>[],submitReview:async(id,input)=>({id,input,reviewId:event,replayed:false}),listLevels:async()=>[],dueReviews:async()=>({items:[],dueCount:0,next:null}),...overrides}}
async function check(res,status,code){assert.equal(res.status,status);const json=await res.json();assert.equal(json.meta.apiVersion,'v1');assert.ok(json.meta.requestId);assert.equal(res.headers.get('Cache-Control'),'private, no-store');if(code)assert.equal(json.error.code,code);return json;}
test('verified web and Android resolve same authoritative user; client userId rejected',async()=>{
 const d=deps();const android=await check(await reviewSubmission(request(),d),200);const web=await check(await reviewSubmission(request(body,{'Origin':'https://mindforge.test','Content-Type':'application/json'}),d),200);
 assert.equal(android.data.id,a);assert.equal(web.data.id,a);
 await check(await reviewSubmission(request({...body,userId:b}),d),422,'VALIDATION_FAILED');
});
test('malformed bearer, unverified user, cross-origin cookie and stale policy fail closed',async()=>{
 await check(await reviewSubmission(request(body,{'Authorization':'Basic nope','Content-Type':'application/json'}),deps()),401,'AUTH_REQUIRED');
 await check(await reviewSubmission(request(body,{'Authorization':'Bearer unverified','Content-Type':'application/json'}),deps()),403,'EMAIL_NOT_VERIFIED');
 await check(await reviewSubmission(request(body,{'Origin':'https://evil.test','Content-Type':'application/json'}),deps()),403,'FORBIDDEN');
 let mutations=0;await check(await reviewSubmission(request(),deps({policyStatus:async()=>({status:'acceptance_required',required:[],accepted:[]}),submitReview:async()=>{mutations++}})),428,'POLICY_ACCEPTANCE_REQUIRED');assert.equal(mutations,0);
});
test('bounded JSON, strict types and schema errors',async()=>{
 const d=deps();
 await check(await reviewSubmission(request('not json'),d),400,'BAD_REQUEST');
 await check(await reviewSubmission(request('x'.repeat(65537)),d),413,'PAYLOAD_TOO_LARGE');
 await check(await reviewSubmission(request(body,{'Authorization':'Bearer android-a','Content-Type':'text/plain'}),d),415,'UNSUPPORTED_MEDIA_TYPE');
 for(const x of [{result:'perfect'},{contentType:'idiom'},{responseTimeMs:-1},{responseTimeMs:1.5},{sessionId:null},{clientEventId:event.toUpperCase().replace('4','X')}])await check(await reviewSubmission(request({...body,...x}),d),422,'VALIDATION_FAILED');
});
test('rate limit rejected before DB mutation; safe errors; policy status is exempt',async()=>{
 let mutation=0;
 const d=deps({rateLimit:async()=>{throw new V1Error('RATE_LIMITED',429,'Try again',undefined,{'Retry-After':'30'})},submitReview:async()=>{mutation++}});
 const r=await reviewSubmission(request(),d);assert.equal(r.headers.get('Retry-After'),'30');await check(r,429,'RATE_LIMITED');assert.equal(mutation,0);
 await check(await reviewSubmission(request(),deps({submitReview:async()=>{throw Error('not-safe-secret')}})),500,'INTERNAL_ERROR');
 const r2=await getPolicyStatus(new Request('https://mindforge.test/api/v1/policies/status',{headers:{Authorization:'Bearer android-a'}}),deps({policyStatus:async()=>({status:'configuration_pending',required:[],accepted:[]})}));assert.equal((await check(r2,200)).data.status,'configuration_pending');
 await check(await getCurrentPolicies(new Request('https://mindforge.test/api/v1/policies/current'),deps()),503,'POLICIES_NOT_PUBLISHED');
 const r3=await getLevels(new Request('https://mindforge.test/api/v1/jlpt/levels'),deps({listLevels:async()=>[{code:'N5'}]}));assert.equal((await check(r3,200)).data.levels[0].code,'N5');
});
test('durable Redis adapter enforces limit, uses atomic script and never falls back to RAM',async()=>{
 const config={url:'https://redis.example.test',token:'synthetic-token',namespace:'fixture'};
 const success=async(_url,init)=>{const cmd=JSON.parse(init.body);assert.equal(cmd[0],'EVAL');assert.match(cmd[1],/INCR/);assert.match(cmd[1],/EXPIRE/);assert.ok(!cmd[3].includes(a));return Response.json({result:[60,12]})};
 await enforceRateLimit(a,'review-submissions',{...config,fetcher:success});
 await assert.rejects(enforceRateLimit(a,'review-submissions',{...config,fetcher:async()=>Response.json({result:[61,12]})}),e=>e.status===429&&e.headers['Retry-After']==='12');
 await assert.rejects(enforceRateLimit(a,'review-submissions',{...config,fetcher:async()=>new Response(null,{status:500})}),e=>e.status===503);
 await assert.rejects(enforceRateLimit(a,'review-submissions',{...config,url:'http://bad',fetcher:success}),e=>e.status===503);
});
test('actual isolated PostgreSQL/WASM migrations: policy gate, review replay, XP, RLS and user separation',async()=>{
 const db=new PGlite({extensions:{uuid_ossp}});try{
 await db.exec(`
 CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
 CREATE SCHEMA auth; CREATE SCHEMA storage;
 CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name,'/') $$;
 `);
 await db.exec(readFileSync('supabase/migrations/001_initial_schema.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/002_cross_platform_foundation.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261225055723_v1_due_review_read_model.sql','utf8'));
 await db.query("INSERT INTO auth.users(id) VALUES ($1),($2)",[a,b]);
 await db.query("INSERT INTO public.vocab_master(id, word, reading, meaning, jlpt_level, part_of_speech, example_sentence) VALUES ($1,'読む','よむ','to read','N5','verb','本を読みます。')",[card]);
 assert.equal((await db.query("SELECT public.has_current_policy_consents($1) AS ok",[a])).rows[0].ok,false);
 // Synthetic policy activation in this disposable database only; no real policies approved/published.
 await db.exec("UPDATE public.policy_versions SET is_active=true,published_at=now(),effective_at=now()");
 await db.query("SELECT public.accept_current_policies($1,'1.0-draft','1.0-draft','web')",[a]);
 assert.equal((await db.query("SELECT public.has_current_policy_consents($1) AS ok",[a])).rows[0].ok,true);
 assert.equal((await db.query("SELECT public.has_current_policy_consents($1) AS ok",[b])).rows[0].ok,false);
 const d=deps({
   authenticate:async(_r,token)=>({id:token==='android-b'?b:a,emailVerified:true}),
   policyStatus:async(id)=>({status:(await db.query('SELECT public.has_current_policy_consents($1) AS ok',[id])).rows[0].ok?'current':'acceptance_required',required:[],accepted:[]}),
   dueReviews:async(id,q)=>(await db.query('SELECT public.get_due_review_cards($1,$2,$3,$4,$5,$6) AS result',[id,q.contentType,q.jlptLevel,q.limit,q.after?.dueAt??null,q.after?.id??null])).rows[0].result,
   submitReview:async(id,input)=>{
     try {return (await db.query('SELECT public.submit_learning_review($1,$2,$3,$4,$5,$6,$7) AS result',[id,input.contentId,input.contentType,input.result,input.clientEventId,input.responseTimeMs??null,input.sessionId??null])).rows[0].result}
     catch(e){if(e.message.includes('MF_IDEMPOTENCY_CONFLICT'))throw new V1Error('IDEMPOTENCY_CONFLICT',409,'Review event already exists');throw e}
   }
 });
 const first=await check(await reviewSubmission(request(),d),200);
 const replay=await check(await reviewSubmission(request(),d),200);
 assert.equal(first.data.xpAwarded,7);assert.equal(first.data.progress.intervalDays,1);assert.equal(first.data.streak.current,1);assert.equal(replay.data.reviewId,first.data.reviewId);assert.equal(replay.data.replayed,true);
 await check(await reviewSubmission(request({...body,result:'easy'}),d),409,'IDEMPOTENCY_CONFLICT');
 await check(await reviewSubmission(request(body,{Authorization:'Bearer android-b','Content-Type':'application/json'}),d),428,'POLICY_ACCEPTANCE_REQUIRED');
 const counts=await db.query('SELECT (SELECT count(*) FROM public.review_history) AS reviews,(SELECT count(*) FROM public.xp_transactions) AS xp,(SELECT count(*) FROM public.user_learning_progress WHERE user_id=$1) AS other_progress',[b]);
 assert.equal(Number(counts.rows[0].reviews),1);assert.equal(Number(counts.rows[0].xp),1);assert.equal(Number(counts.rows[0].other_progress),0);
 // Force the isolated clock condition; retired content must not be counted or returned.
 await db.query("UPDATE public.user_learning_progress SET next_review=now()-interval '1 day' WHERE user_id=$1",[a]);
 const nextCard='50000000-5555-4555-8555-555555555555',retired='60000000-6666-4666-8666-666666666666';
 await db.query("INSERT INTO public.vocab_master(id,word,reading,meaning,jlpt_level,is_active) VALUES ($1,'書く','かく','to write','N5',true),($2,'聞く','きく','to listen','N5',true)",[nextCard,retired]);
 await db.query("INSERT INTO public.user_learning_progress(user_id,content_id,content_type,status,next_review) VALUES ($1,$2,'vocabulary','reviewing',now()-interval '2 days'),($1,$3,'vocabulary','reviewing',now()-interval '3 days')",[a,nextCard,retired]);
 await db.query("UPDATE public.vocab_master SET is_active=false WHERE id=$1",[retired]);
 const dueReq=qs=>new Request('https://mindforge.test/api/v1/review/due?'+qs,{headers:{Authorization:'Bearer android-a'}});
 const p1=await check(await getDueReviews(dueReq('limit=1&jlptLevel=N5'),d),200);assert.equal(p1.data.dueCount,2);assert.equal(p1.data.items[0].contentId,nextCard);assert.ok(p1.meta.nextCursor);
 const p2=await check(await getDueReviews(dueReq('limit=1&jlptLevel=N5&cursor='+p1.meta.nextCursor),d),200);assert.equal(p2.data.items[0].contentId,card);assert.equal(p2.meta.nextCursor,null);
 await check(await getDueReviews(dueReq('jlptLevel=N4&cursor='+p1.meta.nextCursor),d),422,'VALIDATION_FAILED');
 const cross=await db.query('SELECT public.get_due_review_cards($1) AS result',[b]);assert.equal(cross.rows[0].result.dueCount,0);
 await db.exec('SET ROLE authenticated');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[b]);
 assert.equal((await db.query('SELECT * FROM public.user_learning_progress')).rows.length,0);
 await assert.rejects(db.query("INSERT INTO public.xp_transactions(user_id,amount,source) VALUES ($1,99999,'review')",[b]));
 await assert.rejects(db.query("SELECT public.submit_learning_review($1,$2,'vocabulary','easy',$3)",[b,card,event]));
 await assert.rejects(db.query('SELECT public.get_due_review_cards($1)',[a]));
 await db.exec('RESET ROLE');
 await db.exec('SET ROLE service_role');
 const serviceReplay=(await db.query("SELECT public.submit_learning_review($1,$2,'vocabulary','correct',$3,1100,NULL) AS result",[a,card,event])).rows[0].result;
 assert.equal(serviceReplay.replayed,true);assert.equal(serviceReplay.reviewId,first.data.reviewId);
 const serviceDue=(await db.query("SELECT public.get_due_review_cards($1) AS result",[a])).rows[0].result;
 assert.equal(serviceDue.dueCount,2);
 await db.exec('RESET ROLE');
 }finally{await db.close()}
});
