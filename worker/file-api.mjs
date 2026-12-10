import {DASHBOARD_STALE_MS} from '../shared/dashboard-events.mjs';
import {IMAGE_LIMIT,imageMime,imageFileMime} from '../shared/chat-image.mjs';
import {MAX_FILE_BYTES,MAX_FILE_LIST,MAX_DOCUMENT_CHANGES,cleanFileMetadata,filePayload,fileReference,fileRefKey,fileScope,sameFile,validName,wellFormed} from '../shared/request-files.mjs';
// 확인요청 .md 파일 API 큐. 명령/캡처 큐(pending/, commands/)와 완전히 별도로 files/ 아래에만 보관한다.
const FILE_UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const FILE_HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const FILE_TTL=60000;          // 요청 유효시간. bridge는 이 시간이 지나면 저장하지 않는다.
const FILE_GRACE=20000;        // 늦게 도착하는 ACK를 기다리는 여유. UI에는 만료 표시를 이 뒤에 한다.
const FILE_KEEP=86400000;
const fileJson=(v,s=200)=>Response.json(v,{status:s,headers:FILE_HEADERS});
const fileRead=async(b,k)=>{const o=await b.get(k);return o?o.json():null};
const filePut=(b,k,v)=>b.put(k,JSON.stringify(v),{httpMetadata:{contentType:'application/json'}});
const fileBytes=s=>new TextEncoder().encode(s).length;
const fileHex=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
export {validName as fileNameOk};

const validVersion=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const cacheableContent=value=>typeof value==='string'&&wellFormed(value)&&!value.includes('\u0000')&&fileBytes(value)<=MAX_FILE_BYTES;
const documentsPrefix=async projectKey=>'files/documents/'+await fileHex(projectKey)+'/';
const documentKey=async (prefix,ref)=>prefix+await fileHex(fileRefKey(ref));
async function documentVersions(bucket,prefix){
 const files=await bucket.listDocumentVersions(prefix);
 return files.flatMap(doc=>{
  const ref=fileReference(doc);
  return ref&&validVersion(doc.version)?[{...ref,version:doc.version}]:[];
 });
}
async function cachedDocument(bucket,projectKey,ref){
 const prefix=await documentsPrefix(projectKey),key=await documentKey(prefix,ref);
 const doc=await fileRead(bucket,key);
 return doc&&sameFile(ref,doc)&&validVersion(doc.version)&&cacheableContent(doc.content)?doc:null;
}
async function updateDocument(bucket,prefix,doc,expectedVersion){
 const ref=fileReference(doc),key=await documentKey(prefix,ref),prior=await fileRead(bucket,key);
 if((prior?.version??null)===doc.version)return true;
 if(expectedVersion!==undefined&&(prior?.version??null)!==expectedVersion)return false;
 const value=doc.version===null?null:{...ref,version:doc.version,content:doc.content};
 return bucket.changeDocument(key,value,prior?.version??null);
}

export async function agentDocuments(p,b,bucket){
 if(p!=='/api/agent/file-versions'&&p!=='/api/agent/file-documents')return null;
 const snapshot=await fileRead(bucket,'snapshot'),projectKey=snapshot?.project?.key;
 if(!projectKey||projectKey==='legacy'||b?.projectKey!==projectKey)return fileJson({error:'project_mismatch'},409);
 const prefix=await documentsPrefix(projectKey);
 if(p==='/api/agent/file-versions')return fileJson({files:await documentVersions(bucket,prefix)});
 if(!Array.isArray(b.changed)||!b.changed.length||b.changed.length>MAX_DOCUMENT_CHANGES)
  return fileJson({error:'invalid_documents'},400);
 const changes=new Map();
 for(const input of b.changed){
  const ref=fileReference(input);
  if(!ref||input.area===undefined)return fileJson({error:'invalid_document_path'},400);
  if(input.previousVersion!==null&&!validVersion(input.previousVersion))return fileJson({error:'invalid_previous_version'},400);
  if(input.version!==null&&(!validVersion(input.version)||!cacheableContent(input.content)||await fileHex(input.content)!==input.version))
   return fileJson({error:'invalid_document_version'},400);
  const key=fileRefKey(ref);
  if(changes.has(key))return fileJson({error:'duplicate_document'},400);
  changes.set(key,{...ref,version:input.version,content:input.content,previousVersion:input.previousVersion});
 }
 for(const doc of changes.values())if(!await updateDocument(bucket,prefix,doc,doc.previousVersion))
  return fileJson({error:'document_version_conflict'},409);
 return fileJson({ok:true});
}

