import {execFile,spawn} from 'node:child_process';
import {mkdir,open,readFile,rename,stat,unlink,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {mergeUsage} from './usage-state.mjs';

const exec=promisify(execFile);
export const QUOTA_TTL_MS=5*60*1000;

export const CODEX_TIMEOUT_MS=15000;
export function defaultCacheDir(){
 if(process.env.SESSION_DESK_USAGE_DIR)return process.env.SESSION_DESK_USAGE_DIR;
 const base=process.env.LOCALAPPDATA||path.join(os.homedir(),'AppData','Local');
 return path.join(base,'SessionDesk','usage');
}
const clampPct=n=>Math.max(0,Math.min(100,Math.round(n*10)/10));
export function windowLabel(mins,fallback){
 if(mins===300)return '5h';
 if(mins===10080)return '주간';
 if(Number.isFinite(mins)&&mins>0)return mins%1440===0?(mins/1440)+'d':mins%60===0?(mins/60)+'h':mins+'m';
 return fallback;
}
const AGY_SRC='Antigravity statusLine quota';
const AGY_BUCKETS=[['gemini-5h','5h'],['gemini-weekly','주간']];
const CODEX_SRC='codex app-server account/rateLimits/read';
const unknown=(source,error,observedAt=Date.now())=>({source,observedAt,windows:[],error});

// account/rateLimits/read 응답에서 비율 필드만 추린다(크레딧·플랜·ID 등은 버린다).
export function parseCodexRateLimits(result,observedAt=Date.now()){
 const rl=result&&((result.rateLimitsByLimitId&&result.rateLimitsByLimitId.codex)||result.rateLimits);
 if(!rl||typeof rl!=='object')return unknown(CODEX_SRC,'응답에 한도 정보가 없습니다 (미확인)',observedAt);
 const windows=[];
 for(const [key,fb] of [['primary','5h'],['secondary','주간']]){
  const w=rl[key];if(!w||!Number.isFinite(w.usedPercent))continue;
  windows.push({label:windowLabel(w.windowDurationMins,fb),remainingPercent:clampPct(100-w.usedPercent),resetsAt:Number.isFinite(w.resetsAt)?w.resetsAt*1000:null});
 }
 if(!windows.length)return unknown(CODEX_SRC,'한도 창이 없습니다 (미확인)',observedAt);
 return {source:CODEX_SRC,observedAt,windows};
}

// codex app-server를 stdio로 띄워 initialize → account/rateLimits/read만 호출한다. 모델 호출 없음.
export function queryCodex(codexPath,timeoutMs=CODEX_TIMEOUT_MS){
 return new Promise(resolve=>{
  if(!codexPath)return resolve(unknown(CODEX_SRC,'Codex 실행 경로가 지정되지 않았습니다 (미확인)'));
  let done=false,child,buf='',timer;
  const finish=r=>{if(done)return;done=true;clearTimeout(timer);try{child&&child.stdin.end()}catch{}try{child&&child.kill()}catch{}resolve(r)};
  try{child=spawn(codexPath,['app-server'],{stdio:['pipe','pipe','ignore'],windowsHide:true})}
  catch{return finish(unknown(CODEX_SRC,'Codex를 실행하지 못했습니다 (미확인)'))}
  timer=setTimeout(()=>finish(unknown(CODEX_SRC,'Codex 조회 시간 초과 '+timeoutMs/1000+'초 (미확인)')),timeoutMs);
  child.on('error',()=>finish(unknown(CODEX_SRC,'Codex를 실행하지 못했습니다 (미확인)')));
  child.on('exit',()=>finish(unknown(CODEX_SRC,'Codex가 응답 없이 종료됐습니다 (미확인)')));
  child.stdin.on('error',()=>{});
  const send=m=>{try{child.stdin.write(JSON.stringify(m)+'\n')}catch{}};
  child.stdout.on('data',d=>{
   buf+=d;let i;
   while((i=buf.indexOf('\n'))>=0){
    const line=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!line)continue;
    let m;try{m=JSON.parse(line)}catch{continue}
    if(m.id===1){
     if(m.error)return finish(unknown(CODEX_SRC,'Codex 초기화 실패 (미확인)'));
     send({method:'initialized'});send({id:2,method:'account/rateLimits/read'});
    }else if(m.id===2){
     if(m.error)return finish(unknown(CODEX_SRC,'계정 한도 조회 실패: '+String(m.error.message||'오류').slice(0,120)+' (미확인)'));
     return finish(parseCodexRateLimits(m.result));
    }
   }
  });
  send({id:1,method:'initialize',params:{clientInfo:{name:'session-desk',title:'Session Desk',version:'0.1.0'}}});
 });
}

export function defaultAiUsageCacheFile(){return path.join(os.homedir(),'.claude','ai-usage-cache.json')}

