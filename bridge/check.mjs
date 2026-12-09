import {secretInput,redact,remoteOrigin} from './agent.mjs';
const c=await secretInput();const url=remoteOrigin(c.url);
const r=await fetch(new URL('/api/agent/diagnostics',url),{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':c.bridgeKey},body:'{}',redirect:'error'});
if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();
console.log(JSON.stringify({updatedAt:data.snapshot?.updatedAt,version:data.snapshot?.version,project:data.snapshot?.project,sessions:data.snapshot?.sessions?.map(s=>({id:s.id||s.address,label:s.label||s.role,status:s.status})),usage:data.snapshot?.usage,history:data.history?.map(c=>({id:c.id,target:c.label||c.role,status:c.status,detail:c.detail,text:redact(c.text).slice(0,300)}))},null,2));
