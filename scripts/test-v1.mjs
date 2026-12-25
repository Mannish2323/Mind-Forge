import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const out=mkdtempSync(join(tmpdir(),'mindforge-v1-'));
try{
 const compile=spawnSync(process.execPath,['node_modules/typescript/bin/tsc','src/lib/api/v1/core.ts','src/lib/api/v1/durable-rate.ts','--module','commonjs','--target','es2022','--moduleResolution','node','--strict','--skipLibCheck','--outDir',out],{stdio:'inherit'});
 if(compile.status!==0){process.exitCode=compile.status??1;}else{
 const tests=spawnSync(process.execPath,['--test','tests/v1-review.test.mjs'],{stdio:'inherit',env:{...process.env,MF_V1_COMPILED:out}});process.exitCode=tests.status??1;}
}finally{rmSync(out,{recursive:true,force:true})}