async function fileExpire(bucket,r){
 // ACK가 오지 않은 요청만 만료 처리한다. 이미 결과가 있으면 그대로 둔다.
 const done=await fileRead(bucket,'files/result/'+r.id);if(done)return done;
 const out={id:r.id,status:'failed',code:'expired',error:'PC가 제때 처리하지 못했습니다. 저장되지 않았을 수 있으니 다시 불러와 확인해 주세요.',at:Date.now()};
 await filePut(bucket,'files/result/'+r.id,out);await bucket.delete('files/pending/'+r.id);return out;
}
async function fileCleanup(bucket){
 const list=await bucket.list({prefix:'files/req/',limit:1000});
 if(list.objects.length<100)return list.objects.length;
 await Promise.all(list.objects.map(async o=>{const r=await fileRead(bucket,o.key);if(r&&Date.now()-r.createdAt>FILE_KEEP){await bucket.delete(o.key);await bucket.delete('files/result/'+r.id);await bucket.delete('files/pending/'+r.id)}}));
 return list.objects.length;
}
// 로그인 사용자용: POST /api/files, GET /api/files?id=. 해당 없으면 null.
export async function userFiles(req,url,bucket){
 if(url.pathname!=='/api/files')return null;
 if(req.method==='GET'){
  const id=url.searchParams.get('id');if(!FILE_UUID.test(id||''))return fileJson({error:'bad_request',code:'bad_request'},400);
  const done=await fileRead(bucket,'files/result/'+id);
  if(done){
   if(done.result?.area==='image'&&Date.now()-done.at>120000){await bucket.delete('files/result/'+id);return fileJson({error:'expired',code:'expired'},410)}
   const {at,...out}=done;return fileJson(out)
  }
  const r=await fileRead(bucket,'files/req/'+id);if(!r)return fileJson({error:'unknown_request',code:'unknown_request'},404);
  if(Date.now()>r.expiresAt+FILE_GRACE){const {at,...out}=await fileExpire(bucket,r);return fileJson(out)}
  return fileJson({id,status:'pending'});
 }
 if(req.method!=='POST')return fileJson({error:'method'},405);
 if(req.headers.get('Origin')!==url.origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return fileJson({error:'origin'},403);
 const text=await req.text();if(text.length>1600000)return fileJson({error:'too_large',code:'too_large'},413);
 let b;try{b=JSON.parse(text)}catch{return fileJson({error:'bad_request',code:'bad_request'},400)}
 if(!b||typeof b!=='object'||!FILE_UUID.test(b.id||'')||!['list','read','write'].includes(b.operation))return fileJson({error:'요청 형식을 확인해 주세요.',code:'bad_request'},400);
 const image=b.area==='image';
 if(image&&b.operation!=='read')return fileJson({error:'read_only'},403);
 if(image&&(b.category!=null||!imageFileMime(b.name)))return fileJson({error:'bad_name'},400);
 const op=image?'read_image':b.operation,name=op==='list'?null:b.name,content=op==='write'?b.content:null,baseVersion=op==='write'?b.baseVersion:null;
 const scope=image?{area:'image',category:null}:fileScope(b),structured=b.area!==undefined||b.category!=null;
 if(!scope||(!image&&op!=='list'&&!fileReference(b)))return fileJson({error:'허용되지 않는 문서 경로입니다.',code:'bad_name'},400);
 if(op==='write'&&scope.area!=='check')return fileJson({error:'기획과 처리결과 문서는 읽기 전용입니다.',code:'read_only'},403);
 const payload={operation:op,...(structured?scope:{}),name,content,baseVersion};
 if(op==='write'){
  if(typeof content!=='string'||!wellFormed(content)||content.includes('\u0000'))return fileJson({error:'저장할 내용이 올바르지 않습니다.',code:'bad_content'},400);
  if(fileBytes(content)>MAX_FILE_BYTES)return fileJson({error:'내용이 256KB를 넘습니다.',code:'too_large'},413);
  if(!/^[a-f0-9]{64}$/.test(baseVersion||''))return fileJson({error:'기준 버전이 필요합니다.',code:'bad_version'},400);
 }
 const hash=await fileHex(filePayload(payload)),previous=await fileRead(bucket,'files/req/'+b.id);
 if(previous){if(previous.hash!==hash)return fileJson({error:'ID 충돌',code:'id_conflict'},409);return fileJson({id:b.id,status:'queued',duplicate:true})}
 const snapshot=await fileRead(bucket,'snapshot'),projectKey=snapshot?.project?.key;
 if(b.projectKey!==undefined&&b.projectKey!==projectKey)return fileJson({error:'프로젝트 연결이 변경되었습니다.',code:'project_mismatch'},409);
 if(!projectKey||projectKey==='legacy')return fileJson({error:'프로젝트가 연결되지 않았습니다.',code:'project_unbound'},409);
 if(op==='read'){
  const result=await cachedDocument(bucket,projectKey,fileReference(payload));
  if(result)return fileJson({id:b.id,status:'done',result});
 }
 if(Date.now()-snapshot.updatedAt>=DASHBOARD_STALE_MS)return fileJson({error:'PC 연결을 확인해 주세요.',code:'bridge_offline'},409);
 if(await fileCleanup(bucket)>=300)return fileJson({error:'파일 요청 기록 한도에 도달했습니다.',code:'busy'},429);
 const pending=await bucket.list({prefix:'files/pending/',limit:100});if(pending.objects.length>=20)return fileJson({error:'처리 중인 요청이 많습니다.',code:'busy'},429);
 const now=Date.now(),r={id:b.id,...payload,hash,projectKey,createdAt:now,expiresAt:now+FILE_TTL};
 await filePut(bucket,'files/req/'+b.id,r);await filePut(bucket,'files/pending/'+b.id,r);
 return fileJson({id:b.id,status:'queued'},201);
}
// /api/agent/work 응답에 넣을 요청. 현재 프로젝트와 맞고 만료되지 않은 것만 오래된 순으로 최대 5개.
export async function pendingFiles(bucket,projectKey){
 const list=await bucket.list({prefix:'files/pending/',limit:100});
 const items=await Promise.all(list.objects.map(async o=>{
  const r=await fileRead(bucket,o.key);if(!r)return null;
  if(Date.now()>r.expiresAt+FILE_GRACE){await fileExpire(bucket,r);return null}
  if(Date.now()>r.expiresAt||!projectKey||r.projectKey!==projectKey)return null;
  const {hash,...out}=r;return out;
 }));
 return items.filter(Boolean).sort((a,b)=>a.createdAt-b.createdAt).slice(0,5);
}
// bridge 결과 ACK: POST /api/agent/files-result. 해당 없으면 null.
export async function agentFileResult(p,b,bucket){
 if(p!=='/api/agent/files-result')return null;
 if(!FILE_UUID.test(b.id||'')||!['done','failed'].includes(b.status))return fileJson({error:'bad_request'},400);
 const r=await fileRead(bucket,'files/req/'+b.id);if(!r)return fileJson({error:'missing'},404);
 if(!b.projectKey||b.projectKey!==r.projectKey)return fileJson({error:'project_mismatch'},409);
 if((r.area!==undefined||b.payloadHash!==undefined)&&b.payloadHash!==r.hash)return fileJson({error:'payload_mismatch'},409);
 const existing=await fileRead(bucket,'files/result/'+b.id);
 // 시간 초과로 먼저 만료 표시된 요청이라도 PC가 실제로 처리한 결과가 오면 그 사실로 바로잡는다.
 if(existing&&existing.code!=='expired')return fileJson({ok:true,duplicate:true});
 let out;
 if(b.status==='done'){
  const res=b.result,okContent=c=>typeof c==='string'&&fileBytes(c)<=MAX_FILE_BYTES+3,okVersion=v=>/^[a-f0-9]{64}$/.test(v||'');
  if(r.operation==='read_image'){
   const {name,mime,size,data}=res||{};
   if(res?.area==='image'&&name===r.name&&mime&&mime===imageFileMime(name)&&Number.isSafeInteger(size)&&size>0&&size<=IMAGE_LIMIT
    &&typeof data==='string'&&data.length===4*Math.ceil(size/3)){
    const bytes=Buffer.from(data,'base64');
    if(bytes.length===size&&bytes.toString('base64')===data&&imageMime(bytes)===mime)
     out={id:r.id,status:'done',result:{area:'image',name,mime,size,data}};
   }
  }else if(r.operation==='list'&&Array.isArray(res?.files)&&res.files.length<=MAX_FILE_LIST){
   if(r.area===undefined&&res.files.every(f=>validName(f?.name)))
    out={id:r.id,status:'done',result:{files:res.files.map(f=>({name:f.name}))}};
   else if(r.area!==undefined&&res.files.every(f=>f?.area===r.area&&(!r.category||r.category===f.category)&&fileReference(f)))
    out={id:r.id,status:'done',result:{files:cleanFileMetadata(res.files)}};
  }else if(r.operation!=='list'&&(r.area===undefined||res?.area===r.area)&&sameFile(r,res)&&okContent(res?.content)&&okVersion(res?.version))
   out={id:r.id,status:'done',result:{...fileReference(r),content:res.content,version:res.version}};
 }else out={id:r.id,status:'failed',code:String(b.code||'failed').replace(/[^a-z_]/g,'').slice(0,40)||'failed',error:String(b.error||'파일 요청을 처리하지 못했습니다.').slice(0,300)};
 if(!out)out={id:r.id,status:'failed',code:'invalid_result',error:'PC 응답 형식이 올바르지 않습니다.'};
 if(r.operation==='write'&&out.status==='done'){
  const doc=out.result;
  if(!cacheableContent(doc.content)||await fileHex(doc.content)!==doc.version)
   return fileJson({error:'invalid_document_version'},400);
  const prefix=await documentsPrefix(r.projectKey);
  if(!await updateDocument(bucket,prefix,doc))return fileJson({error:'document_write_retry'},503);
 }
 await filePut(bucket,'files/result/'+r.id,{...out,at:Date.now()});
 // 결과가 정해졌으니 저장 내용은 더 보관하지 않는다.
 await filePut(bucket,'files/req/'+r.id,{...r,content:null});await bucket.delete('files/pending/'+r.id);
 return fileJson({ok:true});
}
