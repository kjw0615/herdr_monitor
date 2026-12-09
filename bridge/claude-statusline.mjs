import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {defaultCacheDir} from './usage.mjs';

// 공식 statusLine JSON에서 five_hour/seven_day의 used_percentage·resets_at만 추린다.
export function extractRateLimits(input){
 const rl=input&&typeof input==='object'&&input.rate_limits;
 if(!rl||typeof rl!=='object')return null;
 const out={};
 for(const key of ['five_hour','seven_day']){
  const w=rl[key];
  if(!w||typeof w!=='object'||!Number.isFinite(w.used_percentage))continue;
  out[key]={used_percentage:w.used_percentage};
  if(Number.isFinite(w.resets_at))out[key].resets_at=w.resets_at;
 }
 return Object.keys(out).length?out:null;
}
export function formatStatus(limits){
 if(!limits)return '사용량 미확인';
 const left=w=>Math.max(0,Math.min(100,Math.round(100-w.used_percentage)))+'%';
 const parts=[];
 if(limits.five_hour)parts.push('5h '+left(limits.five_hour));
 if(limits.seven_day)parts.push('주간 '+left(limits.seven_day));
 return parts.join(' · ')+' 남음';
}
export async function writeCache(limits,dir=defaultCacheDir(),now=Date.now()){
 await mkdir(dir,{recursive:true});
 const file=path.join(dir,'claude-usage.json'),tmp=file+'.'+process.pid+'.tmp';
 try{let previous={};try{previous=JSON.parse(await readFile(file,'utf8'))}catch{}
  const merged={};for(const key of ['five_hour','seven_day']){const old=previous.rate_limits?.[key];if(old&&Number.isFinite(old.used_percentage)){merged[key]={used_percentage:old.used_percentage,observedAt:Number(old.observedAt)||Number(previous.observedAt)||0};if(Number.isFinite(old.resets_at))merged[key].resets_at=old.resets_at}if(limits[key]&&now>=(merged[key]?.observedAt||0))merged[key]={...limits[key],observedAt:now}}
  await writeFile(tmp,JSON.stringify({observedAt:Math.max(...Object.values(merged).map(w=>w.observedAt)),rate_limits:merged}));await rename(tmp,file)}
 catch(e){try{await unlink(tmp)}catch{}throw e}
}
async function readStdin(){let s='';process.stdin.setEncoding('utf8');for await(const c of process.stdin)s+=c;return s}
async function main(){
 let input=null;try{input=JSON.parse(await readStdin())}catch{}
 const limits=extractRateLimits(input);
 // Missing windows preserve earlier observations; no absent data is inferred.
 if(limits){try{await writeCache(limits,process.env.SESSION_DESK_USAGE_DIR||undefined)}catch{}}
 process.stdout.write(formatStatus(limits)+'\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main();