// ai-usage 플러그인 캐시(~/.claude/ai-usage-cache.json)를 statusLine 캐시와 같은 창 형식으로 바꾼다.
// 형식: {t:관측ms, view|good:{rows:[{label:'5시간'|'주간', remain:남은%, resetMs}]}}
export function parseAiUsageCache(raw,now=Date.now()){
 const rows=(Array.isArray(raw?.view?.rows)&&raw.view.rows.length?raw.view.rows:raw?.good?.rows);
 if(!Array.isArray(rows))return [];
 const observedAt=Number.isFinite(raw.t)?raw.t:now;
 const windows=[];
 for(const r of rows){
  const label=/5/.test(String(r?.label))?'5h':/주간|week/i.test(String(r?.label))?'주간':'';
  if(!label||!Number.isFinite(r.remain))continue;
  windows.push({label,remainingPercent:clampPct(r.remain),resetsAt:Number.isFinite(r.resetMs)?r.resetMs:null,observedAt});
 }
 return windows;
}

// Keep the last observed value even past reset; the UI labels it as awaiting refresh.
// statusLine 캐시와 ai-usage 캐시를 함께 읽어 창(5h/주간)별로 더 최근에 관측된 값을 쓴다.
export async function readClaudeCache(cacheDir,now=Date.now(),aiUsageFile=defaultAiUsageCacheFile()){
 const src='claude statusLine rate_limits';
 const file=path.join(cacheDir||defaultCacheDir(),'claude-usage.json');
 let raw,missing=null;
 try{raw=JSON.parse(await readFile(file,'utf8'))}
 catch(e){missing=e.code==='ENOENT'?'Claude statusLine 데이터가 아직 없습니다 (미확인)':'Claude 캐시를 읽을 수 없습니다 (미확인)'}
 const observedAt=Number.isFinite(raw&&raw.observedAt)?raw.observedAt:now;
 const rl=raw&&raw.rate_limits;
 const windows=[];
 for(const [key,label] of [['five_hour','5h'],['seven_day','주간']]){
  const w=rl&&rl[key];if(!w||!Number.isFinite(w.used_percentage))continue;
  const resetsAt=Number.isFinite(w.resets_at)?w.resets_at*1000:null;
  windows.push({label,remainingPercent:clampPct(100-w.used_percentage),resetsAt,observedAt:Number(w.observedAt)||observedAt});
 }
 let aiSrc=false;
 try{
  const extra=parseAiUsageCache(JSON.parse(await readFile(aiUsageFile,'utf8')),now);
  for(const w of extra){
   const i=windows.findIndex(x=>x.label===w.label);
   if(i<0){windows.push(w);aiSrc=true}
   else if(w.observedAt>windows[i].observedAt){windows[i]=w;aiSrc=true}
  }
 }catch{}
 if(!windows.length)return unknown(src,missing||'유효한 Claude 한도 창이 없습니다 (미확인)',observedAt);
 windows.sort((x,y)=>(x.label==='5h'?0:1)-(y.label==='5h'?0:1));
 const newest=Math.max(...windows.map(w=>w.observedAt));
 return {source:aiSrc?'claude statusLine + ai-usage cache':src,observedAt:newest,windows};
}

async function saveAgyStatus(input,dir=defaultCacheDir(),observedAt=Date.now(),refresh=false){
 if(input?.product!=='antigravity')return;
 await mkdir(dir,{recursive:true});
 for(const [id,label] of AGY_BUCKETS){
  const bucket=input.quota?.[id];
  if(bucket?.disabled||!Number.isFinite(bucket?.remaining_fraction))continue;
  const reset=Date.parse(bucket.reset_time);
  const window={group:'Gemini Models',label,remainingPercent:clampPct(bucket.remaining_fraction*100),resetsAt:Number.isFinite(reset)?reset:null};
  const file=path.join(dir,'agy-'+id+'.json'),tmp=file+'.'+process.pid+'.tmp';
  const prior=await readQuotaCache(file);
  if(prior?.observedAt>observedAt||(!refresh&&prior?.remainingPercent===window.remainingPercent&&prior?.resetsAt===window.resetsAt))continue;
  try{
   await writeFile(tmp,JSON.stringify({...window,observedAt}));
   await rename(tmp,file);
  }finally{await unlink(tmp).catch(()=>{})}
 }
}

export async function readAgyCache(dir=defaultCacheDir()){
 const [legacy,...samples]=await Promise.all([
  readQuotaCache(path.join(dir,'agy-quota.json')),
  ...AGY_BUCKETS.map(([id])=>readQuotaCache(path.join(dir,'agy-'+id+'.json'))),
 ]);
 const windows=AGY_BUCKETS.flatMap(([,label],i)=>{
  const sample=samples[i];
  const prior=legacy?.result?.windows?.find(w=>w.group==='Gemini Models'&&w.label===label);
  const w=Number.isFinite(sample?.remainingPercent)&&sample.observedAt>=(prior?.observedAt||legacy?.checkedAt||0)?sample:prior;
  return Number.isFinite(w?.remainingPercent)?[{group:'Gemini Models',label,remainingPercent:w.remainingPercent,resetsAt:w.resetsAt,observedAt:w.observedAt||legacy?.checkedAt||0}]:[];
 });
 return windows.length?{source:AGY_SRC,observedAt:Math.max(...windows.map(w=>w.observedAt)),windows}:unknown(AGY_SRC,'Antigravity statusLine cache unavailable');
}

