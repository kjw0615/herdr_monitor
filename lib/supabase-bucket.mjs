// R2-compatible bucket adapter on top of the Supabase monitor_kv table.
// Surface used by worker/*: get(key)->{json()}|null, getMany(keys)->Map<key,value>,
// put(key,string,opts), delete(key), list({prefix,limit})->{objects:[{key}]}.
import {createClient} from '@supabase/supabase-js';

const TABLE='monitor_kv';
export class SupabaseConfigError extends Error {}
let shared;
export function createSupabase(env=process.env){
 const url=env.SUPABASE_URL?.trim(),key=env.SUPABASE_SERVICE_ROLE_KEY?.trim();
 const missing=[...(!url?['SUPABASE_URL']:[]),...(!key?['SUPABASE_SERVICE_ROLE_KEY']:[])];
 if(missing.length)throw new SupabaseConfigError('Missing required bindings: '+missing.join(', '));
 if(shared?.url===url&&shared.key===key)return shared.client;
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 shared={url,key,client};
 return client;
}
const fail=(op,error)=>{throw Object.assign(Error('supabase '+op+' failed: '+error.message),{code:error.code})};
const likeEscape=s=>s.replace(/[\\%_]/g,c=>'\\'+c);

export function supabaseBucket(client=createSupabase(),{prefix=''}={}){
 const full=k=>prefix+k;
 return {
  async get(key){
   const {data,error}=await client.from(TABLE).select('value').eq('key',full(key)).maybeSingle();
   if(error)fail('get',error);
   return data?{json:async()=>data.value,text:async()=>JSON.stringify(data.value)}:null;
  },
  async getMany(keys){
   if(!keys.length)return new Map();
   const {data,error}=await client.from(TABLE).select('key,value').in('key',Array.from(new Set(keys),full));
   if(error)fail('get many',error);
   return new Map(data.map(({key,value})=>[key.slice(prefix.length),value]));
  },
  async put(key,value){
   let parsed;try{parsed=typeof value==='string'?JSON.parse(value):value}catch{parsed=value}
   const {error}=await client.from(TABLE).upsert({key:full(key),value:parsed,updated_at:new Date().toISOString()},{onConflict:'key'});
   if(error)fail('put',error);
  },
  async takeUpload(key,projectKey){
   const {data,error}=await client.from(TABLE).delete().eq('key',full(key))
    .eq('value->>projectKey',projectKey).select('value').maybeSingle();
   if(error)fail('take upload',error);
   return data?.value;
  },
  async expireUploads(now){
   const {error}=await client.from(TABLE).delete().like('key',likeEscape(full('uploads/'))+'%')
    .lt('value->>expiresAt',String(now));
   if(error)fail('expire uploads',error);
  },
  async delete(key){
   const keys=Array.isArray(key)?key.map(full):[full(key)];
   const {error}=await client.from(TABLE).delete().in('key',keys);
   if(error)fail('delete',error);
  },
  async listDocumentVersions(docPrefix){
   const files=[];
   for(let start=0;;start+=200){
    const {data,error}=await client.from(TABLE)
     .select('area:value->>area,category:value->>category,name:value->>name,version:value->>version')
     .like('key',likeEscape(full(docPrefix))+'%').order('key').range(start,start+199);
    if(error)fail('document versions',error);
    files.push(...data);
    if(data.length<200)return files;
   }
  },
  async changeDocument(key,value,expectedVersion){
   const rowKey=full(key),table=client.from(TABLE);
   if(expectedVersion===null){
    const {error}=await table.insert({key:rowKey,value});
    if(error?.code==='23505')return false;
    if(error)fail('document insert',error);
    return true;
   }
   const change=value===null?table.delete():table.update({value,updated_at:new Date().toISOString()});
   const {data,error}=await change.eq('key',rowKey).eq('value->>version',expectedVersion).select('key').maybeSingle();
   if(error)fail('document change',error);
   return !!data;
  },
  // opts.suffix is an extension (used by the dashboard to find every project's snapshot).
  async list({prefix:p='',limit=1000,suffix=''}={}){
   const {data,error}=await client.from(TABLE).select('key').like('key',likeEscape(full(p))+'%'+(suffix?likeEscape(suffix):'')).order('key').limit(Math.min(Math.max(limit,1),1000));
   if(error)fail('list',error);
   return {objects:data.map(r=>({key:r.key.slice(prefix.length)})),truncated:data.length>=limit};
  }
 };
}
// Per-project isolation: every key lives under projects/<slug>/.
export const projectPrefix=slug=>'projects/'+slug+'/';
export async function deleteProjectData(client,slug,projectKey){
 const {data,error}=await client.rpc('delete_monitor_project',{project_slug:slug,expected_key:projectKey});
 if(error)fail('delete project',error);
 if(!['deleted','missing','mismatch'].includes(data))throw Error('Unexpected project deletion result');
 return data;
}
export const projectBucket=(client,slug)=>supabaseBucket(client,{prefix:projectPrefix(slug)});
