import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.MF_UI_TEST_URL||'http://127.0.0.1:3124';
const testUrl=new URL(base);if(testUrl.protocol!=='http:'||!['localhost','127.0.0.1'].includes(testUrl.hostname)||testUrl.username||testUrl.password||testUrl.pathname!=='/'||testUrl.search||testUrl.hash||!testUrl.port) throw Error('Local test server only');
const args=process.env.CHROMIUM_ARGS_JSON?JSON.parse(process.env.CHROMIUM_ARGS_JSON):[];
const options={headless:true,args,...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN}:{})};
const browser=await chromium.launch(options);
const meta={apiVersion:'v1',requestId:'10000000-1111-4111-8111-111111111111',nextCursor:null};
const card={progressId:'20000000-2222-4222-8222-222222222222',contentId:'30000000-3333-4333-8333-333333333333',contentType:'vocabulary',jlptLevel:'N5',card:{front:'読む',reading:'よむ',meaning:'to read',exampleSentence:'本を読みます。'},progress:{nextReview:'2026-12-25T00:00:00Z',revision:1,repetitions:1}};
const success=data=>({success:true,data,meta}),error=(code,details)=>({success:false,error:{code,message:'fixture',details},meta});
const json=(r,status,data)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
let state='service',posted=[];
await p.route('**/api/v1/review/due?*',r=>{
 if(state==='service')return json(r,503,error('SERVICE_UNAVAILABLE'));
 if(state==='policy-config')return json(r,428,error('POLICY_ACCEPTANCE_REQUIRED',{status:'configuration_pending'}));
 if(state==='policy-accept')return json(r,428,error('POLICY_ACCEPTANCE_REQUIRED',{status:'acceptance_required'}));
 if(state==='auth')return json(r,401,error('AUTH_REQUIRED'));
 if(state==='zero')return json(r,200,success({items:[],dueCount:0}));
 return json(r,200,success({items:[card],dueCount:1}));
});
await p.route('**/api/v1/review/submissions',r=>{posted.push(r.request().postDataJSON());if(posted.length===1)return json(r,503,error('SERVICE_UNAVAILABLE'));state='zero';return json(r,200,success({reviewId:'40000000-4444-4444-8444-444444444444',xpAwarded:7,progress:{nextReview:'2026-12-26T05:00:00Z'},replayed:false}))});
async function open(path){await p.goto(base+path,{waitUntil:'networkidle',timeout:90000});await p.addStyleTag({content:'nextjs-portal{display:none!important}'})}
async function heading(name){await p.getByRole('heading',{name,exact:true}).waitFor({timeout:90000})}
try{
 for(const [mode,title] of [['service','Reviews unavailable'],['policy-config','Review service not ready'],['policy-accept','Policy acceptance required'],['auth','Sign in to review'],['zero','All caught up!']]){
  state=mode;await open('/ui-review-fixture/review');await heading(title);if(mode!=='zero')assert.equal(await p.getByRole('heading',{name:'All caught up!'}).count(),0);
 }
 console.log('PASS review loading/error/consent/auth versus verified zero');
 state='active';await open('/ui-review-fixture/review');await p.getByRole('button',{name:'Reveal answer'}).click();await p.getByRole('button',{name:'Good Remembered'}).click();await p.getByRole('button',{name:'Retry saved attempt'}).waitFor();
 // Reload after uncertain response; same event and payload must survive in the tab's session.
 await p.reload({waitUntil:'networkidle'});await p.getByRole('button',{name:'Retry saved attempt'}).click();await heading('All caught up!');assert.equal(posted.length,2);assert.deepEqual(posted[0],posted[1]);await p.getByText('Review saved.',{exact:false}).waitFor();
 console.log('PASS retry reuses exact event and payload after page reload; success and true zero');
 await open('/ui-review-fixture/practice');await heading('Kana notebook');assert.equal(await p.getByRole('button',{name:'Next',exact:true}).isDisabled(),true);
 await p.getByRole('button',{name:'B. a',exact:true}).click();await p.getByText('Correct!',{exact:true}).waitFor();await p.getByRole('button',{name:'Next',exact:true}).click();await p.getByRole('button',{name:'A. i',exact:true}).click();await p.getByText('Correct!',{exact:true}).waitFor();console.log('PASS local answer grading and next navigation');
 const canvas=p.locator('canvas');await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();assert.ok(box);
 const slider=p.getByRole('slider',{name:'Brush width'});await slider.fill('4');
 async function draw(y){await canvas.evaluate(c=>c.scrollIntoView({block:'center',behavior:'instant'}));const b=await canvas.boundingBox();await p.mouse.move(b.x+b.width*.2,b.y+b.height*y);await p.mouse.down();await p.mouse.move(b.x+b.width*.8,b.y+b.height*y,{steps:10});await p.mouse.up()}
 await draw(.26);await p.getByText('1 strokes on this sheet.',{exact:false}).waitFor();await slider.fill('20');await draw(.70);await p.getByText('2 strokes on this sheet.',{exact:false}).waitFor();
 const counts=()=>canvas.evaluate(c=>{const ctx=c.getContext('2d');const n=(y)=>{let count=0;for(let i=y-20;i<=y+20;i++)if(ctx.getImageData(200,i,1,1).data[3]>10)count++;return count};return [n(104),n(280)]});
 let [fine,thick]=await counts();assert.ok(fine>0&&thick>fine*2,`fine=${fine}, thick=${thick}`);
 await p.getByRole('button',{name:'Undo',exact:true}).click();let [remain,removed]=await counts();assert.equal(remain,fine);assert.equal(removed,0);console.log('PASS handwriting width '+fine+' vs '+thick+' pixels, undo preserves fine stroke');
 await open('/login');assert.equal(await p.getByRole('button',{name:'Sign in',exact:true}).isDisabled(),true);console.log('PASS unavailable auth has honest disabled submit');
 assert.deepEqual(errors,[]);console.log('PASS browser JS errors: 0');
}finally{await browser.close()}
