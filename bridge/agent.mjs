import {SYNC_REFRESH} from '../shared/dashboard-events.mjs';
import {prepareChatImages} from './chat-images.mjs';
import {IMAGE_LIMIT} from '../shared/chat-image.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,writeFile,mkdir,rename,open,unlink} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {discover,samePath,matchesSession} from './discovery.mjs';
import {SESSION_CREATE,SESSION_KINDS,SESSION_OPEN_APP,SESSION_RENAME,UUID_V4} from '../shared/session-create.mjs';
import {launchSession} from './session-create.mjs';
import {openSessionInApp} from './session-app-view.mjs';
import {closeSession} from './session-close.mjs';
import {renameSession} from './session-rename.mjs';
import {deliver,mailboxEntry as entry} from './delivery.mjs';
import {collectUsage,readClaudeCache,defaultCacheDir,refreshAllUsage} from './usage.mjs';
import {mergeUsage} from './usage-state.mjs';
import {fileRefKey} from '../shared/request-files.mjs';
import {USAGE_REFRESH} from '../shared/usage-state.mjs';
import {activityState} from './activity-state.mjs';
import {readLatestScreen} from './screen.mjs';
import {collectRequestFiles,collectRequestImages,createFileHandler,documentChanges,payloadHash} from './request-files.mjs';
import {createTranscriptStore} from './transcript.mjs';
import {SYNC_MS,identity,screenHash,commandMemory} from './lightweight.mjs';
const exec=promisify(execFile);
const WORK_POLL_MS=10000;
const legacyRoles=['agent-1','agent-2','agent-3','agent-4','agent-5'];
export {samePath};
export function redact(s){return String(s).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/\b(?:art_v\d_[A-Za-z0-9_]+|sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]+)\b/g,'[REDACTED]').replace(/(Bearer\s+)[A-Za-z0-9._~-]{16,}/gi,'$1[REDACTED]')}
export function redactSession(s){if(typeof s.text==='string')s.text=redact(s.text);if(s.statusMessage)s.statusMessage=redact(s.statusMessage);return s}
export function validCommand(c,now=Date.now()){return c&&/^[a-f0-9-]{36}$/i.test(c.id)&&(c.sessionId||legacyRoles.includes(c.role))&&typeof c.text==='string'&&c.text.length>0&&c.text.length<=8000&&c.expiresAt>now}
export function mailboxEntry(c,address){return entry(c,{label:c.role,name:c.role,address})}
export const projectKey=workspace=>createHash('sha256').update(path.resolve(workspace).toLowerCase()).digest('hex').slice(0,20);
export async function secretInput(){
 console.log('Ready for bridge configuration on stdin (input hidden).');if(process.stdin.isTTY)process.stdin.setRawMode(true);process.stdin.setEncoding('utf8');process.stdin.resume();
 return new Promise((resolve,reject)=>{let data='';function ondata(s){if(s.includes('\u0003'))process.exit(1);data+=s;const i=data.search(/[\r\n]/);if(i<0)return;process.stdin.off('data',ondata);if(process.stdin.isTTY)process.stdin.setRawMode(false);process.stdin.pause();try{resolve(JSON.parse(data.slice(0,i).trim()))}catch{reject(Error('Invalid configuration'))}}process.stdin.on('data',ondata)});
}
export function remoteOrigin(value){
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('MONITOR_URL must be an HTTPS origin');
 return url;
}
export async function runBridge(config){
 const origin=remoteOrigin(config.url);
 if(!config.bridgeKey||!config.workspace)throw Error('Workspace and BRIDGE_KEY are required');
 const workspace=path.resolve(config.workspace),key=projectKey(workspace),hc=config.hc||'hc';
 const slug=path.basename(workspace);
 if(!slug)throw Error('Workspace must have a project folder name');
 const project={name:config.projectName||slug,key,slug};
 const stateDir=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),process.platform==='win32'?'AppData/Local':'.local/state'),'SessionDesk',key,'vercel');await mkdir(stateDir,{recursive:true});
 const lockPath=path.join(stateDir,'agent.lock');
 try{const f=await open(lockPath,'wx');await f.writeFile(String(process.pid));await f.close()}catch{const pid=Number(await readFile(lockPath,'utf8'));let alive=false;try{process.kill(pid,0);alive=true}catch{}if(alive)throw Error('Bridge already running for this project');await unlink(lockPath);const f=await open(lockPath,'wx');await f.writeFile(String(process.pid));await f.close()}
 const cleanup=async()=>{try{await unlink(lockPath)}catch{}};
 process.on('SIGINT',()=>{cleanup().finally(()=>process.exit(0))});process.on('SIGTERM',()=>{cleanup().finally(()=>process.exit(0))});
 // Command receipts are memory-only. File writes retain their separate durable idempotency contract.
 const recent=commandMemory();let commandEpoch=Infinity;
 const journalPath=path.join(stateDir,'file-journal.json');let fileJournal={};
 try{fileJournal=JSON.parse(await readFile(journalPath,'utf8'))}catch(e){if(e.code!=='ENOENT')throw Error('File journal unreadable; refusing writes');
  try{const legacy=JSON.parse(await readFile(path.join(stateDir,'journal.json'),'utf8'));fileJournal=Object.fromEntries(Object.entries(legacy).filter(([id])=>id.startsWith('file:')))}catch(e){if(e.code!=='ENOENT')throw Error('Legacy file journal unreadable')}
 }
 const save=async()=>{const tmp=journalPath+'.tmp';await writeFile(tmp,JSON.stringify(fileJournal));await rename(tmp,journalPath)};
 const call=async(route,data)=>{const r=await fetch(new URL(route,origin.origin),{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':config.bridgeKey},body:JSON.stringify({...data,project}),redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Service HTTP '+r.status);return r.json()};
 const uploadSlug=slug.trim().replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^[-_]+|[-_]+$/g,'').slice(0,60)||'default';
 const download=async(id,commandId)=>{
  const url=new URL('/'+uploadSlug+'/api/uploads/'+encodeURIComponent(id),origin.origin);
  url.searchParams.set('commandId',commandId);
  const response=await fetch(url,{headers:{'X-Bridge-Key':config.bridgeKey},redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok||Number(response.headers.get('Content-Length'))>IMAGE_LIMIT)throw Error('Unavailable attachment');
  return {bytes:new Uint8Array(await response.arrayBuffer()),mime:response.headers.get('Content-Type')};
 };
 const hcCall=async args=>(await exec(hc,args,{cwd:workspace,windowsHide:true,timeout:20000,maxBuffer:3*1024*1024})).stdout;
 const configuredApp=config.herdrApp||process.env.HERDR_APP_EXE;
 const appOptions={cwd:workspace,windowsHide:true,timeout:20000,maxBuffer:1024*1024};
 const appCall=async args=>{
  try{return (await exec(configuredApp||'herdr-app.exe',args,appOptions)).stdout}
  catch(error){
   if(configuredApp||error.code!=='ENOENT'||!process.env.LOCALAPPDATA)throw error;
   const installed=path.join(process.env.LOCALAPPDATA,'Programs','herdr-app','herdr-app.exe');
   return (await exec(installed,args,appOptions)).stdout;
  }
 };
 const files=createFileHandler({workspace,journal:fileJournal,save});
 let failures=0,first=true,usage={},usagePending=null;
 let requestFiles,nextDocumentSync=0,documentVersions=null;
 let sessions=[],nextSync=0,syncRequested=false,syncPending=null,visible=new Set();const following=new Map(),sentHashes=new Map();
 const store=createTranscriptStore(),tkey=t=>({projectKey:key,id:t.id,createdMs:t.createdMs});
 const publishScreen=async(t,{text,session,captureId=''})=>{const clean=redact(text);store.addCapture(tkey(t),clean,{observedAt:Date.now()});const r=store.render(tkey(t)),screen={text:r?r.text:clean,transcript:r?.transcript,...activityState(session,text,t.agent)},fp=identity(t),hash=screenHash(screen);
  if(!captureId&&sentHashes.get(fp)===hash)return;
  await call('/api/agent/screen',{projectKey:key,sessionId:t.id,createdMs:t.createdMs,...screen,captureId,screenUpdatedAt:Date.now()});sentHashes.set(fp,hash)};
 console.log('Bridge started for '+(config.projectName||path.basename(workspace))+'; dynamic project sessions.');
 const syncScreens=async({pollUsage=true}={})=>{
  const completed=new Map(sessions.map(s=>[s.id,s.completionId]));
  sessions=await discover({hcCall,workspace,visible,completed});for(const s of sessions){redactSession(s);if(s.state==='live'&&typeof s.text==='string'&&s.text){store.addCapture(tkey(s),s.text,{observedAt:Number(s.screenUpdatedAt)||Date.now()});const r=store.render(tkey(s));if(r){s.text=r.text;s.transcript=r.transcript}}}store.prune(new Set(sessions.map(s=>store.keyOf(tkey(s)))));const alive=new Set(sessions.map(identity));for(const fp of sentHashes.keys())if(!alive.has(fp))sentHashes.delete(fp);
  if(pollUsage){
   if(!usagePending)usagePending=collectUsage({codexPath:config.codexPath,cacheDir:config.usageDir||defaultCacheDir()})
    .then(v=>{usage=mergeUsage(usage,v)}).finally(()=>{usagePending=null});
   usage=mergeUsage(usage,{claude:await readClaudeCache(config.usageDir||defaultCacheDir())});
  }
  const hashes=new Map();const updates=sessions.map(s=>{if(typeof s.text!=='string')return s;const fp=identity(s),hash=screenHash(s);hashes.set(fp,hash);if(sentHashes.get(fp)!==hash||(s.completionId&&completed.get(s.id)!==s.completionId))return s;const {text,transcript,screenUpdatedAt,...summary}=s;return summary});
  const [fileList,requestImages]=await Promise.all([collectRequestFiles(workspace).catch(()=>undefined),collectRequestImages(workspace).catch(()=>undefined)]);
  requestFiles=fileList;
  const accepted=await call('/api/agent/sync',{sessions:updates,usage,requestFiles,requestImages});if(commandEpoch===Infinity)commandEpoch=accepted.now;if(!Number.isFinite(commandEpoch))throw Error('Server command epoch unavailable');for(const[fp,hash]of hashes)sentHashes.set(fp,hash);nextSync=Date.now()+SYNC_MS;
 };
 try{await syncScreens();
 for(;;){try{
  if((syncRequested||Date.now()>=nextSync)&&!syncPending){
   syncRequested=false;
   nextSync=Date.now()+SYNC_MS;
   syncPending=syncScreens().catch(e=>console.log('Screen sync retry:',redact(e.message))).finally(()=>{syncPending=null});
  }
  const work=await call('/api/agent/work',{projectKey:key}),receivedAt=Date.now();
  const {commands,captures=[],fileRequests=[]}=work,refreshed=new Set();
  const nextVisible=new Set((work.visible||[]).map(identity));if([...nextVisible].sort().join('|')!==[...visible].sort().join('|'))syncRequested=true;visible=nextVisible;
  if(first){console.log('First sync accepted: '+sessions.length+' role sessions.');first=false}
  for(const c of commands||[]){
   if(c?.kind===SYNC_REFRESH){
    if(c.projectKey!==key||typeof c.id!=='string'||!UUID_V4.test(c.id)||!(c.expiresAt>work.now+Date.now()-receivedAt))continue;
    if(!recent.get(c.id)){
     await syncPending;
     await syncScreens();
     recent.set(c.id,{status:'accepted',at:Date.now()});
    }
    await call('/api/agent/ack',{id:c.id,...recent.get(c.id)});
    continue;
   }
   if(c?.kind===USAGE_REFRESH){
    if(c.projectKey!==key||typeof c.id!=='string'||!UUID_V4.test(c.id)||!(c.expiresAt>work.now+Date.now()-receivedAt))continue;
    let receipt=recent.get(c.id);
    if(!receipt){
     receipt={status:'uncertain',detail:'브리지 시작 전 요청입니다. 새로고침을 다시 요청해 주세요.',at:Date.now()};
     if(Number.isFinite(c.createdAt)&&c.createdAt>=commandEpoch){
      await syncPending;
      await usagePending;
      const update=await refreshAllUsage({codexPath:config.codexPath,agyPath:config.agyPath,cacheDir:config.usageDir||defaultCacheDir()});
      const labels={agy:'안티',codex:'코덱스',claude:'클로드'};
      const detail=update.missing.length?'조회하지 못한 사용량: '+update.missing.map(name=>labels[name]).join(', '):'';
      if(update.missing.length===3)receipt={status:'failed',detail,at:Date.now()};
      else{
       usage=mergeUsage(usage,update.usage);
       receipt={needsSync:true,detail};
      }
     }
     recent.set(c.id,receipt);
    }
    if(receipt.needsSync){
     await syncPending;
     await syncScreens({pollUsage:false});
     receipt={status:'accepted',detail:receipt.detail,at:Date.now()};
     recent.set(c.id,receipt);
    }
    await call('/api/agent/ack',{id:c.id,...receipt});
    continue;
   }
   if(SESSION_KINDS.has(c?.kind)){
    if(c.projectKey!==key||typeof c.id!=='string'||!UUID_V4.test(c.id)||!(c.expiresAt>work.now+Date.now()-receivedAt))continue;
    if(!recent.get(c.id)){
     const uncertain={status:'uncertain',detail:'요청이 이미 처리됐을 수 있습니다. Herdr에서 먼저 확인해 주세요.',at:Date.now()};
     recent.set(c.id,uncertain);
     if(Number.isFinite(c.createdAt)&&c.createdAt>=commandEpoch){
      const target=sessions.find(s=>s.id===c.terminal&&s.createdMs===c.createdMs);
      const result=c.kind===SESSION_CREATE?await launchSession({request:c,workspace,hcCall,appCall})
       :c.kind===SESSION_OPEN_APP?await openSessionInApp({request:c,target,workspace,appCall,hcCall})
       :c.kind===SESSION_RENAME?await renameSession({request:c,target,workspace,hcCall})
       :await closeSession({request:c,target,workspace,hcCall});
      const needsSync=c.kind===SESSION_RENAME&&result.status==='accepted';
      recent.set(c.id,{...result,needsSync,at:Date.now()});
      if(result.terminal&&!needsSync)syncRequested=true;
     }
    }
    let {needsSync,...receipt}=recent.get(c.id);
    if(needsSync){
     // Cache the label result before syncing so a transient failure never repeats hc label.
     await syncPending;
     await syncScreens({pollUsage:false});
     const updated=sessions.find(s=>s.id===c.terminal&&s.createdMs===c.createdMs);
     if(updated?.label!==c.displayName)receipt={...receipt,status:'uncertain',detail:'변경된 이름을 세션 목록에서 확인하지 못했습니다.'};
     recent.set(c.id,receipt);
    }
    await call('/api/agent/ack',{id:c.id,...receipt});
    continue;
   }
   if(!validCommand(c,work.now||Date.now()))continue;
   if(!recent.get(c.id)){
    if(!Number.isFinite(c.createdAt)||c.createdAt<commandEpoch){recent.set(c.id,{status:'uncertain',detail:'bridge 시작 전 대기 요청은 재전달하지 않습니다. 대상 확인 후 새 ID로 요청하세요.',at:Date.now()})}else{
    const t=sessions.find(t=>c.sessionId?t.id===c.sessionId:t.name===c.role);
    if(!t||c.projectKey!==key||c.sessionCreatedMs!==t.createdMs){
     recent.set(c.id,{status:'failed',detail:'프로젝트 또는 대상 세션을 확인하지 못했습니다.',at:Date.now()});
    }else{
     const g=JSON.parse(await hcCall(['get',t.id]));
     if(!matchesSession(g,t,workspace)){
      recent.set(c.id,{status:'failed',detail:'대상 세션이 변경되었습니다.',at:Date.now()});
     }else{
      recent.set(c.id,{status:'uncertain',detail:'전달 도중 중단 가능성. 자동 재전송하지 않습니다.',at:Date.now()});
      let command;
      try{command=await prepareChatImages({workspace,command:c,download})}
      catch{recent.set(c.id,{status:'failed',detail:'첨부 이미지를 준비하지 못해 메시지를 보내지 않았습니다.',at:Date.now()})}
      if(command){
      following.set(t.id,{target:t,until:Date.now()+60000});
      store.addRequest(tkey(t),{commandId:c.id,text:redact(c.text),prompt:t.agent==='claude'?'message.md 확인':c.text,via:t.agent==='claude'?'message.md 경유':''});
      try{recent.set(c.id,{...await deliver({command,target:t,hcCall,workspace,onScreen:async screen=>{await publishScreen(t,{...screen,captureId:c.id});refreshed.add(t.id)}}),at:Date.now()})}catch{recent.set(c.id,{status:'uncertain',detail:'일부 전달됐을 수 있습니다. 해당 세션과 message.md를 확인하세요.',at:Date.now()})}
      store.setDelivery(tkey(t),c.id,recent.get(c.id).status);
      syncRequested=true;
      }
      console.log('Command '+c.id+' '+recent.get(c.id).status);
     }
    }
   }
   }
   await call('/api/agent/ack',{id:c.id,...recent.get(c.id)});
  }
  for(const c of fileRequests){
   // 요청은 이 프로젝트 것만, 서버 시계 기준 남은 시간이 있을 때만 처리한다. 결과 ACK가 실패하면 다음 순환에서 journal 결과를 다시 보낸다.
   const out=c&&c.projectKey===key?await files.handle(c,{deadline:receivedAt+(Number(c.expiresAt)-(work.now||receivedAt))}):{status:'failed',code:'project_mismatch',error:'프로젝트가 맞지 않습니다.'};
   console.log('File request '+c?.id+' '+c?.operation+' '+out.status+(out.code?' '+out.code:''));
   await call('/api/agent/files-result',{id:c?.id,projectKey:key,payloadHash:payloadHash(c),...out});
   if(c.operation==='write'&&out.status==='done'){
    syncRequested=true;
    if(documentVersions){
     const {area,category,name,version}=out.result;
     const doc={area,category,name,version};documentVersions.set(fileRefKey(doc),doc);
    }
   }
  }
  for(const c of captures){console.log('Capture request '+c.id+' for '+c.sessionId);const t=sessions.find(s=>s.id===c.sessionId&&s.createdMs===c.sessionCreatedMs);if(t&&c.projectKey===key)following.set(t.id,{target:t,until:Date.now()+60000,captureId:c.id})}
  for(const[id,follow]of following){if(Date.now()>follow.until||(!visible.has(identity(follow.target))&&!follow.captureId)){following.delete(id);continue}if(refreshed.has(id)&&!follow.captureId)continue;const t=follow.target;try{const g=JSON.parse(await hcCall(['get',id]));if(!matchesSession(g,t,workspace)){following.delete(id);continue}const screen=await readLatestScreen({hcCall,address:id,agent:t.agent,status:g.status?.state});await publishScreen(t,{text:screen.text||'',session:g,captureId:follow.captureId});if(follow.captureId)console.log('Capture uploaded '+follow.captureId);follow.captureId='';if(activityState(g,screen.text,t.agent).status==='working')follow.until=Date.now()+60000}catch(e){console.log('Priority screen retry:',redact(e.message))}}
  if(requestFiles&&Date.now()>=nextDocumentSync){
   try{
    if(!documentVersions){
     const manifest=await call('/api/agent/file-versions',{projectKey:key});
     documentVersions=new Map(manifest.files.map(doc=>[fileRefKey(doc),doc]));
    }
    const {changed,more}=await documentChanges(workspace,requestFiles,documentVersions);
    if(changed.length){
     await call('/api/agent/file-documents',{projectKey:key,changed});
     for(const {area,category,name,version} of changed){
      const doc={area,category,name,version},id=fileRefKey(doc);
      if(version)documentVersions.set(id,doc);else documentVersions.delete(id);
     }
    }
    nextDocumentSync=Date.now()+(more?1000:SYNC_MS);
   }catch(e){
    documentVersions=null;nextDocumentSync=Date.now()+SYNC_MS;
    console.log('Document sync retry:',redact(e.message));
   }
  }
  // Command receipts are capped by commandMemory; no disk history.
  if(failures)console.log('Connection restored');failures=0;
 }catch(e){failures++;if(failures===1||failures%12===0)console.log('Bridge retry:',redact(e.message))}
 await new Promise(r=>setTimeout(r,failures?Math.min(4000+failures*1000,30000):WORK_POLL_MS));
 }}finally{await cleanup()}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))secretInput().then(runBridge).catch(e=>{console.error(redact(e.message));process.exit(1)});
