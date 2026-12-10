import {IMAGE_LIMIT,imageMime,imageFileMime,cleanImageMetadata} from '../shared/chat-image.mjs';
import {readdir,lstat,realpath,rename,unlink,open} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {FILE_AREAS,MAX_FILE_BYTES,MAX_FILE_LIST,MAX_DOCUMENT_CHANGES,compareFileMetadata,fileMetadata,filePayload,fileReference,fileRefKey,fileScope,validCategory,validName,wellFormed} from '../shared/request-files.mjs';
import {samePath} from './discovery.mjs';

export const FILES_DIR='확인요청';
export const MAX_BYTES=MAX_FILE_BYTES;
export {validName};
const AREA_DIRS={image:['작업문서','이미지'],check:[FILES_DIR],plan:['작업문서','기획'],result:['작업문서','처리결과']};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export const sha256=buf=>createHash('sha256').update(buf).digest('hex');
const fail=(code,error)=>({status:'failed',code,error});
const equalPath=(a,b)=>process.platform==='win32'?samePath(a,b):a===b;

async function folder(workspace,scope){
 let dir=await realpath(workspace);
 for(const segment of [...AREA_DIRS[scope.area],...(scope.category?[scope.category]:[])]){
  dir=path.join(dir,segment);
  let st;try{st=await lstat(dir)}catch(e){if(e.code==='ENOENT')return {err:fail('folder_missing','문서 폴더가 없습니다.')};throw e}
  if(st.isSymbolicLink()||!st.isDirectory()||!equalPath(await realpath(dir),dir))
   return {err:fail('unsafe_path','문서 폴더 경로가 안전하지 않습니다.')};
 }
 return {dir};
}
async function target(dir,name,limit=MAX_BYTES){
 const file=path.join(dir,name);
 let st;
 try{
  st=await lstat(file);
  if(st.isSymbolicLink()||!st.isFile()||!equalPath(await realpath(file),file))
   return {err:fail('unsafe_path','일반 파일이 아닙니다.')};
 }catch(e){if(e.code==='ENOENT')return {err:fail('file_missing','파일을 찾을 수 없습니다.')};throw e}
 if(st.size>limit)return {err:fail('too_large','파일이 허용 용량을 넘습니다.')};
 return {file,st};
}
async function readFileSafe(workspace,ref,limit=MAX_BYTES){
 const f=await folder(workspace,ref);if(f.err)return f;
 const t=await target(f.dir,ref.name,limit);if(t.err)return t;
 const h=await open(t.file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
 try{
  const st=await h.stat(),verified=await target(f.dir,ref.name,limit);
  if(verified.err)return verified;
  if(!st.isFile()||st.dev!==verified.st.dev||st.ino!==verified.st.ino)
   return {err:fail('unsafe_path','읽는 동안 파일 경로가 변경되었습니다.')};
  const buf=Buffer.alloc(limit+1);
  let offset=0;
  while(offset<buf.length){
   const {bytesRead}=await h.read(buf,offset,buf.length-offset,offset);
   if(!bytesRead)break;
   offset+=bytesRead;
  }
  return {dir:f.dir,file:t.file,buf:buf.subarray(0,offset)};
 }finally{await h.close()}
}
function decode(buf){
 if(buf.length>MAX_BYTES)return null;
 try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf)}catch{return null}
}
export const payloadHash=r=>sha256(filePayload(r));

