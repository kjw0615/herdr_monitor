// Vercel entry. All paths are rewritten here by vercel.json.
//   GET /                      dashboard shell (web/dashboard.*); data comes from /api/dashboard
//   /login, /logout            cookie session (ADMIN_PASSWORD or config/auth.json)
//   /<slug>[/requests]         cookie auth -> monitor UI
//   /<slug>/api/*              cookie auth -> monitor API
//   /<slug>/api/agent/*        X-Bridge-Key auth (BRIDGE_KEY) handled by the worker
//   /api/projects              cookie auth -> project list as JSON
import {readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {DASHBOARD_STALE_MS,DASHBOARD_EVENT_LIMIT,dashboardEventLabel,dashboardStatus} from '../shared/dashboard-events.mjs';
import {USAGE_PROVIDERS} from '../shared/usage-state.mjs';
import {createSupabase,SupabaseConfigError,deleteProjectData,projectBucket,supabaseBucket,projectPrefix} from '../lib/supabase-bucket.mjs';
import {isAuthed,checkPassword,issueSession,sessionCookie,clearCookie,issueProjectEntry,checkProjectEntry,projectEntryCookie} from '../lib/auth.mjs';

const SLUG=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$/;
const toSlug=s=>String(s||'default').trim().replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^[-_]+|[-_]+$/g,'').slice(0,60)||'default';
const RESERVED=new Set(['api','login','logout','favicon.ico']);
const SEC={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(v,s=200,h={})=>Response.json(v,{status:s,headers:{...SEC,...h}});
const html=(body,s=200,h={})=>new Response(body,{status:s,headers:{...SEC,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",...h}});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buckets=new WeakMap(); // keep receipt caches scoped to both the database and the project
function bucketFor(slug,env){
 const client=createSupabase(env);
 let scopes=buckets.get(client);
 if(!scopes){scopes=new Map();buckets.set(client,scopes)}
 if(!scopes.has(slug))scopes.set(slug,projectBucket(client,slug));
 return scopes.get(slug);
}

const PAGE_CSS='body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f4f6f4;color:#1c2a20}main{max-width:960px;margin:0 auto;padding:28px 20px}h1{font-size:22px;margin:0 0 4px}.sub{color:#5b6b60;margin:0 0 22px}.card{background:#fff;border:1px solid #d9e0da;border-radius:10px;padding:16px 18px;margin:0 0 14px}.card h2{font-size:16px;margin:0 0 4px}.card h2 a{color:inherit}.meta{color:#5b6b60;font-size:13px}ul{list-style:none;padding:0;margin:10px 0 0}li{display:flex;gap:8px;align-items:center;padding:3px 0}.dot{width:10px;height:10px;border-radius:50%;background:#9aa59d;flex:none}.working{background:#2e9d4f}.done{background:#2f6fd6}.idle{background:#2e9d4f}.waiting{background:#d9a400}.error,.finished,.offline{background:#d33}form{display:flex;gap:8px;flex-direction:column;max-width:320px}input,button{font:inherit;padding:9px 11px;border-radius:7px;border:1px solid #b8c4bb}button{background:#1f5a34;color:#fff;border:0;cursor:pointer}.err{color:#b00020}@media(prefers-color-scheme:dark){body{background:#141a16;color:#e3ebe5}.card{background:#1c241f;border-color:#2f3b33}.meta,.sub{color:#9fb0a4}input{background:#1c241f;color:inherit;border-color:#3a493f}}';

const PROJECT_SNAPSHOT=/^projects\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,59})\/snapshot$/;
const statusPriority=['error','waiting','working','starting','done','idle','finished'];
function summarizeProject(slug,snap,now){
 const updatedAt=snap.updatedAt||0,online=updatedAt>0&&now-updatedAt<DASHBOARD_STALE_MS;
 const sessions=(snap.sessions||[]).map(s=>({label:s.label||s.name||s.id,agent:s.agent,state:s.state,status:online?dashboardStatus(s):'offline'}));
 const status=online?(statusPriority.find(value=>sessions.some(s=>s.status===value))||'idle'):'offline';
 return {slug,name:snap.project?.name||slug,updatedAt,online,status,sessionCount:sessions.length,sessions};
}
async function projectSnapshots(env){
 const root=supabaseBucket(createSupabase(env));
 const {objects}=await root.list({prefix:'projects/',suffix:'/snapshot',limit:200});
 const rows=await Promise.all(objects.map(async ({key})=>{
  const match=PROJECT_SNAPSHOT.exec(key);if(!match||RESERVED.has(match[1]))return null;
  const obj=await root.get(key);return obj?{slug:match[1],snap:await obj.json()}:null;
 }));
 return rows.filter(row=>row?.snap).sort((a,b)=>(a.snap.project?.name||a.slug).localeCompare(b.snap.project?.name||b.slug,'ko'));
}

export function dashboardData(rows,authed,now=Date.now()){
 const projects=rows.map(({slug,snap})=>summarizeProject(slug,snap,now));
 const response={auth:authed,generatedAt:now,projects};
 if(!authed)return response;
 const usage={},attention={waiting:[],errors:[],requests:[]},events=[];
 for(const [i,{slug,snap}] of rows.entries()){
  const project=projects[i],ref={projectSlug:slug,projectName:project.name};
  for(const provider of USAGE_PROVIDERS){
   const sample=snap.usage?.[provider];
   if(!sample?.windows?.length||!Number.isFinite(sample.observedAt)||sample.observedAt<=(usage[provider]?.observedAt??-1))continue;
   usage[provider]={projectSlug:slug,observedAt:sample.observedAt,windows:sample.windows.map(w=>({
    label:w.label,group:w.group||'',remainingPercent:w.remainingPercent,resetsAt:w.resetsAt||0,
   }))};
  }
  if(project.online)for(const s of project.sessions){
   if(s.status==='waiting')attention.waiting.push({...ref,label:s.label,agent:s.agent});
   if(s.status==='error')attention.errors.push({...ref,label:s.label,agent:s.agent});
  }
  for(const file of snap.requestFiles||[]){
   if(file.area==='check'&&file.status==='\uB300\uAE30')attention.requests.push({...ref,category:file.category??null,name:file.name,date:file.date,title:file.title});
  }
  for(const e of snap.dashboardEvents||[]){
   events.push({id:slug+':'+e.id,...ref,at:e.at,type:e.type,label:dashboardEventLabel(e),
    ...(e.sessionLabel?{sessionLabel:e.sessionLabel,agent:e.agent,status:e.status}:{}),
    ...(e.sessionLabel&&e.summary?{summary:e.summary}:{})});
  }
  if(!project.online&&project.updatedAt){
   const at=project.updatedAt+DASHBOARD_STALE_MS;
   const event={type:'project_offline'};
   events.push({id:slug+':offline:'+at,...ref,at,...event,label:dashboardEventLabel(event)});
  }
 }
 attention.requests.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 events.sort((a,b)=>b.at-a.at);
 return {...response,usage,attention,events:events.slice(0,DASHBOARD_EVENT_LIMIT)};
}
async function listProjects(env){
 return dashboardData(await projectSnapshots(env),false).projects;
}

function renderDashboard(css,body,script){
 return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Session Desk · Herdr Monitor</title><style>'+css+'</style></head><body>'
  +body+'<noscript><p>자바스크립트를 켜야 상황판이 표시됩니다.</p></noscript><script>'+script+'</script></body></html>';
}

let nodeDashboard;
async function dashboardHtml(readWebAsset){
 if(readWebAsset){
  const assets=await Promise.all(['dashboard.css','dashboard.html','dashboard.js'].map(readWebAsset));
  return renderDashboard(...assets);
 }
 // Literal paths keep the assets in Vercel's traced deployment bundle.
 return nodeDashboard??=renderDashboard(
  readFileSync(new URL('../web/dashboard.css',import.meta.url),'utf8'),
  readFileSync(new URL('../web/dashboard.html',import.meta.url),'utf8'),
  readFileSync(new URL('../web/dashboard.js',import.meta.url),'utf8'),
 );
}

function safeReturn(value){
 if(typeof value!=='string')return '/';
 const match=/^\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,59})(\/requests)?\/?$/.exec(value);
 if(!match||RESERVED.has(match[1]))return '/';
 return '/'+match[1]+(match[2]||'');
}
function loginPage(returnTo,error=''){
 return html(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>로그인 · Herdr Monitor</title><style>${PAGE_CSS}</style></head><body><main><h1>로그인</h1><p class="sub">관리자 비밀번호를 입력하세요.</p>${error?`<p class="err">${esc(error)}</p>`:''}<form method="post" action="/login"><input type="hidden" name="returnTo" value="${esc(returnTo)}"><input type="password" name="password" autocomplete="current-password" autofocus required><button>로그인</button></form></main></body></html>`,error?401:200);
}

function loginSuccess(target,env){
 const headers=new Headers({...SEC,Location:target});
 headers.append('Set-Cookie',sessionCookie(issueSession(env),env));
 if(target!=='/')headers.append('Set-Cookie',projectEntryCookie(target,issueProjectEntry(target,env),env));
 return new Response(null,{status:303,headers});
}

async function login(req,url,env){
 if(req.method==='GET')return loginPage(safeReturn(url.searchParams.get('returnTo')));
 if(req.method!=='POST')return json({error:'method'},405);
 const form=new URLSearchParams(await req.text()),target=safeReturn(form.get('returnTo'));
 if(!checkPassword(form.get('password')||'',env))return loginPage(target,'비밀번호가 올바르지 않습니다.');
 return loginSuccess(target,env);
}

// 메인 화면(web/dashboard.css)의 비밀번호 모달과 같은 모양.
const ENTRY_CSS='body{margin:0;min-height:100dvh;background:radial-gradient(ellipse at 50% 0,#1d2f23 0,transparent 60%),#0c120f;color:#e5ece7;font:13px/1.5 "Pretendard","Segoe UI Variable","Segoe UI",system-ui,sans-serif;color-scheme:dark}dialog{box-sizing:border-box;width:min(340px,calc(100% - 32px));padding:18px 20px;border:1px solid #b7df8d;background:#141e18;color:#e5ece7;box-shadow:0 20px 60px #000c}dialog::backdrop{background:#050906cc;backdrop-filter:blur(2px)}h2{margin:0 0 12px;font-size:17px}input,button,.cancel{font:inherit}input{box-sizing:border-box;width:100%;padding:8px 10px;border:1px solid #3c4e42;background:#0e1511;color:#e5ece7}input:focus{outline:2px solid #b7df8d;outline-offset:0}.err{margin:8px 0 0;min-height:18px;color:#f2807a;font-size:12px}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}.actions button,.cancel{border:1px solid #3c4e42;background:none;color:#e5ece7;padding:5px 16px;cursor:pointer;text-decoration:none}.actions button{border-color:#b7df8d;background:#b7df8d;color:#17230f;font-weight:700}.cancel:focus-visible,.actions button:focus-visible{outline:2px solid #b7df8d;outline-offset:2px}';
async function projectLoginModal(target,env,error='',status=error?401:200){
 const slug=target.split('/')[1];
 let projectName=slug;
 try{
  const snapshot=await (await bucketFor(slug,env).get('snapshot'))?.json();
  if(typeof snapshot?.project?.name==='string'&&snapshot.project.name.trim())projectName=snapshot.project.name;
 }catch{/* The project login must remain available if the snapshot cannot be read. */}
 const name=projectName.replace(/[-_]+/g,' ').trim().toUpperCase();
 const markup=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>프로젝트 인증 · Herdr Monitor</title><style>${ENTRY_CSS}</style></head><body>
 <dialog open aria-labelledby="entry-title"><form method="post" action="${esc(target)}"><h2 id="entry-title">${esc(name)} 모니터링 열기</h2>
 <input id="entry-password" name="password" type="password" autocomplete="current-password" aria-label="비밀번호" placeholder="비밀번호" required autofocus>
 <p class="err" role="alert">${esc(error)}</p><div class="actions"><a class="cancel" href="/">취소</a><button type="submit">확인</button></div></form></dialog>
 <script>const modal=document.querySelector('dialog');if(typeof modal.showModal==='function'){modal.close();modal.showModal();modal.addEventListener('cancel',event=>{event.preventDefault();location.assign('/')})}</script></body></html>`;
 return html(markup,status,{'Referrer-Policy':'same-origin'});
}

async function deleteProject(req,url,slug,env){
 if(req.method!=='POST')return json({error:'method'},405,{Allow:'POST'});
 if(!isAuthed(req,env))return json({error:'signin_required'},401);
 if(req.headers.get('Origin')!==url.origin)return json({error:'origin_mismatch'},403);
 let body;
 try{body=await req.json()}catch{return json({error:'invalid_request'},400)}
 if(typeof body?.projectKey!=='string'||!body.projectKey.trim()||body.projectKey.length>100
  ||typeof body.password!=='string')return json({error:'invalid_request'},400);
 if(!checkPassword(body.password,env))return json({error:'invalid_password'},403);
 const result=await deleteProjectData(createSupabase(env),slug,body.projectKey);
 if(result==='missing')return json({error:'project_not_found'},404);
 if(result==='mismatch')return json({error:'project_mismatch'},409);
 return json({ok:true,redirectTo:'/'});
}

export async function handle(req,env=process.env,readWebAsset){
 try{
  const url=new URL(req.url),parts=url.pathname.split('/').filter(Boolean),first=parts[0]||'';
  if(!first)return req.method==='GET'?html(await dashboardHtml(readWebAsset)):json({error:'method'},405);
  if(first==='login')return login(req,url,env);
  if(first==='logout')return new Response(null,{status:303,headers:{...SEC,Location:'/','Set-Cookie':clearCookie()}});
  if(first==='api'){
   if(parts[1]==='agent'){
    let slug='default';
    try{const b=await req.clone().json();slug=toSlug(b?.project?.slug||b?.project?.name||b?.projectKey)}catch{}
    return await worker.fetch(req,{BUCKET:bucketFor(slug,env),BRIDGE_KEY:env.BRIDGE_KEY,base:'/'+slug,authed:false});
   }
   if(parts[1]==='dashboard'&&parts.length===2){
    if(req.method!=='GET')return json({error:'method'},405);
    return json(dashboardData(await projectSnapshots(env),isAuthed(req,env)));
   }
   if(!isAuthed(req,env))return json({error:'signin_required'},401);
   if(parts[1]==='projects')return json({projects:await listProjects(env)});
   return json({error:'not_found',hint:'use /<slug>/api/*'},404);
  }
  if(!SLUG.test(first)||RESERVED.has(first))return json({error:'not_found'},404);
  if(url.pathname==='/'+first+'/api/project/delete')return await deleteProject(req,url,first,env);
  const base='/'+first,isAgent=parts[1]==='api'&&(parts[2]==='agent'||parts[2]==='uploads'&&parts.length===4);
  // Agent calls authenticate with X-Bridge-Key inside the worker; everything else needs the cookie session.
  const authed=isAuthed(req,env);
  const target=safeReturn(url.pathname);
  const entry=target!=='/'&&(req.method==='GET'||req.method==='POST');
  if(entry&&req.method==='POST'){
   if(req.headers.get('Origin')!==url.origin)return await projectLoginModal(target,env,'접속 출처를 확인하지 못했습니다. 이 페이지를 다시 열고 시도해 주세요.',403);
   const form=new URLSearchParams(await req.text());
   if(!checkPassword(form.get('password')||'',env))return await projectLoginModal(target,env,'비밀번호가 올바르지 않습니다.');
   return loginSuccess(target,env);
  }
  if(entry&&(!authed||!checkProjectEntry(req,target,env)))return await projectLoginModal(target,env);
  if(!isAgent&&!authed)return parts[1]==='api'?json({error:'signin_required'},401):Response.redirect(url.origin+'/login?returnTo=%2F',302);
  const response=await worker.fetch(req,{BUCKET:bucketFor(first,env),BRIDGE_KEY:env.BRIDGE_KEY,base,authed,readWebAsset});
  if(!entry)return response;
  const headers=new Headers(response.headers);
  headers.append('Set-Cookie',projectEntryCookie(target,'',env));
  return new Response(response.body,{status:response.status,headers});
 }catch(e){
  if(e instanceof SupabaseConfigError){
   console.error(e.message);
   return json({error:'storage_not_configured'},503);
  }
  if(env.DEBUG_ERR)console.error(e);
  return json({error:'서버 오류. 잠시 후 다시 시도해 주세요.'},500);
 }
}

export default {fetch:req=>handle(req)};
export {projectPrefix};
