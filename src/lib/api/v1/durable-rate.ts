import { createHash } from 'node:crypto';
import { V1Error } from './core';
const script="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return {n,redis.call('TTL',KEYS[1])}";
type Config={url?:string;token?:string;namespace?:string;fetcher?:typeof fetch};
export async function enforceRateLimit(userId:string,scope:string,config:Config={}):Promise<void>{
 const url=config.url??process.env.RATE_LIMIT_STORE_URL, token=config.token??process.env.RATE_LIMIT_STORE_TOKEN;
 const namespace=config.namespace??process.env.RATE_LIMIT_NAMESPACE;
 if(!url||!token||!namespace||!/^https:\/\//.test(url)||url.includes('your_')||token.includes('your_')||!/^[-a-zA-Z0-9_]{1,64}$/.test(namespace))throw new V1Error('SERVICE_UNAVAILABLE',503,'Rate-limit store not configured');
 const key='mindforge:v1:'+namespace+':'+scope+':'+createHash('sha256').update(userId).digest('hex');
 let result:unknown;
 try{
   const r=await (config.fetcher??fetch)(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(['EVAL',script,1,key,60]),cache:'no-store',signal:AbortSignal.timeout(3500)});
   if(!r.ok)throw Error();result=(await r.json()).result;
 }catch{throw new V1Error('SERVICE_UNAVAILABLE',503,'Rate-limit store unavailable')}
 if(!Array.isArray(result)||result.length!==2||!Number.isInteger(result[0])||result[0]<1||!Number.isInteger(result[1])||result[1]<0)throw new V1Error('SERVICE_UNAVAILABLE',503,'Rate-limit store unavailable');
 if(result[0]>60)throw new V1Error('RATE_LIMITED',429,'Try again shortly',undefined,{'Retry-After':String(Math.max(1,result[1]))});
}
