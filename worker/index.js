import {IMAGE_LIMIT,cleanImageMetadata} from '../shared/chat-image.mjs';
import {downloadImage,uploadImage,uploadsReady,validAttachments} from './uploads.mjs';
import {DASHBOARD_STALE_MS,SYNC_REFRESH,dashboardEvents} from '../shared/dashboard-events.mjs';
import {cleanFileMetadata} from '../shared/request-files.mjs';
import {LOCAL_TERMINAL,SESSION_ACTIONS,SESSION_CREATE,SESSION_KINDS,SESSION_MODELS,SESSION_RENAME,UUID_V4 as UUID,terminalOptions,sessionOptions,renameOptions} from '../shared/session-create.mjs';
import { HTML as RAW_HTML } from './page.js';
import {readFileSync} from 'node:fs';
import {mergeUsage,USAGE_PROVIDERS,USAGE_REFRESH} from '../shared/usage-state.mjs';
import {userFiles,pendingFiles,agentFileResult,agentDocuments} from './file-api.mjs';
// Vercel adaptation: BASE_CSS is inlined once; pageHtml() prefixes every absolute path with the project basePath.
let nodeBaseCss;
const htmlCache=new Map();
export function pageHtml(base='',baseCss){
 let h=htmlCache.get(base);if(h)return h;
 const css=baseCss??(nodeBaseCss??=readFileSync(new URL('../web/base.css',import.meta.url),'utf8'));
 // 함수를 toString()으로 넣은 스크립트는 Workers 번들러(esbuild)가 따옴표를 큰따옴표로 바꿀 수 있어 두 가지를 모두 처리한다.
 h=RAW_HTML.replace('__BASE_CSS__',()=>css).replace(/(['"])\/api\//g,(m,q)=>q+base+'/api/')
  .replace(/(['"])\/requests\1:(['"])\/\2/g,(m,q,r)=>q+base+'/requests'+q+':'+r+base+'/'+r).replace(/(['"])\/requests\1/g,(m,q)=>q+base+'/requests'+q)
  .split('href="/requests"').join('href="'+base+'/requests"')
  .split('/signin-with-chatgpt?returnTo=%2F').join(base+'/login?returnTo='+encodeURIComponent(base+'/'));
 htmlCache.set(base,h);return h}
export const ROLES={'agent-1':'세션 1','agent-2':'세션 2','agent-3':'세션 3','agent-4':'세션 4','agent-5':'세션 5'};
const ID=/^[a-zA-Z0-9_/-]{1,100}$/;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(v,s=200)=>Response.json(v,{status:s,headers});
const read=async(b,k)=>{const o=await b.get(k);return o?o.json():null};
const put=(b,k,v)=>b.put(k,JSON.stringify(v),{httpMetadata:{contentType:'application/json'}});
async function body(req,max=2500000){const t=await req.text();if(t.length>max)throw Error('too_large');return JSON.parse(t)}
const PUBLIC=new Set(['/','/api/state','/api/screen','/api/seen','/api/refresh','/api/view']);
const fingerprint=s=>s.id+':'+s.createdMs;
const TR_REASON=new Set(['','lines','chars','single','line']),TR_DELIVERY=new Set(['','sending','submitted','accepted','uncertain','failed']);
const uint=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
// bridge-captures-v1 metadata: allow-listed fields only; the body is never inferred from separators.
export function cleanTranscript(t,text){
 if(!t||typeof t!=='object'||t.mode!=='bridge-captures-v1'||!/^[a-z0-9]{1,40}$/.test(String(t.generation))||!uint(t.seq)||!uint(t.startedAt))return null;
 let blocks=Array.isArray(t.blocks)&&t.blocks.length>0&&t.blocks.length<=400&&t.blocks.every(x=>Array.isArray(x)&&x.length===3&&x.every(n=>uint(n,1e9)))?t.blocks.map(x=>[...x]):null;
 if(blocks&&blocks.reduce((n,x)=>n+x[1],0)+blocks.length-1!==String(text).split('\n').length)blocks=null;
 return {mode:'bridge-captures-v1',generation:String(t.generation),seq:t.seq,startedAt:t.startedAt,truncated:!!t.truncated,reason:TR_REASON.has(t.reason)?t.reason:'',reset:!!t.reset,latestCommandId:UUID.test(t.latestCommandId||'')?t.latestCommandId:'',delivery:TR_DELIVERY.has(t.delivery)?t.delivery:'',requestIncluded:!!t.requestIncluded,answerObserved:!!t.answerObserved,blocks}
}
const staleTr=(prev,next)=>!!prev&&!!next&&prev.generation===next.generation&&next.seq<prev.seq;
// No permanent command/history storage. Pending envelopes live only until ACK/expiry.
const commandReceipts=new WeakMap();
function receipts(bucket){let m=commandReceipts.get(bucket);if(!m){m=new Map();commandReceipts.set(bucket,m)}for(const[k,v]of m)if(v.until<Date.now())m.delete(k);return m}
function remember(bucket,id,value){const m=receipts(bucket);m.delete(id);m.set(id,{...value,until:Date.now()+600000});while(m.size>512)m.delete(m.keys().next().value)}
async function digest(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const commandHash=c=>digest(JSON.stringify([c.sessionId||c.role,String(c.text).trim(),...(c.expectedCreatedMs===undefined?[]:[c.expectedCreatedMs]),...(c.attachmentIds?.length?[c.attachmentIds]:[])]));
async function queueAction(bucket,b,snapshot,kind){
 const options=(kind===USAGE_REFRESH||kind===SYNC_REFRESH)?{}:kind===SESSION_CREATE?sessionOptions(b):kind===SESSION_RENAME?renameOptions(b):terminalOptions(b);
 if(typeof b?.id!=='string'||!UUID.test(b.id)||!options)return json({error:'요청 옵션을 확인해 주세요.'},400);
 if(!snapshot?.project?.key||b.projectKey!==snapshot.project.key)return json({error:'프로젝트 연결이 변경되었습니다.'},409);
 const hash=await digest(JSON.stringify([kind,b.projectKey,options]));
 const previous=await read(bucket,'pending/'+b.id),receipt=receipts(bucket).get(b.id);
 if(previous||receipt){
  if((receipt?.hash||previous?.requestHash)!==hash)return json({error:'ID 충돌'},409);
  return json({id:b.id,duplicate:true});
 }
 const now=Date.now();
 if(kind!==SYNC_REFRESH&&now-snapshot.updatedAt>=DASHBOARD_STALE_MS)return json({error:'PC 연결을 확인해 주세요.'},409);
 const list=await bucket.list({prefix:'pending/',limit:1000});
 if(list.objects.length>=100)return json({error:'대기 요청 한도에 도달했습니다.'},429);
 if(options.terminal&&!snapshot.sessions.some(s=>s.id===options.terminal&&s.createdMs===options.createdMs&&s.state==='live'&&s.canSend))
  return json({error:'대상 세션이 변경되었습니다.'},409);
 const pending={id:b.id,kind,projectKey:b.projectKey,...options,requestHash:hash,createdAt:now,expiresAt:now+600000};
 await put(bucket,'pending/'+b.id,pending);
 return json({id:b.id},201);
}
async function actionStatus(bucket,id,kind){
 if(typeof id!=='string'||!UUID.test(id))return json({error:'invalid_id'},400);
 const pending=await read(bucket,'pending/'+id);
 if(pending?.kind===kind&&pending.expiresAt>Date.now()){
  if(kind===SESSION_RENAME){
   const snapshot=await read(bucket,'snapshot');
   if(!renameOptions(pending)||snapshot?.project?.key!==pending.projectKey)
    return json({error:'프로젝트 연결 또는 대상 세션이 변경되었습니다.'},409);
  }
  return json({id,...(pending.ack||{status:'pending'})});
 }
 return json({error:'not_found'},404);
}
async function pendingCommands(bucket){
 const list=await bucket.list({prefix:'pending/',limit:1000});const items=await Promise.all(list.objects.map(async o=>{const c=await read(bucket,o.key);if(!c)return null;if(c.expiresAt<Date.now()){await bucket.delete(o.key);return null}return c.ack?null:c}));return items.filter(Boolean).sort((a,b)=>a.createdAt-b.createdAt).slice(0,10)
}
async function activeViews(bucket,projectKey){const viewers=await read(bucket,'viewers')||{};const out=new Map();for(const v of Object.values(viewers))if(v.until>Date.now()&&v.projectKey===projectKey)for(const s of v.sessions||[])out.set(fingerprint(s),s);return [...out.values()].slice(0,60)}
const STATE_TEXT_LINES=150,tailLines=(t,n)=>{let i=t.length;for(let c=0;c<n;c++){i=t.lastIndexOf(String.fromCharCode(10),i-1);if(i<0)return t}return t.slice(i+1)};
const summary=s=>{const{text,transcript,captureId,...rest}=s;return {...rest,summary:String(s.summary||'').slice(-180)}};
async function currentScreen(bucket,s,projectKey){if(s.state!=='live')return s;const newer=await read(bucket,'screens/'+fingerprint(s));if(newer?.projectKey!==projectKey)return s;const same=newer.transcript&&s.transcript&&newer.transcript.generation===s.transcript.generation,newerTime=newer.screenUpdatedAt>(s.screenUpdatedAt||0);
 // Within one bridge generation the higher sequence is the more complete record, whatever the clocks say.
 const win=same&&newer.transcript.seq!==s.transcript.seq?newer.transcript.seq>s.transcript.seq:newerTime;return win?{...s,...newer,transcript:newer.transcript}:s}
async function pollScreen(bucket,session,projectKey,known){
 const screen=await currentScreen(bucket,session,projectKey);
 if(typeof screen.text!=='string')return screen;
 const {text,transcript,...metadata}=screen;
 const screenVersion=(await digest(JSON.stringify([projectKey,fingerprint(session),text,transcript]))).slice(0,32);
 return known.has(screenVersion)?{...metadata,screenVersion,unchanged:true}:{...screen,screenVersion};
}
async function captureReceipt(bucket,id,s){if(!UUID.test(id||''))return null;const receipt=await read(bucket,'captures/'+id);return receipt?.sessionId===s.id&&receipt.createdMs===s.createdMs?receipt:null}
async function requestScreen(bucket,b){const snapshot=await read(bucket,'snapshot'),s=snapshot?.sessions.find(s=>s.id===b.sessionId);if(!UUID.test(b.id)||!s||s.state!=='live'||Date.now()-snapshot.updatedAt>=DASHBOARD_STALE_MS)return json({error:'target_unavailable'},409);const requestedAt=Date.now();await put(bucket,'pending/'+b.id,{id:b.id,kind:'refresh',sessionId:s.id,sessionCreatedMs:s.createdMs,projectKey:snapshot.project?.key,createdAt:requestedAt,expiresAt:requestedAt+15000});return json({id:b.id,requestedAt})}
function cleanUsage(u){const out={};for(const name of USAGE_PROVIDERS){let v=u?.[name];out[name]={source:String(v?.source||'').slice(0,120),observedAt:Number(v?.observedAt)||0,error:String(v?.error||'').slice(0,200),windows:(Array.isArray(v?.windows)?v.windows:[]).filter(w=>typeof w.remainingPercent==='number'&&Number.isFinite(w.remainingPercent)).slice(0,8).map(w=>({label:String(w.label).slice(0,80),group:name==='agy'?String(w.group||'').slice(0,80):'',remainingPercent:Math.min(100,Math.max(0,w.remainingPercent)),resetsAt:Number(w.resetsAt)||0,observedAt:Number(w.observedAt)||Number(v?.observedAt)||0}))}}return out}
export default {async fetch(req,env){try{
 const base=env.base||'',url=new URL(req.url);if(base&&url.pathname.startsWith(base))url.pathname=url.pathname.slice(base.length)||'/';const p=url.pathname,bucket=env.BUCKET;
 const uploadMatch=/^\/api\/uploads\/([^/]+)$/.exec(p);
 if(uploadMatch)return downloadImage(req,url,bucket,env.BRIDGE_KEY,uploadMatch[1]);
 if(p.startsWith('/api/agent/')){
  if(!env.BRIDGE_KEY||req.headers.get('X-Bridge-Key')!==env.BRIDGE_KEY)return json({error:'unauthorized'},401);
  if(req.method!=='POST')return json({error:'method'},405);
  const b=await body(req,p==='/api/agent/files-result'?4*Math.ceil(IMAGE_LIMIT/3)+16384:2500000);
   if(p==='/api/agent/diagnostics'){const snapshot=await read(bucket,'snapshot');if(snapshot)snapshot.sessions=await Promise.all(snapshot.sessions.map(s=>currentScreen(bucket,s,snapshot.project?.key)));return json({snapshot,history:[]})}
   if(p==='/api/agent/request-screen')return requestScreen(bucket,b);
   if(p==='/api/agent/screen-state'){const snapshot=await read(bucket,'snapshot'),s=snapshot?.sessions.find(s=>s.id===b.sessionId);return s?json({session:await currentScreen(bucket,s,snapshot.project?.key),receipt:await captureReceipt(bucket,b.captureId,s)}):json({error:'unknown_target'},404)}
   if(p==='/api/agent/pending'||p==='/api/agent/work'){const items=await pendingCommands(bucket);return json({now:Date.now(),pending:items.length>0,...(p.endsWith('/work')?{visible:await activeViews(bucket,b.projectKey),fileRequests:await pendingFiles(bucket,typeof b.projectKey==='string'?b.projectKey:''),commands:items.filter(c=>c.kind!=='refresh'),captures:items.filter(c=>c.kind==='refresh')}:{})})}
   if(p==='/api/agent/screen'){const snapshot=await read(bucket,'snapshot'),s=snapshot?.sessions.find(s=>s.id===b.sessionId);if(!s||s.state!=='live'||s.createdMs!==b.createdMs||snapshot.project?.key!==b.projectKey)return json({error:'target_changed'},409);const screenText=String(b.text||'').slice(-48000),tr=cleanTranscript(b.transcript,screenText),prevScreen=await read(bucket,'screens/'+fingerprint(s));if(!staleTr(prevScreen?.transcript,tr))await put(bucket,'screens/'+fingerprint(s),{projectKey:b.projectKey,text:screenText,...(tr?{transcript:tr}:{}),status:String(b.status||'').slice(0,80),completionId:String(b.completionId||'').slice(0,180),screenUpdatedAt:Number(b.screenUpdatedAt)||Date.now(),captureId:UUID.test(b.captureId||'')?b.captureId:''});if(UUID.test(b.captureId||'')){await put(bucket,'captures/'+b.captureId,{captureId:b.captureId,sessionId:s.id,createdMs:s.createdMs,screenUpdatedAt:Number(b.screenUpdatedAt)||Date.now()});const queued=await read(bucket,'pending/'+b.captureId);if(queued?.kind==='refresh'&&queued.sessionId===s.id)await bucket.delete('pending/'+b.captureId)}return json({ok:true})}
  {const r=await agentDocuments(p,b,bucket);if(r)return r}
  {const r=await agentFileResult(p,b,bucket);if(r)return r}
  if(p==='/api/agent/sync'){
   const prevSnap=await read(bucket,'snapshot'),prevByFp=new Map((prevSnap?.sessions||[]).map(x=>[fingerprint(x),x]));
   const sessions=(Array.isArray(b.sessions)?b.sessions:[]).slice(0,60).filter(s=>s&&ID.test(s.id||s.address)).map(s=>{const id=s.id||s.address;const v={id,address:id,role:String(s.role||s.name||id).slice(0,100),name:String(s.name||s.role||id).slice(0,100),label:String(s.label||ROLES[s.role]||s.name||id).slice(0,120),agent:['codex','claude','antigravity'].includes(s.agent)?s.agent:'unknown',createdMs:Number(s.createdMs)||0,state:String(s.state||'unknown').slice(0,30),status:String(s.status||'').slice(0,80),completionId:String(s.completionId||'').slice(0,180),text:String(s.text||'').slice(-48000),turn:Number(s.turn)||0,cols:Math.min(500,Math.max(0,Math.floor(Number(s.cols))||0)),screenUpdatedAt:Number(s.screenUpdatedAt)||0};const old=prevByFp.get(fingerprint(v));if(!Object.hasOwn(s,'text')&&old){v.text=old.text;v.transcript=old.transcript;v.screenUpdatedAt=old.screenUpdatedAt}v.summary=Object.hasOwn(s,'text')?String(s.text||'').split(/\r?\n/).filter(x=>x.trim()).slice(-2).join(' ').slice(-180):old?.summary||'';const tr=cleanTranscript(s.transcript,v.text);if(tr&&staleTr(old?.transcript,tr)){v.text=old.text;v.transcript=old.transcript;v.screenUpdatedAt=old.screenUpdatedAt}else if(tr)v.transcript=tr;return {...v,canSend:v.agent!=='unknown'}});
   const projectKey=String(b.project?.key||'legacy').slice(0,100);
   const requestImages=cleanImageMetadata(b.requestImages)??(prevSnap?.project?.key===projectKey?prevSnap.requestImages:undefined);
   const requestFiles=cleanFileMetadata(b.requestFiles)??(prevSnap?.project?.key===projectKey?prevSnap.requestFiles:undefined);
   const updatedAt=Date.now();
   const messages=new Map((Array.isArray(b.sessions)?b.sessions:[]).slice(0,60).filter(Boolean).map(s=>[fingerprint({id:s.id||s.address,createdMs:Number(s.createdMs)||0}),s.statusMessage]));
   const eventSessions=sessions.map(s=>({...s,statusMessage:messages.get(fingerprint(s))}));
   const events=dashboardEvents(prevSnap?.project?.key===projectKey?prevSnap:null,eventSessions,updatedAt);
     await put(bucket,'snapshot',{updatedAt,sessions,requestFiles,requestImages,dashboardEvents:events,usage:mergeUsage(prevSnap?.usage,cleanUsage(b.usage)),project:{name:String(b.project?.name||'workspace').slice(0,100),key:projectKey},version:2});
   const commands=await pendingCommands(bucket);
   return json({now:Date.now(),commands:commands.filter(c=>c.kind!=='refresh'),captures:commands.filter(c=>c.kind==='refresh')});
  }
  if(p==='/api/agent/ack'&&UUID.test(b.id)&&['delivered','submitted','accepted','failed','uncertain'].includes(b.status)){
   const pending=await read(bucket,'pending/'+b.id),old=receipts(bucket).get(b.id);if(!pending&&!old)return json({error:'missing'},404);
   if(SESSION_KINDS.has(pending?.kind)||pending?.kind===USAGE_REFRESH||pending?.kind===SYNC_REFRESH){
    if(!pending.ack){
     const terminal=typeof b.terminal==='string'&&LOCAL_TERMINAL.test(b.terminal)?b.terminal:undefined;
     const at=Date.now(),ack={status:b.status,at,detail:String(b.detail||'').slice(0,600),terminal};
     const rename=pending.kind===SESSION_RENAME?renameOptions(pending):null;
     if(rename&&b.status==='accepted')ack.displayName=rename.displayName;
     await put(bucket,'pending/'+b.id,{id:b.id,kind:pending.kind,projectKey:pending.projectKey,requestHash:pending.requestHash,expiresAt:at+600000,ack,...rename});
    }
    return json({ok:true});
   }
   remember(bucket,b.id,{hash:old?.hash||pending.requestHash||await commandHash(pending),ack:{status:b.status,at:Date.now(),detail:String(b.detail||'').slice(0,600)}});await bucket.delete('pending/'+b.id);return json({ok:true});
  }
  return json({error:'route'},404);
 }
 const authed=!!env.authed;
 // Work delivery and file routes require the authenticated project session.
 if(!authed&&!PUBLIC.has(p))return p.startsWith('/api/')?json({error:'signin_required'},401):Response.redirect(url.origin+base+'/login?returnTo='+encodeURIComponent(base+p),302);
 if((p==='/'||p==='/requests')&&req.method==='GET')return new Response(pageHtml(base,await env.readWebAsset?.('base.css')),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
 if(p==='/api/uploads')return uploadImage(req,url,bucket);
 {const r=await userFiles(req,url,bucket);if(r)return r}
 if(p==='/api/screen'&&req.method==='GET'){const snapshot=await read(bucket,'snapshot'),s=snapshot?.sessions.find(s=>s.id===url.searchParams.get('sessionId'));if(!s)return json({error:'unknown_target'},404);const commandId=url.searchParams.get('commandId'),[session,ack]=await Promise.all([currentScreen(bucket,s,snapshot.project?.key),UUID.test(commandId||'')?receipts(bucket).get(commandId)?.ack||null:null]);return json({session,updatedAt:snapshot.updatedAt,ack,receipt:await captureReceipt(bucket,url.searchParams.get('captureId'),s),now:Date.now()})}
 if(p==='/api/sessions/models'&&req.method==='GET')return json({models:SESSION_MODELS});
 const action=p==='/api/sync/refresh'?SYNC_REFRESH:p==='/api/usage/refresh'?USAGE_REFRESH:SESSION_ACTIONS.get(p);
 if(action&&req.method==='GET'){
  const origin=req.headers.get('Origin');
  if(action===SESSION_RENAME&&((origin!==null&&origin!==url.origin)||req.headers.get('Sec-Fetch-Site')==='cross-site'))return json({error:'origin'},403);
  return actionStatus(bucket,url.searchParams.get('id'),action);
 }
 if(p==='/api/state'&&req.method==='GET'){
  let snapshot=await read(bucket,'snapshot');const wanted=new Set((url.searchParams.get('visible')||'').split(',').slice(0,60));
  const known=new Set((req.headers.get('X-Screen-Versions')||'').split(',',60).filter(v=>/^[a-f0-9]{32}$/.test(v)));
  if(snapshot)snapshot.sessions=await Promise.all(snapshot.sessions.map(s=>wanted.has(fingerprint(s))?pollScreen(bucket,s,snapshot.project?.key,known):summary(s)));
  if(snapshot){delete snapshot.dashboardEvents;if(!authed||url.searchParams.get('includeFiles')!=='1')delete snapshot.requestFiles;if(!authed)delete snapshot.requestImages;snapshot.sessions=snapshot.sessions.map(s=>typeof s.text==='string'?{...s,text:tailLines(s.text,STATE_TEXT_LINES)}:s)}
  const seen=Object.fromEntries(await Promise.all((snapshot?.sessions||[]).map(async s=>[fingerprint(s),(await read(bucket,'seen/'+fingerprint(s)))?.completionId||''])));
  const value={auth:authed,roles:ROLES,snapshot,seen};
  const version={...value,snapshot:snapshot?{...snapshot,updatedAt:0,sessions:snapshot.sessions.map(({text,transcript,...s})=>s)}:null};
  const etag='"'+await digest(JSON.stringify(version))+'"',extra={...headers,ETag:etag,Vary:'X-Screen-Versions','X-Server-Now':String(Date.now()),'X-Snapshot-At':String(snapshot?.updatedAt||0)};
  if(req.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers:extra});
  return Response.json({...value,now:Date.now()},{headers:extra})
 }
 if(req.method==='POST'&&(action||['/api/commands','/api/seen','/api/refresh','/api/view'].includes(p))){
  if(req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'origin'},403);
  const b=await body(req,14000),snapshot=await read(bucket,'snapshot');
  if(action)return queueAction(bucket,b,snapshot,action);
  if(p==='/api/refresh')return requestScreen(bucket,b);
  if(p==='/api/view'){
   if(!UUID.test(b.viewerId)||!snapshot||b.projectKey!==snapshot.project?.key||!Array.isArray(b.sessions))return json({error:'view_identity'},400);
   const viewers=await read(bucket,'viewers')||{},alive=new Map(snapshot.sessions.filter(s=>s.state==='live').map(s=>[fingerprint(s),s]));
   for(const[id,v]of Object.entries(viewers))if(v.until<Date.now())delete viewers[id];
   if(!viewers[b.viewerId]&&Object.keys(viewers).length>=20)return json({error:'view_limit'},429);
   viewers[b.viewerId]={projectKey:b.projectKey,until:Date.now()+30000,sessions:b.sessions.slice(0,60).filter(s=>s&&alive.has(fingerprint(s))).map(s=>({id:s.id,createdMs:s.createdMs}))};await put(bucket,'viewers',viewers);return json({ok:true});
  }
  if(p==='/api/commands'&&!validAttachments(b.attachmentIds))return json({error:'invalid_attachments'},400);
  if(p==='/api/commands'&&UUID.test(b.id)){
   const previous=await read(bucket,'pending/'+b.id),receipt=receipts(bucket).get(b.id),hash=await commandHash(b);
   if(previous||receipt){if((receipt?.hash||previous.requestHash||await commandHash(previous))!==hash)return json({error:'ID 충돌'},409);return json({id:b.id,duplicate:true})}
  }
  if(p==='/api/commands'&&(!UUID.test(b.id)||typeof b.text!=='string'||(!b.text.trim()&&!b.attachmentIds?.length)||b.text.length>8000))return json({error:'입력 내용을 확인해 주세요.'},400);
  if(p==='/api/commands'&&!b.sessionId&&!ROLES[b.role])return json({error:'unknown_target'},400);
  const s=snapshot?.sessions.find(s=>b.sessionId?s.id===b.sessionId:s.role===b.role);
  if(!snapshot||Date.now()-snapshot.updatedAt>=DASHBOARD_STALE_MS||!s||s.state!=='live')return json({error:'PC 연결과 대상 세션을 확인해 주세요.'},409);
  if(p==='/api/seen'){if(!b.completionId||b.completionId!==s.completionId||s.status!=='done')return json({error:'응답이 변경되었습니다.'},409);await put(bucket,'seen/'+fingerprint(s),{completionId:b.completionId,seenAt:Date.now()});return json({ok:true})}
  if(!['codex','claude','antigravity'].includes(s.agent))return json({error:'작업을 전달할 수 없는 세션입니다.'},403);
  if(b.expectedCreatedMs!==undefined&&b.expectedCreatedMs!==s.createdMs)return json({error:'대상 세션이 변경되었습니다.'},409);
  const list=await bucket.list({prefix:'pending/',limit:1000});if(list.objects.length>=100)return json({error:'대기 요청 한도에 도달했습니다.'},429);
  if(b.attachmentIds?.length&&(!/^t[0-9a-z]+$/.test(s.id)||!await uploadsReady(bucket,b.attachmentIds,snapshot.project?.key)))
   return json({error:'attachment_unavailable'},409);
  const c={...(b.attachmentIds?.length?{attachmentIds:b.attachmentIds}:{}),requestHash:await commandHash(b),expectedCreatedMs:b.expectedCreatedMs,id:b.id,role:s.role,sessionId:s.id,sessionName:s.name,sessionCreatedMs:s.createdMs,projectKey:snapshot.project?.key||'legacy',label:s.label,text:b.text.trim()||'첨부 이미지를 확인해 주세요.',createdAt:Date.now(),expiresAt:Date.now()+600000};await put(bucket,'pending/'+b.id,c);remember(bucket,b.id,{hash:c.requestHash});return json({id:b.id},201);
 }
 return json({error:'not_found'},404);
 }catch(error){if(error?.code==='PT410')return json({error:'project_deleted'},410);
 return json({error:'요청 처리 실패. 잠시 후 다시 시도해 주세요.'},500)}}};
