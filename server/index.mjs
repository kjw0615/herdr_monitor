import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {pathToFileURL} from 'node:url';
import {handle} from '../api/index.js';
import {adminPassword} from '../lib/auth.mjs';
import {createMariaPool,mariaStorage} from '../lib/mariadb-bucket.mjs';

export function createLocalServer(env,storage){
 const requestEnv={...env,MONITOR_STORAGE:storage};
 const publicOrigin=env.MONITOR_PUBLIC_URL?new URL(env.MONITOR_PUBLIC_URL):null;
 if(publicOrigin&&(publicOrigin.protocol!=='https:'||publicOrigin.pathname!=='/'||publicOrigin.search||publicOrigin.hash||publicOrigin.username||publicOrigin.password))
  throw Error('MONITOR_PUBLIC_URL must be an HTTPS origin');
 return createServer(async (incoming,outgoing)=>{
  try{
   const target=incoming.url||'/';
   if(!target.startsWith('/')||target.startsWith('//')||target.includes('\\'))throw Error('Invalid request target');
   const localBase=new URL('http://'+(incoming.headers.host||'localhost'));
   const base=publicOrigin?.host===localBase.host?publicOrigin:localBase;
   const url=new URL(target,base);
   if(url.origin!==base.origin)throw Error('Invalid request origin');
   const headers=new Headers();
   for(const [name,value] of Object.entries(incoming.headers)){
    if(Array.isArray(value))for(const part of value)headers.append(name,part);
    else if(value!==undefined)headers.set(name,value);
   }
   const method=incoming.method||'GET';
   const options={method,headers};
   if(method!=='GET'&&method!=='HEAD'){
    options.body=Readable.toWeb(incoming);
    options.duplex='half';
   }
   const response=await handle(new Request(url,options),{...requestEnv,SESSION_COOKIE_SECURE:url.protocol==='https:'?'1':'0'});
   outgoing.statusCode=response.status;
   for(const [name,value] of response.headers)if(name!=='set-cookie')outgoing.setHeader(name,value);
   const cookies=response.headers.getSetCookie();
   if(cookies.length)outgoing.setHeader('Set-Cookie',cookies);
   if(method==='HEAD'||!response.body){outgoing.end();return}
   await pipeline(Readable.fromWeb(response.body),outgoing);
  }catch(error){
   if(env.DEBUG_ERR)console.error(error.message);
   if(outgoing.headersSent){outgoing.destroy();return}
   outgoing.writeHead(500,{'Content-Type':'application/json','Cache-Control':'no-store'});
   outgoing.end(JSON.stringify({error:'server_error'}));
  }
 });
}

async function main(){
 if(!adminPassword(process.env)||!process.env.BRIDGE_KEY)throw Error('ADMIN_PASSWORD and BRIDGE_KEY are required');
 const host=process.env.MONITOR_HOST||'127.0.0.1',port=Number(process.env.MONITOR_PORT||8787);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid MONITOR_PORT');
 const pool=createMariaPool();
 try{
  for(const table of ['monitor_kv','monitor_deleted_projects','monitor_project_locks'])
   await pool.query('SELECT 1 FROM ?? LIMIT 0',[table]);
 }
 catch(error){await pool.end();throw Error('MariaDB is not ready. Run npm run setup:mariadb first. '+error.code)}
 let server;
 try{server=createLocalServer(process.env,mariaStorage(pool))}
 catch(error){await pool.end();throw error}
 server.on('error',async error=>{console.error(error.message);await pool.end();process.exitCode=1});
 server.listen(port,host,()=>console.log('Herdr Monitor ready on http://'+host+':'+port));
 function shutdown(){
  server.close(async ()=>{await pool.end();process.exitCode=0});
  server.closeIdleConnections();
 }
 process.on('SIGINT',shutdown);
 process.on('SIGTERM',shutdown);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
