import path from 'node:path';
import {readLatestScreen} from './screen.mjs';
import {activityState} from './activity-state.mjs';
export const samePath=(a,b)=>!!a&&!!b&&path.resolve(a).replace(/\\/g,'/').toLowerCase()===path.resolve(b).replace(/\\/g,'/').toLowerCase();
const AGENT_LABELS={antigravity:'안티',claude:'클로드',codex:'코덱스'};
export function detectAgent(value){const s=String(value).toLowerCase();if(/(?:^|[\\/\s])codex(?:\.exe)?(?:$|\s)/.test(s))return 'codex';if(/(?:^|[\\/\s])claude(?:-code|\.exe)?(?:$|\s)/.test(s))return 'claude';if(/(?:^|[\\/\s])(?:antigravity|agy)(?:\.exe)?(?:$|\s)/.test(s))return 'antigravity';return null}
const sessionAgent=(g,fallback)=>detectAgent(g.status?.app||g.foreground?.argv?.join(' ')||g.foreground?.name||g.argv?.[0]||fallback);
export function matchesSession(g,target,workspace){
 return g.state==='live'&&samePath(g.cwd,workspace)&&(g.name||target.id)===target.name
  &&(Number(g.created_ms)||0)===target.createdMs&&sessionAgent(g)===target.agent;
}
export async function discover({hcCall,workspace,visible=null}){
 const ls=JSON.parse(await hcCall(['ls','--json'])),out=[];
 for(const t of ls.terminals||[]){
  if(t.state!=='live'||!samePath(t.cwd,workspace)||!detectAgent(t.agent))continue;
  const g=JSON.parse(await hcCall(['get',t.address]));
  const agent=sessionAgent(g,t.agent);
  if(!agent||!samePath(g.cwd,workspace)||g.state!=='live')continue;
  const wanted=visible===null||visible.has(t.address+':'+Number(g.created_ms||0));
  let text='';if(wanted)try{text=(await readLatestScreen({hcCall,address:t.address,agent,status:g.status?.state})).text||''}catch{text='최근 출력을 읽지 못했습니다.'}
  const {status,completionId}=activityState(g,text,agent);
  out.push({id:t.address,address:t.address,name:g.name||t.address,role:g.name||t.address,label:g.labels?.['display-name']||AGENT_LABELS[agent]||g.name||t.address,agent,createdMs:Number(g.created_ms)||0,state:g.state,status,completionId,turn:Number(g.turn)||0,cols:Number(g.cols)||0,...(wanted?{text,screenUpdatedAt:Date.now()}:{})});
 }
 return out.slice(0,60);
}
