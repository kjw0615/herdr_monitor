const DEFAULT_ORIGIN='http://kjw0615.iptime.org:8787';
const HOP_BY_HOP=['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade'];

function proxyHeaders(source){
 const headers=new Headers(source);
 for(const name of (headers.get('Connection')||'').split(','))if(name.trim())headers.delete(name.trim());
 for(const name of HOP_BY_HOP)headers.delete(name);
 return headers;
}

function upstreamOrigin(env){
 const url=new URL(env.UPSTREAM_ORIGIN||DEFAULT_ORIGIN);
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
  throw Error('UPSTREAM_ORIGIN must be an HTTP(S) origin');
 return url;
}

export async function proxyRequest(request,env={},fetchUpstream=fetch){
 const publicUrl=new URL(request.url),upstream=upstreamOrigin(env);
 if(publicUrl.origin===upstream.origin)throw Error('UPSTREAM_ORIGIN must differ from the Worker origin');
 const target=new URL(upstream);
 target.pathname=publicUrl.pathname;
 target.search=publicUrl.search;
 const headers=proxyHeaders(request.headers);
 headers.delete('Host');
 headers.set('X-Forwarded-Host',publicUrl.host);
 headers.set('X-Forwarded-Proto',publicUrl.protocol.slice(0,-1));
 // Node verifies Origin against its own request URL. Only a same-origin
 // browser request is translated; an upstream-origin forgery stays invalid.
 const origin=headers.get('Origin');
 if(origin===publicUrl.origin)headers.set('Origin',target.origin);
 else if(origin===target.origin)headers.set('Origin','null');
 const options={method:request.method,headers,redirect:'manual'};
 if(request.method!=='GET'&&request.method!=='HEAD'){
  options.body=request.body;
  options.duplex='half';
 }
 const response=await fetchUpstream(new Request(target,options),{cf:{cacheTtl:0}});
 const output=proxyHeaders(response.headers);
 const location=output.get('Location');
 if(location&&/^(?:https?:|\/\/)/i.test(location)){
  const redirect=new URL(location,target);
  if(redirect.origin===target.origin){
   const publicRedirect=new URL(publicUrl.origin);
   publicRedirect.pathname=redirect.pathname;
   publicRedirect.search=redirect.search;
   publicRedirect.hash=redirect.hash;
   output.set('Location',publicRedirect.href);
  }
 }
 // The HTTP origin issues host-only cookies. Preserve each separately and
 // secure it on the HTTPS-facing Worker, including the project entry cookie.
 const cookies=response.headers.getSetCookie();
 output.delete('Set-Cookie');
 for(const cookie of cookies){
  output.append('Set-Cookie',publicUrl.protocol==='https:'&&!/(?:^|;)\s*Secure(?:;|$)/i.test(cookie)?cookie+'; Secure':cookie);
 }
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers:output});
}

export default {
 async fetch(request,env){
  try{return await proxyRequest(request,env)}
  catch(error){
   console.error('Monitor upstream request failed:',error.message);
   return Response.json({error:'upstream_unavailable'},{status:502,headers:{'Cache-Control':'no-store'}});
  }
 },
};
