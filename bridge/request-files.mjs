import {readdir,lstat,realpath,rename,unlink,open} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {samePath} from './discovery.mjs';

export const FILES_DIR='확인요청';
export const MAX_BYTES=262144;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const RESERVED=/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;
export const sha256=buf=>createHash('sha256').update(buf).digest('hex');
const fail=(code,error)=>({status:'failed',code,error});
const bytesOf=s=>Buffer.byteLength(s,'utf8');
const wellFormed=s=>!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

// basename.md 한 개만 허용한다. 경로 구분자·상위 이동·ADS(:)·제어문자·Windows 예약 이름·끝의 점/공백 거절.
export function validName(name){
 if(typeof name!=='string'||!name||name.length>120||!wellFormed(name))return false;
 if(/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(name)||name.includes('..')||/[. ]$/.test(name)||/^\s/.test(name))return false;
 if(!/\.md$/i.test(name)||name.length<4)return false;
 return !RESERVED.test(name.slice(0,-3).split('.')[0].trim());
}

async function folder(workspace){
 const dir=path.join(path.resolve(workspace),FILES_DIR);
 let st;try{st=await lstat(dir)}catch(e){if(e.code==='ENOENT')return {err:fail('folder_missing','확인요청 폴더가 없습니다.')};throw e}
 if(st.isSymbolicLink()||!st.isDirectory())return {err:fail('unsafe_path','확인요청 경로가 안전한 폴더가 아닙니다.')};
 // 상위 junction까지 포함해 실제 위치가 workspace/확인요청인지 확인한다.
 const real=await realpath(dir),expected=path.join(await realpath(workspace),FILES_DIR);
 if(!samePath(real,expected))return {err:fail('unsafe_path','확인요청 경로가 작업 폴더 밖으로 연결되어 있습니다.')};
 return {dir};
}
async function target(dir,name){
 if(!validName(name))return {err:fail('bad_name','허용되지 않는 파일 이름입니다.')};
 const file=path.join(dir,name);
 let st;try{st=await lstat(file)}catch(e){if(e.code==='ENOENT')return {err:fail('file_missing','파일을 찾을 수 없습니다.')};throw e}
 if(st.isSymbolicLink()||!st.isFile())return {err:fail('unsafe_path','일반 파일이 아닙니다.')};
 if(st.size>MAX_BYTES)return {err:fail('too_large','파일이 256KB를 넘습니다.')};
 return {file};
}
async function readFileSafe(file){
 // 읽는 동안 커진 파일도 한도를 넘지 않게 한 번 더 확인한다.
 const h=await open(file,'r');try{const buf=await h.readFile();return buf}finally{await h.close()}
}
function decode(buf){
 if(buf.length>MAX_BYTES)return null;
 try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf)}catch{return null}
}
export const payloadHash=r=>sha256(JSON.stringify([r.operation,r.name??null,r.content??null,r.baseVersion??null]));

