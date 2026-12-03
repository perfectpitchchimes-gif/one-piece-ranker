import {cp,mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const scratch=await mkdtemp(join(tmpdir(),'ranker-regression-'));
try {
 await cp(join(root,'qa'),scratch,{recursive:true});
 await cp(join(root,'public'),join(scratch,'dist'),{recursive:true});
 const tests=(await readdir(join(scratch,'test'))).filter(n=>/\.test\.(?:mjs|cjs)$/.test(n)).map(n=>join('test',n));
 const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['--test',...tests],{cwd:scratch,stdio:'inherit'});child.on('error',reject);child.on('exit',resolve);});
 if(code!==0)process.exitCode=code||1;
} finally {await rm(scratch,{recursive:true,force:true});}
