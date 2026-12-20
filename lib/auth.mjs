// Single-admin cookie session. Cookie value: <expiresMs>.<hmac>; the password itself is never stored in the cookie.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';

export const COOKIE='hm_session';
export const SESSION_MS=7*24*3600*1000;

export function adminPassword(env=process.env){
 if(env.ADMIN_PASSWORD)return env.ADMIN_PASSWORD;
 try{return String(JSON.parse(readFileSync(new URL('../config/auth.json',import.meta.url),'utf8')).password||'')}catch{return ''}
}
const secret=env=>env.SESSION_SECRET||('hm:'+adminPassword(env));
const sign=(value,env)=>createHmac('sha256',secret(env)).update(String(value)).digest('base64url');
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};

export function checkPassword(input,env=process.env){
 const pw=adminPassword(env);
 return !!pw&&typeof input==='string'&&same(createHmac('sha256','k').update(input).digest('hex'),createHmac('sha256','k').update(pw).digest('hex'));
}
export function issueSession(env=process.env,now=Date.now()){const exp=now+SESSION_MS;return exp+'.'+sign(exp,env)}
export function verifySession(token,env=process.env,now=Date.now()){
 if(typeof token!=='string'||!adminPassword(env)&&!env.SESSION_SECRET)return false;
 const [exp,sig]=token.split('.');
 return /^\d{10,16}$/.test(exp||'')&&Number(exp)>now&&!!sig&&same(sig,sign(exp,env));
}
export function readCookie(req,name=COOKIE){
 for(const part of String(req.headers.get('cookie')||'').split(/;\s*/)){const i=part.indexOf('=');if(i>0&&part.slice(0,i)===name){try{return decodeURIComponent(part.slice(i+1))}catch{return ''}}}
 return '';
}
export const isAuthed=(req,env=process.env)=>verifySession(readCookie(req),env);
const secureCookie=env=>env.SESSION_COOKIE_SECURE===undefined
 ?env.VERCEL||env.NODE_ENV==='production'
 :env.SESSION_COOKIE_SECURE==='1';
export const sessionCookie=(token,env=process.env)=>`${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS/1000}${secureCookie(env)?'; Secure':''}`;
export const clearCookie=()=>`${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

const ENTRY_COOKIE='hm_project_entry';
const ENTRY_MS=60000;
const signEntry=(expires,target,env)=>sign('project-entry:'+expires+':'+target,env);
export function issueProjectEntry(target,env=process.env,now=Date.now()){
 const expires=now+ENTRY_MS;
 return expires+'.'+signEntry(expires,target,env);
}
export function checkProjectEntry(req,target,env=process.env,now=Date.now()){
 const [expires,sig,extra]=readCookie(req,ENTRY_COOKIE).split('.');
 return extra===undefined&&/^\d{10,16}$/.test(expires||'')&&Number(expires)>now&&!!sig&&same(sig,signEntry(expires,target,env));
}
export function projectEntryCookie(target,token='',env=process.env){
 return ENTRY_COOKIE+'='+encodeURIComponent(token)+'; Path='+target+'; HttpOnly; SameSite=Lax; Max-Age='
  +(token?ENTRY_MS/1000:0)+(secureCookie(env)?'; Secure':'');
}
