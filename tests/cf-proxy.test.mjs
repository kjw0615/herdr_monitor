import test from 'node:test';
import assert from 'node:assert/strict';
import {proxyRequest} from '../worker/cf-entry.js';

const publicOrigin='https://monitor.jw-studio.workers.dev';
const upstreamOrigin='http://kjw0615.iptime.org:8787';

test('proxy preserves route, query, method, binary body and application headers',async ()=>{
 const body=Uint8Array.from([0,255,127,42]);
 const incoming=new Request(publicOrigin+'/project/api/uploads?x=%2F&x=2',{
  method:'POST',body,headers:{
   'Content-Type':'application/octet-stream','Cookie':'hm_session=test','X-Bridge-Key':'mock-key',
   'Origin':publicOrigin,'If-None-Match':'"version"','Connection':'keep-alive, x-hop','X-Hop':'drop'
  }
 });
 const response=await proxyRequest(incoming,{},async (outgoing,options)=>{
  assert.equal(outgoing.url,upstreamOrigin+'/project/api/uploads?x=%2F&x=2');
  assert.equal(outgoing.method,'POST');
  assert.equal(outgoing.redirect,'manual');
  assert.equal(outgoing.headers.get('cookie'),'hm_session=test');
  assert.equal(outgoing.headers.get('x-bridge-key'),'mock-key');
  assert.equal(outgoing.headers.get('if-none-match'),'"version"');
  assert.equal(outgoing.headers.get('origin'),upstreamOrigin);
  assert.equal(outgoing.headers.get('x-forwarded-host'),'monitor.jw-studio.workers.dev');
  assert.equal(outgoing.headers.get('x-forwarded-proto'),'https');
  assert.equal(outgoing.headers.get('x-hop'),null);
  assert.equal(options.cf.cacheTtl,0);
  assert.deepEqual(new Uint8Array(await outgoing.arrayBuffer()),body);
  return new Response(body,{status:201,headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}});
 });
 assert.equal(response.status,201);
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(new Uint8Array(await response.arrayBuffer()),body);
});

test('redirect and multiple cookies survive the HTTPS proxy',async ()=>{
 const response=await proxyRequest(new Request(publicOrigin+'/project',{method:'POST',body:'password=mock'}),{},async ()=>{
  const headers=new Headers({Location:upstreamOrigin+'/project?x=1#ok'});
  headers.append('Set-Cookie','hm_session=one; Path=/; HttpOnly; SameSite=Lax');
  headers.append('Set-Cookie','hm_project_entry=two; Path=/project; Secure; HttpOnly');
  return new Response(null,{status:303,headers});
 });
 assert.equal(response.status,303);
 assert.equal(response.headers.get('location'),publicOrigin+'/project?x=1#ok');
 assert.deepEqual(response.headers.getSetCookie(),[
  'hm_session=one; Path=/; HttpOnly; SameSite=Lax; Secure',
  'hm_project_entry=two; Path=/project; Secure; HttpOnly'
 ]);
});

test('cross-origin requests and cache validation do not become authorized',async ()=>{
 for(const [origin,expected] of [[upstreamOrigin,'null'],['https://other.example','https://other.example'],[null,null]]){
  const headers=new Headers(origin?{Origin:origin}:{});
  const response=await proxyRequest(new Request(publicOrigin+'/api/state',{headers}),{},async outgoing=>{
   assert.equal(outgoing.headers.get('origin'),expected);
   return new Response(null,{status:304,headers:{ETag:'"state"'}});
  });
  assert.equal(response.status,304);
  assert.equal(response.headers.get('etag'),'"state"');
 }
});

test('configured origin is fixed even for a double-slash request path',async ()=>{
 const configured='https://origin.example:8443';
 const response=await proxyRequest(new Request(publicOrigin+'//elsewhere.example/a'),{UPSTREAM_ORIGIN:configured},async outgoing=>{
  assert.equal(new URL(outgoing.url).origin,configured);
  assert.equal(new URL(outgoing.url).pathname,'//elsewhere.example/a');
  return new Response(null,{status:302,headers:{Location:'https://third.example/a'}});
 });
 assert.equal(response.headers.get('location'),'https://third.example/a');
 await assert.rejects(proxyRequest(new Request(publicOrigin+'/'),{UPSTREAM_ORIGIN:'http://origin.example/path'}),/UPSTREAM_ORIGIN/);
});