async function doList(workspace){
 const f=await folder(workspace);if(f.err)return f.err;
 const names=(await readdir(f.dir,{withFileTypes:true})).filter(e=>e.isFile()&&validName(e.name)).map(e=>e.name).sort((a,b)=>a<b?-1:a>b?1:0);
 return {status:'done',result:{files:names.map(name=>({name}))}};
}
async function doRead(workspace,r){
 const f=await folder(workspace);if(f.err)return f.err;
 const t=await target(f.dir,r.name);if(t.err)return t.err;
 const buf=await readFileSafe(t.file),content=decode(buf);
 if(content===null)return fail(buf.length>MAX_BYTES?'too_large':'not_utf8','UTF-8 텍스트로 읽을 수 없습니다.');
 return {status:'done',result:{name:r.name,content,version:sha256(buf)}};
}
async function doWrite(workspace,r,ctx){
 if(typeof r.content!=='string'||!wellFormed(r.content)||r.content.includes('\u0000'))return fail('bad_content','저장할 내용이 올바르지 않습니다.');
 if(!/^[a-f0-9]{64}$/.test(r.baseVersion||''))return fail('bad_version','기준 버전이 필요합니다.');
 const f=await folder(workspace);if(f.err)return f.err;
 const t=await target(f.dir,r.name);if(t.err)return t.err;
 const current=await readFileSafe(t.file);
 if(sha256(current)!==r.baseVersion)return fail('version_conflict','파일이 다른 곳에서 바뀌었습니다. 다시 불러온 뒤 저장해 주세요.');
 // 원래 파일의 BOM 유무를 그대로 유지한다.
 const hadBom=current.length>=3&&current[0]===0xEF&&current[1]===0xBB&&current[2]===0xBF;
 const text=r.content.replace(/^﻿/,''),out=Buffer.concat([hadBom?Buffer.from([0xEF,0xBB,0xBF]):Buffer.alloc(0),Buffer.from(text,'utf8')]);
 if(out.length>MAX_BYTES)return fail('too_large','내용이 256KB를 넘습니다.');
 if(ctx.expired())return fail('expired','요청 시간이 지나 저장하지 않았습니다.');
 ctx.beforeWrite&&await ctx.beforeWrite();
 const tmp=path.join(f.dir,'.'+r.id+'.tmp');
 try{
  const h=await open(tmp,'wx');try{await h.writeFile(out);await h.sync()}finally{await h.close()}
  // rename 직전 마지막 확인: 그 사이 외부에서 바뀌었거나 시간이 지났으면 원본을 건드리지 않는다.
  if(sha256(await readFileSafe(t.file))!==r.baseVersion){await unlink(tmp);return fail('version_conflict','파일이 다른 곳에서 바뀌었습니다. 다시 불러온 뒤 저장해 주세요.')}
  if(ctx.expired()){await unlink(tmp);return fail('expired','요청 시간이 지나 저장하지 않았습니다.')}
  await rename(tmp,t.file);
 }catch{
  // rename은 원자적이므로 여기서 실패하면 원본은 그대로다.
  try{await unlink(tmp)}catch{}
  return fail('write_failed','파일을 저장하지 못했습니다. 원본은 바뀌지 않았습니다.');
 }
 const saved=await readFileSafe(t.file),content=decode(saved);
 return {status:'done',result:{name:r.name,content:content??text,version:sha256(saved)}};
}

// 한 bridge 안에서 순차 실행하고, 쓰기는 journal에 먼저 기록한다. 같은 ID가 다시 오면 저장을 반복하지 않는다.
export function createFileHandler({workspace,journal,save,now=Date.now}){
 let tail=Promise.resolve();
 const prune=()=>{for(const[k,v]of Object.entries(journal))if(k.startsWith('file:')&&now()-v.at>3600000)delete journal[k]};
 async function run(r,{deadline}){
  if(!r||!UUID.test(r.id||'')||!['list','read','write'].includes(r.operation))return fail('bad_request','요청 형식이 올바르지 않습니다.');
  const key='file:'+r.id,hash=payloadHash(r);
  const expired=()=>now()>deadline;
  const prev=journal[key];
  if(prev){
   if(prev.hash!==hash)return fail('id_conflict','같은 ID에 다른 요청이 있습니다.');
   if(prev.status==='uncertain')return fail('uncertain','저장 도중 중단되었을 수 있습니다. 파일 내용을 확인해 주세요. 자동으로 다시 저장하지 않습니다.');
   const {hash:_h,at:_a,...out}=prev;return out;
  }
  if(expired())return fail('expired','요청 시간이 지나 처리하지 않았습니다.');
  let out,threw=false,unsaved=false;
  try{
   if(r.operation==='list')out=await doList(workspace);
   else if(r.operation==='read')out=await doRead(workspace,r);
   else out=await doWrite(workspace,r,{expired,beforeWrite:async()=>{journal[key]={status:'uncertain',hash,at:now()};try{await save()}catch(e){delete journal[key];unsaved=true;throw e}}});
  }catch{threw=true;out=unsaved?fail('internal','진행 기록을 저장하지 못해 저장하지 않았습니다.'):fail('internal','파일 요청을 처리하지 못했습니다.')}
  if(r.operation==='write'&&journal[key]){
   // 쓰기 흐름에 들어간 요청은 최종 결과를 기록한다. 예외로 끝나 결과를 모르면 모호함으로 남기고 재실행하지 않는다.
   if(threw){out=fail('uncertain','저장 도중 오류가 있었습니다. 파일 내용을 확인해 주세요.');journal[key]={status:'uncertain',hash,at:now()}}
   else journal[key]={...out,hash,at:now()};
   await save();
  }
  return out;
 }
 return {handle(r,ctx){const p=tail.then(()=>{prune();return run(r,ctx)});tail=p.catch(()=>{});return p}};
}