export async function refreshAgyUsage({agyPath='agy',cacheDir=defaultCacheDir(),run=exec}={}){
 const {stdout}=await run(agyPath,['usage','--json'],{windowsHide:true,timeout:15000,maxBuffer:1024*1024});
 const result=JSON.parse(stdout);
 const groups=result?.command?.data?.groups;
 if(result?.status!=='SUCCESS'||result?.command?.name!=='usage'||!Array.isArray(groups))
  throw Error('No Antigravity quota result');
 const quota=Object.fromEntries(groups.filter(group=>Array.isArray(group?.buckets)).flatMap(group=>group.buckets)
  .filter(bucket=>AGY_BUCKETS.some(([id])=>id===bucket?.id)&&!bucket.disabled&&Number.isFinite(bucket.remaining_fraction))
  .map(bucket=>[bucket.id,{remaining_fraction:bucket.remaining_fraction,reset_time:bucket.reset_time}]));
 if(!Object.keys(quota).length)throw Error('No Gemini quota windows');
 await saveAgyStatus({product:'antigravity',quota},cacheDir,Date.now(),true);
 return readAgyCache(cacheDir);
}

async function codexExecutable(){
 if(process.platform!=='win32')return 'codex';
 try{
  const {stdout}=await exec('where.exe',['codex.exe'],{windowsHide:true,timeout:3000});
  return stdout.split(/\r?\n/).find(line=>line.trim())?.trim();
 }catch{return undefined}
}

async function readQuotaCache(file){
 try{return JSON.parse(await readFile(file,'utf8'))}catch{return null}
}

// Bridges on the same PC share one cache per provider. An exclusive lock keeps
// concurrent refreshes from calling the account endpoint more than once.
export async function cachedQuota(name,dir,query,now=Date.now,{force=false}={}){
 const file=path.join(dir,name+'-quota.json'),lock=file+'.lock',tmp=file+'.'+process.pid+'.tmp';
 let cached=await readQuotaCache(file);
 if(!force&&cached&&now()-cached.checkedAt<QUOTA_TTL_MS)return cached.result;
 let handle;
 try{
  await mkdir(dir,{recursive:true});
  const oldLock=await stat(lock).catch(()=>null);
  if(oldLock&&Date.now()-oldLock.mtimeMs>QUOTA_TTL_MS)await unlink(lock).catch(()=>{});
  const deadline=Date.now()+20000;
  while(!handle){
   try{handle=await open(lock,'wx')}
   catch(error){
    if(!force||error.code!=='EEXIST'||Date.now()>=deadline)throw error;
    await new Promise(resolve=>setTimeout(resolve,200));
   }
  }
 }catch(error){if(force)throw error;return cached?.result}
 try{
  cached=await readQuotaCache(file);
  if(!force&&cached&&now()-cached.checkedAt<QUOTA_TTL_MS)return cached.result;
  const value=await query();
  const result=mergeUsage({[name]:cached?.result},{[name]:value})[name];
  await writeFile(tmp,JSON.stringify({checkedAt:now(),result}));
  await rename(tmp,file);
  return result;
 }catch(error){if(force)throw error;return cached?.result}
 finally{
  await handle.close().catch(()=>{});
  await unlink(tmp).catch(()=>{});
  await unlink(lock).catch(()=>{});
 }
}

export async function collectUsage({codexPath,cacheDir=defaultCacheDir()}={}){
 const [codex,agy]=await Promise.all([
  cachedQuota('codex',cacheDir,async()=>queryCodex(codexPath||await codexExecutable())),
  readAgyCache(cacheDir),
 ]);
 return {codex,agy};
}

export async function refreshAllUsage({codexPath,agyPath,cacheDir=defaultCacheDir()}={}){
 const names=['agy','codex','claude'];
 const results=await Promise.allSettled([
  refreshAgyUsage({agyPath,cacheDir}),
  cachedQuota('codex',cacheDir,async()=>queryCodex(codexPath||await codexExecutable()),Date.now,{force:true}),
  readClaudeCache(cacheDir),
 ]);
 const usage={},missing=[];
 for(const [i,result] of results.entries()){
  const name=names[i],value=result.status==='fulfilled'?result.value:null;
  if(value?.windows?.length)usage[name]=value;
  if(!value?.windows?.length||value.error)missing.push(name);
 }
 return {usage,missing};
}

// Antigravity runs this hook inside an already open session and supplies JSON on stdin.
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href&&process.argv[2]==='--capture-agy-status'){
 try{
  let input='';
  process.stdin.setEncoding('utf8');
  for await(const chunk of process.stdin)input+=chunk;
  await saveAgyStatus(JSON.parse(input),process.env.SESSION_DESK_USAGE_DIR||undefined);
 }catch{/* A missing sample must not affect the terminal status bar. */}
}