async function listCandidates(workspace,scope,includeCategories){
 const f=await folder(workspace,scope);if(f.err)return f;
 const entries=await readdir(f.dir,{withFileTypes:true}),candidates=[];
 for(const e of entries){
  if(e.isFile()&&validName(e.name))candidates.push(fileMetadata({...scope,name:e.name}));
  if(includeCategories&&scope.area==='check'&&!scope.category&&e.isDirectory()&&validCategory(e.name)){
   const child=await listCandidates(workspace,{...scope,category:e.name},false);
   if(!child.err)candidates.push(...child.candidates);
  }
 }
 return {candidates};
}
async function selectMetadata(workspace,candidates){
 const files=[];
 for(const row of candidates.sort(compareFileMetadata)){
  const f=await folder(workspace,row);
  if(!f.err&&!(await target(f.dir,row.name)).err)files.push(row);
  if(files.length>=MAX_FILE_LIST)break;
 }
 return files;
}
export async function collectRequestFiles(workspace){
 const candidates=[];
 for(const area of FILE_AREAS){
  const result=await listCandidates(workspace,{area,category:null},true);
  if(!result.err)candidates.push(...result.candidates);
 }
 return selectMetadata(workspace,candidates);
}
export async function collectRequestImages(workspace){
 const f=await folder(workspace,{area:'image'});if(f.err)return [];
 const entries=await readdir(f.dir,{withFileTypes:true});
 const images=[];
 for(const e of entries){
  if(!e.isFile()||!imageFileMime(e.name))continue;
  const t=await target(f.dir,e.name,IMAGE_LIMIT);
  if(!t.err&&t.st.size>0)images.push({name:e.name,date:Math.floor(t.st.mtimeMs),size:t.st.size});
 }
 images.sort((a,b)=>b.date-a.date||a.name.localeCompare(b.name,'ko'));
 return cleanImageMetadata(images);
}
async function doReadImage(workspace,r){
 const mime=imageFileMime(r.name);
 if(r.area!=='image'||r.category!=null||!mime)return fail('bad_name','허용되지 않는 이미지 경로입니다.');
 const source=await readFileSafe(workspace,r,IMAGE_LIMIT);if(source.err)return source.err;
 if(source.buf.length>IMAGE_LIMIT)return fail('too_large','이미지가 2MiB를 넘습니다.');
 if(imageMime(source.buf)!==mime)return fail('invalid_image','이미지 형식이 올바르지 않습니다.');
 return {status:'done',result:{area:'image',name:r.name,mime,size:source.buf.length,data:source.buf.toString('base64')}};
}
async function doList(workspace,r,scope){
 const result=await listCandidates(workspace,scope,r.area!==undefined);
 if(result.err)return result.err;
 const files=await selectMetadata(workspace,result.candidates);
 return {status:'done',result:{files:r.area===undefined?files.map(({name})=>({name})):files}};
}
async function doRead(workspace,ref){
 const source=await readFileSafe(workspace,ref);if(source.err)return source.err;
 const content=decode(source.buf);
 if(content===null)return fail(source.buf.length>MAX_BYTES?'too_large':'not_utf8','UTF-8 텍스트로 읽을 수 없습니다.');
 return {status:'done',result:{...ref,content,version:sha256(source.buf)}};
}
// The server manifest survives a bridge restart. Only changed bodies and removed
// references are sent; the metadata list remains a separate, body-free snapshot.
export async function documentChanges(workspace,metadata,versions){
 const remaining=new Map(versions),changed=[];
 let bytes=0,more=false;
 const append=row=>{
  const size=Buffer.byteLength(JSON.stringify(row));
  if(changed.length>=MAX_DOCUMENT_CHANGES||bytes+size>2000000){more=true;return false}
  changed.push(row);bytes+=size;return true;
 };
 for(const entry of metadata){
  const ref=fileReference(entry),key=fileRefKey(ref),prior=remaining.get(key);
  remaining.delete(key);
  const read=await doRead(workspace,ref);
  if(read.status!=='done'){
   if(prior&&['folder_missing','file_missing','unsafe_path','not_utf8','too_large'].includes(read.code)
    &&!append({...ref,version:null,previousVersion:prior.version}))break;
   continue;
  }
  const {content,version}=read.result;
  if(content.includes('\u0000')){
   if(prior&&!append({...ref,version:null,previousVersion:prior.version}))break;
   continue;
  }
  if(prior?.version!==version&&!append({...ref,content,version,previousVersion:prior?.version??null}))break;
 }
 if(!more)for(const prior of remaining.values()){
  if(!append({...fileReference(prior),version:null,previousVersion:prior.version}))break;
 }
 return {changed,more};
}
async function doWrite(workspace,r,ref,ctx){
 if(typeof r.content!=='string'||!wellFormed(r.content)||r.content.includes('\u0000'))return fail('bad_content','저장할 내용이 올바르지 않습니다.');
 if(!/^[a-f0-9]{64}$/.test(r.baseVersion||''))return fail('bad_version','기준 버전이 필요합니다.');
 const initial=await readFileSafe(workspace,ref);if(initial.err)return initial.err;
 const {buf:current,dir,file}=initial;
 if(decode(current)===null)return fail(current.length>MAX_BYTES?'too_large':'not_utf8','UTF-8 텍스트로 읽을 수 없습니다.');
 if(sha256(current)!==r.baseVersion)return fail('version_conflict','파일이 다른 곳에서 바뀌었습니다. 다시 불러온 뒤 저장해 주세요.');
 // 원래 파일의 BOM 유무를 그대로 유지한다.
 const hadBom=current.length>=3&&current[0]===0xEF&&current[1]===0xBB&&current[2]===0xBF;
 const text=r.content.replace(/^﻿/,''),out=Buffer.concat([hadBom?Buffer.from([0xEF,0xBB,0xBF]):Buffer.alloc(0),Buffer.from(text,'utf8')]);
 if(out.length>MAX_BYTES)return fail('too_large','내용이 256KB를 넘습니다.');
 if(ctx.expired())return fail('expired','요청 시간이 지나 저장하지 않았습니다.');
 ctx.beforeWrite&&await ctx.beforeWrite();
 const tmp=path.join(dir,'.'+r.id+'.tmp');
 let created=false;
 try{
  const verified=await folder(workspace,ref);
  if(verified.err||!equalPath(verified.dir,dir))return fail('unsafe_path','저장 경로가 변경되었습니다.');
  const h=await open(tmp,'wx');created=true;
  try{await h.writeFile(out);await h.sync()}finally{await h.close()}
  const latest=await readFileSafe(workspace,ref);
  if(latest.err)return latest.err;
  if(!equalPath(latest.file,file)||sha256(latest.buf)!==r.baseVersion)
   return fail('version_conflict','파일이 다른 곳에서 바뀌었습니다. 다시 불러온 뒤 저장해 주세요.');
  if(ctx.expired())return fail('expired','요청 시간이 지나 저장하지 않았습니다.');
  await rename(tmp,file);created=false;
 }catch{
  return fail('write_failed','파일을 저장하지 못했습니다. 원본은 바뀌지 않았습니다.');
 }finally{if(created)await unlink(tmp).catch(()=>{})}
 return {status:'done',result:{...ref,content:decode(out),version:sha256(out)}};
}

