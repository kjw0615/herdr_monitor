// Vercel entry. All paths are rewritten here by vercel.json.
//   GET /                      public dashboard (all projects + session status, no screen text)
//   /login, /logout            cookie session (ADMIN_PASSWORD or config/auth.json)
//   /<slug>[/requests]         cookie auth -> monitor UI
//   /<slug>/api/*              cookie auth -> monitor API
//   /<slug>/api/agent/*        X-Bridge-Key auth (BRIDGE_KEY) handled by the worker
//   /api/projects              cookie auth -> project list as JSON
import worker from '../worker/index.js';
import {createSupabase,projectBucket,supabaseBucket,projectPrefix} from '../lib/supabase-bucket.mjs';
import {isAuthed,checkPassword,issueSession,sessionCookie,clearCookie} from '../lib/auth.mjs';

const SLUG=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$/;
const toSlug=s=>String(s||'default').trim().replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^[-_]+|[-_]+$/g,'').slice(0,60)||'default';
const RESERVED=new Set(['api','login','logout','favicon.ico']);
const SEC={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(v,s=200,h={})=>Response.json(v,{status:s,headers:{...SEC,...h}});
const html=(body,s=200,h={})=>new Response(body,{status:s,headers:{...SEC,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",...h}});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buckets=new Map(); // one scoped bucket per slug so the worker's per-bucket receipt cache survives between requests
const bucketFor=(slug,env)=>{let b=buckets.get(slug);if(!b){b=projectBucket(createSupabase(env),slug);buckets.set(slug,b)}return b};

const PAGE_CSS='body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f4f6f4;color:#1c2a20}main{max-width:960px;margin:0 auto;padding:28px 20px}h1{font-size:22px;margin:0 0 4px}.sub{color:#5b6b60;margin:0 0 22px}.card{background:#fff;border:1px solid #d9e0da;border-radius:10px;padding:16px 18px;margin:0 0 14px}.card h2{font-size:16px;margin:0 0 4px}.card h2 a{color:inherit}.meta{color:#5b6b60;font-size:13px}ul{list-style:none;padding:0;margin:10px 0 0}li{display:flex;gap:8px;align-items:center;padding:3px 0}.dot{width:10px;height:10px;border-radius:50%;background:#9aa59d;flex:none}.working{background:#2e9d4f}.done{background:#2f6fd6}.idle{background:#2e9d4f}.waiting{background:#d9a400}.error,.finished,.offline{background:#d33}form{display:flex;gap:8px;flex-direction:column;max-width:320px}input,button{font:inherit;padding:9px 11px;border-radius:7px;border:1px solid #b8c4bb}button{background:#1f5a34;color:#fff;border:0;cursor:pointer}.err{color:#b00020}@media(prefers-color-scheme:dark){body{background:#141a16;color:#e3ebe5}.card{background:#1c241f;border-color:#2f3b33}.meta,.sub{color:#9fb0a4}input{background:#1c241f;color:inherit;border-color:#3a493f}}';

async function listProjects(env){
 const client=createSupabase(env),root=supabaseBucket(client);
 const {objects}=await root.list({prefix:'projects/',suffix:'/snapshot',limit:200});
 const out=await Promise.all(objects.map(async o=>{
  const m=o.key.match(/^projects\/([a-z0-9][a-z0-9-]{0,39})\/snapshot$/);if(!m)return null;
  const obj=await root.get(o.key),snap=obj?await obj.json():null;if(!snap)return null;
  const stale=Date.now()-(snap.updatedAt||0)>30000;
  return {slug:m[1],name:snap.project?.name||m[1],updatedAt:snap.updatedAt||0,online:!stale,
   sessions:(snap.sessions||[]).map(s=>({label:s.label||s.name||s.id,agent:s.agent,state:s.state,status:stale?'offline':(s.state==='live'?s.status||'idle':s.state||'finished')}))};
 }));
 return out.filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name));
}

async function dashboard(env){
 let projects=[],failure='';
 try{projects=await listProjects(env)}catch{failure='저장소에 연결하지 못했습니다.'}
 const cards=projects.map(p=>`<section class="card"><h2><a href="/${esc(p.slug)}">${esc(p.name)}</a></h2><div class="meta">${p.online?'PC 연결됨':'PC 연결 끊김'} · 세션 ${p.sessions.length}개${p.updatedAt?' · '+esc(new Date(p.updatedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})):''}</div><ul>${p.sessions.map(s=>`<li><span class="dot ${esc(s.status)}"></span>${esc(s.label)} <span class="meta">${esc(s.agent)} · ${esc(s.status)}</span></li>`).join('')||'<li class="meta">세션 없음</li>'}</ul></section>`).join('');
 return html(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Herdr Monitor</title><style>${PAGE_CSS}</style></head><body><main><h1>Herdr Monitor</h1><p class="sub">전체 프로젝트와 세션 현황 · 화면 내용과 작업 전달은 로그인 후 프로젝트 페이지에서 볼 수 있습니다.</p>${failure?`<p class="err">${esc(failure)}</p>`:''}${cards||(failure?'':'<p class="meta">연결된 프로젝트가 없습니다.</p>')}<p><a href="/login">로그인</a></p></main><script>setTimeout(()=>location.reload(),15000)</script></body></html>`);
}

function safeReturn(v){return typeof v==='string'&&/^\/[a-z0-9/-]*$/.test(v)&&!v.startsWith('//')?v:'/'}
function loginPage(returnTo,error=''){
 return html(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>로그인 · Herdr Monitor</title><style>${PAGE_CSS}</style></head><body><main><h1>로그인</h1><p class="sub">관리자 비밀번호를 입력하세요.</p>${error?`<p class="err">${esc(error)}</p>`:''}<form method="post" action="/login"><input type="hidden" name="returnTo" value="${esc(returnTo)}"><input type="password" name="password" autocomplete="current-password" autofocus required><button>로그인</button></form></main></body></html>`,error?401:200);
}

async function login(req,url,env){
 if(req.method==='GET')return loginPage(safeReturn(url.searchParams.get('returnTo')));
 if(req.method!=='POST')return json({error:'method'},405);
 const reqOrigin=req.headers.get('Origin'),host=req.headers.get('x-forwarded-host')||url.host;
 if(reqOrigin){try{if(new URL(reqOrigin).host!==host)return json({error:'origin'},403)}catch{return json({error:'origin'},403)}}
 const form=new URLSearchParams(await req.text());
 if(!checkPassword(form.get('password')||'',env))return loginPage(safeReturn(form.get('returnTo')),'비밀번호가 올바르지 않습니다.');
 return new Response(null,{status:303,headers:{...SEC,Location:safeReturn(form.get('returnTo')),'Set-Cookie':sessionCookie(issueSession(env),env)}});
}

export async function handle(req,env=process.env){
 try{
  const url=new URL(req.url),parts=url.pathname.split('/').filter(Boolean),first=parts[0]||'';
  if(!first)return req.method==='GET'?await dashboard(env):json({error:'method'},405);
  if(first==='login')return login(req,url,env);
  if(first==='logout')return new Response(null,{status:303,headers:{...SEC,Location:'/','Set-Cookie':clearCookie()}});
  if(first==='api'){
   if(parts[1]==='agent'){
    let slug='default';
    try{const b=await req.clone().json();slug=toSlug(b?.project?.slug||b?.project?.name||b?.projectKey)}catch{}
    return await worker.fetch(req,{BUCKET:bucketFor(slug,env),BRIDGE_KEY:env.BRIDGE_KEY,base:'/'+slug,authed:false});
   }
   if(!isAuthed(req,env))return json({error:'signin_required'},401);
   if(parts[1]==='projects')return json({projects:await listProjects(env)});
   return json({error:'not_found',hint:'use /<slug>/api/*'},404);
  }
  if(!SLUG.test(first)||RESERVED.has(first))return json({error:'not_found'},404);
  const base='/'+first,isAgent=parts[1]==='api'&&parts[2]==='agent';
  // Agent calls authenticate with X-Bridge-Key inside the worker; everything else needs the cookie session.
  const authed=isAuthed(req,env);
  if(!isAgent&&!authed)return parts[1]==='api'?json({error:'signin_required'},401):Response.redirect(url.origin+'/login?returnTo='+encodeURIComponent(url.pathname),302);
  return await worker.fetch(req,{BUCKET:bucketFor(first,env),BRIDGE_KEY:env.BRIDGE_KEY,base,authed});
 }catch(e){if(env.DEBUG_ERR)console.error(e);
  return json({error:'서버 오류. 잠시 후 다시 시도해 주세요.'},500);
 }
}

export default {fetch:req=>handle(req)};
export {projectPrefix};
