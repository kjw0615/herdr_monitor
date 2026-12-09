import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

export const CODEX_TIMEOUT_MS=15000;
export function defaultCacheDir(){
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

// Keep the last observed value even past reset; the UI labels it as awaiting refresh.
export async function readClaudeCache(cacheDir,now=Date.now()){
 const src='claude statusLine rate_limits';
 const file=path.join(cacheDir||defaultCacheDir(),'claude-usage.json');
 let raw;
 try{raw=JSON.parse(await readFile(file,'utf8'))}
 catch(e){return unknown(src,e.code==='ENOENT'?'Claude statusLine 데이터가 아직 없습니다 (미확인)':'Claude 캐시를 읽을 수 없습니다 (미확인)',now)}
 const observedAt=Number.isFinite(raw&&raw.observedAt)?raw.observedAt:now;
 const rl=raw&&raw.rate_limits;
 const windows=[];
 for(const [key,label] of [['five_hour','5h'],['seven_day','주간']]){
  const w=rl&&rl[key];if(!w||!Number.isFinite(w.used_percentage))continue;
  const resetsAt=Number.isFinite(w.resets_at)?w.resets_at*1000:null;
  windows.push({label,remainingPercent:clampPct(100-w.used_percentage),resetsAt,observedAt:Number(w.observedAt)||observedAt});
 }
 if(!windows.length)return unknown(src,'유효한 Claude 한도 창이 없습니다 (미확인)',observedAt);
 return {source:src,observedAt,windows};
}

export async function collectUsage({codexPath,cacheDir}={}){
 const [codex,claude]=await Promise.all([queryCodex(codexPath),readClaudeCache(cacheDir)]);
 return {codex,claude};
}