// 한 bridge 안에서 순차 실행하고, 쓰기는 journal에 먼저 기록한다. 같은 ID가 다시 오면 저장을 반복하지 않는다.
export function createFileHandler({workspace,journal,save,now=Date.now}){
 let tail=Promise.resolve();
 const prune=()=>{for(const[k,v]of Object.entries(journal))if(k.startsWith('file:')&&now()-v.at>3600000)delete journal[k]};
 async function run(r,{deadline}){
  if(!r||!UUID.test(r.id||'')||!['list','read','write','read_image'].includes(r.operation))return fail('bad_request','요청 형식이 올바르지 않습니다.');
  if(r.operation==='read_image'){
   if(now()>deadline)return fail('expired','요청 시간이 지났습니다.');
   try{return await doReadImage(workspace,r)}catch{return fail('internal','이미지를 읽지 못했습니다.')}
  }
  const scope=fileScope(r),ref=r.operation==='list'?null:fileReference(r);
  if(!scope||(r.operation!=='list'&&!ref))return fail('bad_name','허용되지 않는 문서 경로입니다.');
  if(r.operation==='write'&&ref.area!=='check')return fail('read_only','기획과 처리결과 문서는 읽기 전용입니다.');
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
   if(r.operation==='list')out=await doList(workspace,r,scope);
   else if(r.operation==='read')out=await doRead(workspace,ref);
   else out=await doWrite(workspace,r,ref,{expired,beforeWrite:async()=>{journal[key]={status:'uncertain',hash,at:now()};try{await save()}catch(e){delete journal[key];unsaved=true;throw e}}});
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
