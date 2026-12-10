import {IMAGE_LIMIT,imageMime} from '../shared/chat-image.mjs';
import {UUID_V4 as UUID} from '../shared/session-create.mjs';
const json=(value,status)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const read=async(bucket,key)=>(await bucket.get(key))?.json();
const key=id=>'uploads/'+id;
const valid=(upload,projectKey)=>upload&&upload.projectKey===projectKey&&upload.expiresAt>Date.now();
export const validAttachments=ids=>ids===undefined||Array.isArray(ids)&&ids.length<=3&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&UUID.test(id));
export async function uploadsReady(bucket,ids,projectKey){
 return (await Promise.all(ids.map(id=>read(bucket,key(id))))).every(upload=>valid(upload,projectKey));
}
export async function uploadImage(req,url,bucket){
 if(req.method!=='POST')return json({error:'method'},405);
 if(req.headers.get('Origin')!==url.origin)return json({error:'origin'},403);
 const projectKey=(await read(bucket,'snapshot'))?.project?.key;
 if(!projectKey||projectKey==='legacy')return json({error:'project_unbound'},409);
 const claimed=req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
 if(!['image/png','image/jpeg','image/webp','application/octet-stream'].includes(claimed))return json({error:'unsupported_image'},415);
 if(Number(req.headers.get('Content-Length'))>IMAGE_LIMIT)return json({error:'too_large'},413);
 const reader=req.body?.getReader(),buffer=new Uint8Array(IMAGE_LIMIT);
 let size=0;
 if(reader)try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   if(size+value.length>IMAGE_LIMIT){await reader.cancel();return json({error:'too_large'},413)}
   buffer.set(value,size);size+=value.length;
  }
 }finally{reader.releaseLock()}
 const mime=imageMime(buffer.subarray(0,size));
 if(!mime||(claimed!=='application/octet-stream'&&mime!==claimed))return json({error:'invalid_image'},415);
 await bucket.expireUploads(Date.now());
 const id=crypto.randomUUID();
 await bucket.put(key(id),JSON.stringify({projectKey,size,mime,expiresAt:Date.now()+600000,data:Buffer.from(buffer.subarray(0,size)).toString('base64')}));
 return json({id,size,mime},201);
}
export async function downloadImage(req,url,bucket,bridgeKey,id){
 if(!bridgeKey||req.headers.get('X-Bridge-Key')!==bridgeKey)return json({error:'unauthorized'},401);
 if(req.method!=='GET')return json({error:'method'},405);
 const commandId=url.searchParams.get('commandId');
 if(!UUID.test(id)||!UUID.test(commandId||''))return json({error:'not_found'},404);
 const [command,snapshot]=await Promise.all([read(bucket,'pending/'+commandId),read(bucket,'snapshot')]);
 if(!command||command.projectKey!==snapshot?.project?.key||command.expiresAt<=Date.now()||!command.attachmentIds?.includes(id))return json({error:'not_found'},404);
 const upload=await read(bucket,key(id));
 if(!valid(upload,command.projectKey))return json({error:'not_found'},404);
 const taken=await bucket.takeUpload(key(id),command.projectKey);
 if(!valid(taken,command.projectKey))return json({error:'not_found'},404);
 return new Response(Buffer.from(taken.data,'base64'),{headers:{'Content-Type':taken.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
