import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {createMariaPool,mariaStorage} from '../lib/mariadb-bucket.mjs';
import {createLocalServer} from '../server/index.mjs';

// Run against a disposable MariaDB initialized with the application account.
test('MariaDB storage and local HTTP routes', {skip:process.env.MARIADB_INTEGRATION_TEST!=='1'},async ()=>{
 const pool=createMariaPool(),storage=mariaStorage(pool);
 const env={...process.env,BRIDGE_KEY:randomUUID(),ADMIN_PASSWORD:randomUUID()};
 const server=createLocalServer(env,storage);
 const suffix=randomUUID().slice(0,8);
 const slug='test_'+suffix,nearby='testX'+suffix,live='live_'+suffix;
 const bucket=storage.bucketFor(slug),other=storage.bucketFor(nearby);
 try{
  const [[db]]=await pool.query('SELECT VERSION() AS version,DATABASE() AS db,CURRENT_USER() AS user');
  assert.match(db.version,/MariaDB/);
  assert.equal(db.db,'herdr_monitor');
  assert.match(db.user,/^herdr_user@/);
  await assert.rejects(pool.query('CREATE TABLE forbidden_table (id INT)'),{code:'ER_TABLEACCESS_DENIED_ERROR'});
  await bucket.put('snapshot',{project:{key:'old'},sessions:[]});
  await other.put('snapshot',{project:{key:'other'},sessions:[]});
  await bucket.put('keys/A',{value:1});
  await bucket.put('keys/a',{value:2});
  await bucket.put('keys/a_b',{value:'underscore'});
  await bucket.put('keys/aXb',{value:'separate'});
  assert.deepEqual(await bucket.getMany(['keys/A','keys/a','missing']),new Map([['keys/A',{value:1}],['keys/a',{value:2}]]));
  assert.deepEqual((await bucket.list({prefix:'keys/a_'})).objects,[{key:'keys/a_b'}]);
  await bucket.put('plain','hello');
  assert.equal(await (await bucket.get('plain')).json(),'hello');
  assert.equal(await bucket.get('missing'),null);
  assert.equal((await bucket.getMany([])).size,0);

  const doc={area:'check',category:null,name:'unicode-\uD14C\uC2A4\uD2B8.md',version:'v1',content:'body'};
  const docKey='files/documents/x';
  assert.equal(await bucket.changeDocument(docKey,doc,null),true);
  assert.equal(await bucket.changeDocument(docKey,doc,null),false);
  assert.deepEqual(await bucket.listDocumentVersions('files/documents/'),[{area:'check',category:null,name:doc.name,version:'v1'}]);
  const changes=await Promise.all([bucket.changeDocument(docKey,{...doc,version:'v2'},'v1'),bucket.changeDocument(docKey,{...doc,version:'v3'},'v1')]);
  assert.equal(changes.filter(Boolean).length,1);
  const updated=(await (await bucket.get(docKey)).json()).version;
  assert.equal(await bucket.changeDocument(docKey,null,updated),true);

  await bucket.put('uploads/a',{projectKey:'old',expiresAt:Date.now()+10000});
  assert.equal(await bucket.takeUpload('uploads/a','wrong'),undefined);
  const takes=await Promise.all([bucket.takeUpload('uploads/a','old'),bucket.takeUpload('uploads/a','old')]);
  assert.equal(takes.filter(Boolean).length,1);
  await bucket.put('uploads/expired',{projectKey:'old',expiresAt:1});
  await bucket.expireUploads(Date.now());
  assert.equal(await bucket.get('uploads/expired'),null);

  assert.equal(await storage.deleteProject(slug,'wrong'),'mismatch');
  assert.equal(await storage.deleteProject(slug,'old'),'deleted');
  assert.equal(await storage.deleteProject(slug,'old'),'deleted');
  assert.ok(await other.get('snapshot'));
  await assert.rejects(bucket.put('snapshot',{project:{key:'old'}}),{code:'PT410'});
  await assert.rejects(bucket.put('pending/a',{}),{code:'PT410'});
  await bucket.put('snapshot',{project:{key:'new'},sessions:[]});
  await bucket.put('pending/a',{});

  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const sync={project:{name:'Local test',key:'live-key'},sessions:[{id:'t123',createdMs:123,state:'live',status:'done',agent:'codex',text:'hello',screenUpdatedAt:1,completionId:'completion'}]};
  const agent=(path,body)=>fetch(base+'/'+live+'/api/agent/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':env.BRIDGE_KEY},body:JSON.stringify(body)});
  assert.equal((await fetch(base+'/')).status,200);
  assert.equal((await fetch(base+'/api/dashboard')).status,200);
  assert.equal((await agent('sync',sync)).status,200);
  const dashboard=await (await fetch(base+'/api/dashboard')).json();
  assert.ok(dashboard.projects.some(project=>project.slug===live&&project.sessionCount===1));
  assert.equal((await fetch(base+'/api/projects')).status,401);
  const login=await fetch(base+'/login',{method:'POST',body:new URLSearchParams({password:env.ADMIN_PASSWORD}),redirect:'manual'});
  assert.equal(login.status,303);
  const cookie=login.headers.getSetCookie()[0].split(';')[0];
  const headers={Cookie:cookie};
  assert.equal((await fetch(base+'/api/projects',{headers})).status,200);
  const state=await (await fetch(base+'/'+live+'/api/state?visible=t123:123',{headers})).json();
  assert.equal(state.snapshot.project.key,'live-key');
  assert.equal(state.snapshot.sessions[0].text,'hello');
  assert.equal((await agent('screen',{sessionId:'t123',createdMs:123,projectKey:'live-key',text:'latest',screenUpdatedAt:10})).status,200);
  const current=await (await fetch(base+'/'+live+'/api/state?visible=t123:123',{headers})).json();
  assert.equal(current.snapshot.sessions[0].text,'latest');
  const entry=await fetch(base+'/'+live,{method:'POST',headers:{Origin:base,Cookie:cookie},body:new URLSearchParams({password:env.ADMIN_PASSWORD}),redirect:'manual'});
  assert.equal(entry.status,303);
  assert.equal(entry.headers.getSetCookie().length,2);
  const projectCookies=entry.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
  assert.equal((await fetch(base+'/'+live,{headers:{Cookie:projectCookies}})).status,200);
  const deletion=await fetch(base+'/'+live+'/api/project/delete',{method:'POST',headers:{...headers,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({projectKey:'live-key',password:env.ADMIN_PASSWORD})});
  assert.equal(deletion.status,200);
  assert.equal((await agent('sync',sync)).status,410);
 }finally{
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  await pool.end();
 }
});
